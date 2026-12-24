using Kanbular.Api.Auth;
using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
using Kanbular.Api.Realtime;
using Kanbular.Api.Rules;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Kanbular.Api.Services;

// Contas: cadastro, login com senha, perfil e conta do Google.
// O cookie e o captcha ficam no AuthController, porque são coisas do HTTP;
// aqui só o que envolve o banco e as regras.
public class AuthService
{
    // a mesma mensagem pra e-mail inexistente e senha errada, pra ninguém
    // descobrir quais e-mails têm conta
    private static string InvalidCredentials => T("E-mail ou senha incorretos");

    private static string Blocked => T("Esta conta está bloqueada");
    private static string EmailTaken => T("Esse email já está cadastrado");

    // Usado quando não há senha pra conferir (e-mail não existe, ou conta do
    // Google sem senha): o hasher ignora os dados do usuário, só precisa de um
    // objeto. O DummyHash é o hash de uma senha qualquer, calculado uma vez.
    // Conferir contra ele gasta o mesmo tempinho de uma verificação real, pra o
    // tempo de resposta não denunciar se o e-mail tem conta (um "ataque de tempo").
    private static readonly User DummyUser = new();
    private static readonly string DummyHash =
        new PasswordHasher<User>().HashPassword(DummyUser, "nao-importa-9#");

    private readonly AppDbContext _db;
    private readonly IPasswordHasher<User> _hasher;
    private readonly IBoardNotifier _notifier;
    private readonly PresenceTracker _presence;
    private readonly LoginAttempts _attempts;
    private readonly ContentModerator _moderator;
    private readonly EmailSender _email;
    private readonly ILogger<AuthService> _logger;

    // IPasswordHasher<User>: quem faz o hash da senha. Vem pronto do Program.cs
    // (injeção de dependência), em vez de cada método criar o seu com "new".
    public AuthService(
        AppDbContext db,
        IPasswordHasher<User> hasher,
        IBoardNotifier notifier,
        PresenceTracker presence,
        LoginAttempts attempts,
        ContentModerator moderator,
        EmailSender email,
        ILogger<AuthService> logger)
    {
        _db = db;
        _hasher = hasher;
        _notifier = notifier;
        _presence = presence;
        _attempts = attempts;
        _moderator = moderator;
        _email = email;
        _logger = logger;
    }

    public async Task<UserResponse> RegisterAsync(RegisterRequest request)
    {
        if (AuthRules.ValidateRegister(request.Name, request.Email, request.Password) is { } error)
            throw new BadRequestException(error);

        var email = AuthRules.NormalizeEmail(request.Email);

        // por último, porque é a única checagem que precisa ir no banco
        if (await _db.Users.AnyAsync(u => u.Email == email)) throw new ConflictException(EmailTaken);
        await EnsureNameAllowedAsync(request.Name);

        // criar a conta é aceitar os termos (o aviso fica embaixo do botão)
        var user = new User
        {
            Name = request.Name.Trim(),
            Email = email,
            TermsVersion = LegalRules.TermsVersion,
            TermsAcceptedAt = DateTime.UtcNow,
        };

        user.PasswordHash = _hasher.HashPassword(user, request.Password);
        _db.Users.Add(user);
        await SaveNewEmailAsync();

        _logger.LogInformation("Conta {UserId} criada com e-mail e senha", user.Id);
        return ResponseOf(user);
    }

    // device: o que este navegador lembra (null = nunca entrou em conta nenhuma)
    public async Task<UserResponse> LoginAsync(LoginRequest request, KnownDevices.Device? device = null)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new UnauthorizedException(InvalidCredentials);

        var email = AuthRules.NormalizeEmail(request.Email);
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        // quem já entrou nesta conta por aqui tem a própria contagem (ver KnownDevices)
        var attempt = user is not null && device?.UserIds.Contains(user.Id) == true
            ? $"navegador {device.Id} conta {user.Id}"
            : email;
        _attempts.Start(attempt);

        if (user is null)
        {
            // e-mail não cadastrado: confere a senha contra o hash de mentira só
            // pra gastar o mesmo tempo de uma conta de verdade (ver DummyHash)
            _hasher.VerifyHashedPassword(DummyUser, DummyHash, request.Password);
            _logger.LogWarning("Login recusado: e-mail ou senha incorretos");
            throw new UnauthorizedException(InvalidCredentials);
        }

        // conta criada pelo Google não tem senha: só entra pelo Google
        if (!PasswordMatches(user, request.Password))
        {
            // sem o e-mail no log: log não é lugar de dado pessoal
            _logger.LogWarning("Login recusado: e-mail ou senha incorretos");
            throw new UnauthorizedException(InvalidCredentials);
        }

        _attempts.Succeeded(attempt);

        // só depois de acertar a senha: quem está chutando não descobre nada
        if (user.BlockedAt is not null) throw new ForbiddenException(Blocked);

        _logger.LogInformation("Usuário {UserId} entrou com e-mail e senha", user.Id);
        return ResponseOf(user);
    }

    // null = a conta não existe mais (foi apagada)
    public async Task<UserResponse?> FindAsync(int userId)
    {
        var user = await _db.Users.FindAsync(userId);
        return user is null ? null : ResponseOf(user);
    }

    // A pessoa leu o aviso de que os termos mudaram e concordou. version: a que ela
    // viu na tela; se outra entrou no ar nesse meio tempo, ela precisa ver a nova.
    public async Task<UserResponse> AcceptTermsAsync(int userId, string? version)
    {
        if (version != LegalRules.TermsVersion)
            throw new ConflictException(T("Os termos mudaram de novo. Atualize a página para ver a versão nova."));

        var user = await FindUserAsync(userId);
        if (user.TermsVersion != version)
        {
            user.TermsVersion = version;
            user.TermsAcceptedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        return ResponseOf(user);
    }

    // nomes, pronomes, cargo e avatar. Campo null fica como está.
    public async Task<UserResponse> UpdateProfileAsync(int userId, UpdateProfileRequest request)
    {
        if ((AuthRules.ValidateProfile(request.Name, request.DisplayName, request.Pronouns, request.JobTitle)
                ?? AvatarRules.ValidateColor(request.AvatarColor)) is { } error)
            throw new BadRequestException(error);

        byte[] photo = [];
        var photoType = "";
        if (!string.IsNullOrEmpty(request.Photo)
            && AvatarRules.ParsePhoto(request.Photo, out photo, out photoType) is { } photoError)
            throw new BadRequestException(photoError);

        var user = await FindUserAsync(userId);
        if (request.Name.Trim() != user.Name || (request.DisplayName?.Trim() ?? user.DisplayName) != user.DisplayName)
            await EnsureNameAllowedAsync(request.Name, request.DisplayName);
        if (photo.Length > 0 && !photo.AsSpan().SequenceEqual(user.Photo)) await _moderator.EnsureImageAllowedAsync(photo, photoType);

        var before = (user.Name, user.DisplayName, user.AvatarColor, user.PhotoId);

        user.Name = request.Name.Trim();
        user.DisplayName = request.DisplayName?.Trim() ?? user.DisplayName;
        user.Pronouns = request.Pronouns?.Trim() ?? user.Pronouns;
        user.JobTitle = request.JobTitle?.Trim() ?? user.JobTitle;
        user.AvatarColor = request.AvatarColor ?? user.AvatarColor;
        if (request.Photo is not null)
        {
            var hasPhoto = photo.Length > 0;
            user.PhotoId = hasPhoto ? Guid.NewGuid() : null;
            user.Photo = hasPhoto ? photo : null;
            user.PhotoType = hasPhoto ? photoType : null;
        }
        await _db.SaveChangesAsync();

        // o que os outros veem mudou: a tela deles atualiza na hora
        if (before != (user.Name, user.DisplayName, user.AvatarColor, user.PhotoId)) await NotifyWhoSeesAsync(userId);

        return ResponseOf(user);
    }

    // tira a foto e avisa quem vê a pessoa em alguma lista (usado pelo painel)
    public async Task RemovePhotoAsync(User user)
    {
        user.PhotoId = null;
        user.Photo = null;
        user.PhotoType = null;
        await _db.SaveChangesAsync();
        await NotifyWhoSeesAsync(user.Id);
    }

    // a foto de alguém, pelo id sorteado
    public async Task<(byte[] Data, string ContentType)> GetPhotoAsync(Guid photoId)
    {
        var photo = await _db.Users
            .Where(u => u.PhotoId == photoId)
            .Select(u => new { u.Photo, u.PhotoType })
            .FirstOrDefaultAsync()
            ?? throw new NotFoundException(T("Foto não encontrada."));

        return (photo.Photo!, photo.PhotoType!);
    }

    // Senha errada aqui é 400, não 401: o 401 faria o front achar que a
    // sessão acabou e mandar a pessoa pro login.
    public async Task<UserResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request)
    {
        var user = await FindUserAsync(userId);

        // conta do Google sem senha ainda: pode criar a primeira sem a atual
        if (!string.IsNullOrEmpty(user.PasswordHash))
            ConfirmPassword(user, request.CurrentPassword, T("Senha atual incorreta"));

        if (AuthRules.ValidatePassword(request.NewPassword) is { } error)
            throw new BadRequestException(error);

        user.PasswordHash = _hasher.HashPassword(user, request.NewPassword);
        await _db.SaveChangesAsync();

        _logger.LogInformation("Usuário {UserId} trocou a senha", user.Id);
        return ResponseOf(user);
    }

    // Pede a senha, pra só a dona da conta conseguir trocar. O endereço novo precisa ser
    // confirmado de novo (ver EmailConfirmationService).
    public async Task<UserResponse> ChangeEmailAsync(int userId, ChangeEmailRequest request)
    {
        var user = await FindUserAsync(userId);

        if (string.IsNullOrEmpty(user.PasswordHash))
            throw new BadRequestException(T("Crie uma senha antes de trocar o e-mail"));

        ConfirmPassword(user, request.Password);

        if (AuthRules.ValidateEmail(request.NewEmail) is { } error)
            throw new BadRequestException(error);

        var email = AuthRules.NormalizeEmail(request.NewEmail);
        if (email == user.Email) return ResponseOf(user);

        if (await _db.Users.AnyAsync(u => u.Email == email)) throw new ConflictException(EmailTaken);

        user.Email = email;
        user.EmailConfirmedAt = null; // o novo ainda não foi provado
        await SaveNewEmailAsync();

        _logger.LogInformation("Usuário {UserId} trocou o e-mail", user.Id);
        return ResponseOf(user);
    }

    // Já tem conta com esse e-mail (criada com senha ou pelo Google)? Entra nela.
    // O AuthController só chama com e-mail que o Google confirmou.
    // Primeira vez: cria a conta sem senha (PasswordHash vazio).
    //
    // Se o e-mail da conta nunca tinha sido provado, a senha pode ser de outra
    // pessoa, que se cadastrou com o e-mail desta e ficou esperando ela entrar.
    // Por isso, só nessa primeira vez, a senha sai e todos os lugares são
    // desconectados. Quem é dono de verdade cria outra em Configurações.
    public async Task<GoogleLogin> FindOrCreateGoogleUserAsync(string email, string? googleName)
    {
        email = AuthRules.NormalizeEmail(email);

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        if (user is null)
        {
            var name = AuthRules.NameFromGoogle(googleName, email);
            // aqui não dá pra pedir outro: fica o do e-mail, e a pessoa troca no perfil
            if (ModerationRules.RefusesName(await _moderator.CheckTextAsync(name))) name = AuthRules.NameFromGoogle(null, email);

            // o aviso dos termos aparece embaixo do botão do Google
            user = new User
            {
                Name = name,
                Email = email,
                EmailConfirmedAt = DateTime.UtcNow,
                TermsVersion = LegalRules.TermsVersion,
                TermsAcceptedAt = DateTime.UtcNow,
            };
            _db.Users.Add(user);
            try
            {
                await _db.SaveChangesAsync();
                _logger.LogInformation("Conta {UserId} criada pelo Google", user.Id);
            }
            catch (DbUpdateException)
            {
                // duas abas (ou um cadastro com senha) no mesmo instante: a conta já existe
                _db.ChangeTracker.Clear();
                user = await _db.Users.FirstAsync(u => u.Email == email);
            }
        }

        if (user.BlockedAt is not null) throw new ForbiddenException(Blocked);

        var passwordRemoved = false;
        if (user.EmailConfirmedAt is null)
        {
            passwordRemoved = user.PasswordHash != "";
            user.PasswordHash = "";
            user.EmailConfirmedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            // depois de tirar a senha: antes, daria tempo de entrar de novo com ela
            await _db.Sessions.Where(s => s.UserId == user.Id).ExecuteDeleteAsync();
            _presence.AbortUser(user.Id);
            _logger.LogInformation("E-mail da conta {UserId} confirmado pelo Google", user.Id);
        }

        _logger.LogInformation("Usuário {UserId} entrou pelo Google", user.Id);
        return new GoogleLogin(ResponseOf(user), passwordRemoved);
    }

    // A própria pessoa excluindo a conta. Confirmação: a senha, se a conta tem uma; senão (conta do Google), o
    // próprio e-mail digitado. Assim um clique sem querer não apaga nada.
    public async Task DeleteAccountAsync(int userId, DeleteAccountRequest request)
    {
        var user = await FindUserAsync(userId);

        if (!string.IsNullOrEmpty(user.PasswordHash))
        {
            ConfirmPassword(user, request.Password);
        }
        else if (AuthRules.NormalizeEmail(request.Email ?? "") != user.Email)
        {
            throw new BadRequestException(T("Digite o e-mail da conta para confirmar"), code: "email");
        }

        await RemoveAccountAsync(user);
    }

    // Apaga a conta e o que é só dela, sem pedir confirmação (quem chama já pediu).
    // O banco faz a limpeza em cascata (ver OnDelete no AppDbContext): projetos,
    // colunas, tasks, histórico, sessões e colaborações saem junto com a linha do
    // usuário. O que é dos outros também fica: os projetos compartilhados passam pra
    // quem já participa, e os anexos e comentários dela continuam onde estão.
    public async Task RemoveAccountAsync(User user)
    {
        var userId = user.Id;

        // ou vai tudo, ou nada: um erro no meio não deixa projetos trocados de dono
        await using var transaction = await _db.Database.BeginTransactionAsync();
        await PassSharedProjectsOnAsync(userId);

        // Antes de apagar, anota quem precisa saber: depois as ligações já sumiram.
        // Os projetos que acabaram de passar pra outra pessoa também entram aqui.
        var visible = await _db.VisibleProjects(userId).Select(p => p.Id).ToListAsync();
        var coworkers = await _db.Projects.Where(p => visible.Contains(p.Id)).Select(p => p.OwnerId)
            .Union(_db.ProjectMembers.Where(m => visible.Contains(m.ProjectId)).Select(m => m.UserId))
            .Where(id => id != userId)
            .ToListAsync();
        var collaborators = await CollaboratorIdsAsync(userId);
        var invited = await _db.ProjectInvites
            .Where(i => i.InviterId == userId || _db.Projects.Any(p => p.Id == i.ProjectId && p.OwnerId == userId))
            .Select(i => i.InviteeId)
            .Distinct()
            .ToListAsync();

        // imagens coladas em descrições que ela nunca salvou: ninguém mais veria
        await _db.Attachments.Where(a => a.OwnerId == userId && a.TaskId == null).ExecuteDeleteAsync();
        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();

        _presence.AbortUser(userId);
        _notifier.ProjectsChanged(coworkers);
        _notifier.CollaboratorsChanged([.. collaborators]);
        invited.ForEach(_notifier.InvitesChanged);

        _logger.LogInformation("Conta {UserId} excluída", userId);
    }

    // Cada projeto compartilhado passa pra um admin ou, se não tem, pra quem
    // participa há mais tempo. Quem sai continua como membro até a conta sumir: é
    // por essa linha que o RemoveAccountAsync sabe quem avisar.
    private async Task PassSharedProjectsOnAsync(int userId)
    {
        var projects = await _db.ProjectsOf(userId)
            .Where(p => _db.ProjectMembers.Any(m => m.ProjectId == p.Id))
            .ToListAsync();
        if (projects.Count == 0) return;

        var ids = projects.Select(p => p.Id).ToList();
        var members = (await _db.ProjectMembers.Where(m => ids.Contains(m.ProjectId)).ToListAsync())
            .ToLookup(m => m.ProjectId);

        foreach (var project in projects)
        {
            var heir = members[project.Id].OrderByDescending(m => m.IsAdmin).ThenBy(m => m.AddedAt).ThenBy(m => m.Id).First();
            _db.HandOver(project, heir);
            _db.ProjectMembers.Add(new ProjectMember { ProjectId = project.Id, UserId = userId });
            _logger.LogInformation(
                "Projeto {ProjectId} passou para {NewOwnerId}: o dono excluiu a conta", project.Id, project.OwnerId);
        }

        await _db.SaveChangesAsync();
    }

    // ---------- ajudantes (private: só esta classe usa) ----------

    private async Task EnsureNameAllowedAsync(params string?[] names)
    {
        var result = await _moderator.CheckTextAsync(names);
        if (ModerationRules.RefusesName(result))
            throw new BadRequestException(T($"Esse nome não é permitido: {ModerationRules.Reason(result)}. Escolha outro."));
    }

    // Dois cadastros iguais ao mesmo tempo passam os dois pela consulta; quem
    // decide é o índice único do banco, e o segundo recebe a mesma mensagem.
    private async Task SaveNewEmailAsync()
    {
        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            throw new ConflictException(EmailTaken);
        }
    }

    // a senha de quem já está logado, pra confirmar algo importante
    private void ConfirmPassword(User user, string? password, string? message = null)
    {
        var attempt = $"conta {user.Id}";
        _attempts.Start(attempt);
        if (!PasswordMatches(user, password)) throw new BadRequestException(message ?? T("Senha incorreta"), code: "password");
        _attempts.Succeeded(attempt);
    }

    // com quem a pessoa colabora ou tem pedido sem resposta
    private Task<List<int>> CollaboratorIdsAsync(int userId) =>
        _db.Collaborations
            .Where(c => c.RequesterId == userId || c.AddresseeId == userId)
            .Select(c => c.RequesterId == userId ? c.AddresseeId : c.RequesterId)
            .ToListAsync();

    // todo mundo que tem esta pessoa em alguma lista: a dos projetos (como membro
    // ou convidada), a de colaboradores e a de convites que ela mandou
    private async Task NotifyWhoSeesAsync(int userId)
    {
        var projectIds = await _db.VisibleProjects(userId).Select(p => p.Id)
            .Union(_db.ProjectInvites.Where(i => i.InviteeId == userId).Select(i => i.ProjectId))
            .ToListAsync();
        var people = await _db.Projects.Where(p => projectIds.Contains(p.Id)).Select(p => p.OwnerId)
            .Union(_db.ProjectMembers.Where(m => projectIds.Contains(m.ProjectId)).Select(m => m.UserId))
            .Where(id => id != userId)
            .ToListAsync();
        var invited = await _db.ProjectInvites
            .Where(i => i.InviterId == userId)
            .Select(i => i.InviteeId)
            .Distinct()
            .ToListAsync();

        _notifier.ProjectsChanged(people);
        _notifier.CollaboratorsChanged([.. await CollaboratorIdsAsync(userId)]);
        invited.ForEach(_notifier.InvitesChanged);
    }

    // a pessoa está logada, mas a conta pode ter sido apagada nesse meio tempo
    private UserResponse ResponseOf(User user) =>
        UserResponse.From(user, confirmEmail: _email.Enabled && user.EmailConfirmedAt is null);

    private async Task<User> FindUserAsync(int userId) =>
        await _db.Users.FindAsync(userId)
            ?? throw new UnauthorizedException(T("A conta não existe mais."));

    // conta sem senha (Google) nunca "acerta" a senha. Mesmo nesse caso a gente
    // confere contra o hash de mentira, pra gastar sempre o mesmo tempo e não
    // denunciar pelo relógio se o e-mail é de conta com senha ou do Google.
    private bool PasswordMatches(User user, string? password)
    {
        var hasPassword = !string.IsNullOrEmpty(user.PasswordHash);
        var hash = hasPassword ? user.PasswordHash : DummyHash;
        var result = _hasher.VerifyHashedPassword(user, hash, password ?? "");

        return hasPassword
            && !string.IsNullOrEmpty(password)
            && result != PasswordVerificationResult.Failed;
    }
}
