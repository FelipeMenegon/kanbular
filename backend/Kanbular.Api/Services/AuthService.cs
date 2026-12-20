using Kanbular.Api.Data;
using Kanbular.Api.Dtos;
using Kanbular.Api.Entities;
using Kanbular.Api.Errors;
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
    private const string InvalidCredentials = "E-mail ou senha incorretos";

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
    private readonly ILogger<AuthService> _logger;

    // IPasswordHasher<User>: quem faz o hash da senha. Vem pronto do Program.cs
    // (injeção de dependência), em vez de cada método criar o seu com "new".
    public AuthService(AppDbContext db, IPasswordHasher<User> hasher, ILogger<AuthService> logger)
    {
        _db = db;
        _hasher = hasher;
        _logger = logger;
    }

    public async Task<UserResponse> RegisterAsync(RegisterRequest request)
    {
        if (AuthRules.ValidateRegister(request.Name, request.Email, request.Password) is { } error)
            throw new BadRequestException(error);

        var email = AuthRules.NormalizeEmail(request.Email);

        // por último, porque é a única checagem que precisa ir no banco
        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new ConflictException("Esse email já está cadastrado");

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
        await _db.SaveChangesAsync();

        _logger.LogInformation("Conta {UserId} criada com e-mail e senha", user.Id);
        return UserResponse.From(user);
    }

    public async Task<UserResponse> LoginAsync(LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new UnauthorizedException(InvalidCredentials);

        var email = AuthRules.NormalizeEmail(request.Email);
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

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

        _logger.LogInformation("Usuário {UserId} entrou com e-mail e senha", user.Id);
        return UserResponse.From(user);
    }

    // null = a conta não existe mais (foi apagada)
    public async Task<UserResponse?> FindAsync(int userId)
    {
        var user = await _db.Users.FindAsync(userId);
        return user is null ? null : UserResponse.From(user);
    }

    // nome completo, nome público, pronomes e cargo. Campo null fica como está.
    public async Task<UserResponse> UpdateProfileAsync(int userId, UpdateProfileRequest request)
    {
        if (AuthRules.ValidateProfile(request.Name, request.DisplayName, request.Pronouns, request.JobTitle) is { } error)
            throw new BadRequestException(error);

        var user = await FindUserAsync(userId);

        user.Name = request.Name.Trim();
        user.DisplayName = request.DisplayName?.Trim() ?? user.DisplayName;
        user.Pronouns = request.Pronouns?.Trim() ?? user.Pronouns;
        user.JobTitle = request.JobTitle?.Trim() ?? user.JobTitle;
        await _db.SaveChangesAsync();

        return UserResponse.From(user);
    }

    // Senha errada aqui é 400, não 401: o 401 faria o front achar que a
    // sessão acabou e mandar a pessoa pro login.
    public async Task<UserResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request)
    {
        var user = await FindUserAsync(userId);

        // conta do Google sem senha ainda: pode criar a primeira sem a atual
        if (!string.IsNullOrEmpty(user.PasswordHash) && !PasswordMatches(user, request.CurrentPassword))
            throw new BadRequestException("Senha atual incorreta", code: "password");

        if (AuthRules.ValidatePassword(request.NewPassword) is { } error)
            throw new BadRequestException(error);

        user.PasswordHash = _hasher.HashPassword(user, request.NewPassword);
        await _db.SaveChangesAsync();

        _logger.LogInformation("Usuário {UserId} trocou a senha", user.Id);
        return UserResponse.From(user);
    }

    // Ainda não manda e-mail de confirmação pro endereço novo (a API não envia
    // e-mails): por isso pede a senha, pra só a dona da conta conseguir trocar.
    public async Task<UserResponse> ChangeEmailAsync(int userId, ChangeEmailRequest request)
    {
        var user = await FindUserAsync(userId);

        if (string.IsNullOrEmpty(user.PasswordHash))
            throw new BadRequestException("Crie uma senha antes de trocar o e-mail");

        if (!PasswordMatches(user, request.Password))
            throw new BadRequestException("Senha incorreta", code: "password");

        if (AuthRules.ValidateEmail(request.NewEmail) is { } error)
            throw new BadRequestException(error);

        var email = AuthRules.NormalizeEmail(request.NewEmail);
        if (email == user.Email) return UserResponse.From(user);

        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new ConflictException("Esse email já está cadastrado");

        user.Email = email;
        await _db.SaveChangesAsync();

        _logger.LogInformation("Usuário {UserId} trocou o e-mail", user.Id);
        return UserResponse.From(user);
    }

    // Já tem conta com esse e-mail (criada com senha ou pelo Google)? Entra nela.
    // O Google só entrega e-mails que a pessoa provou que são dela.
    // Primeira vez: cria a conta sem senha (PasswordHash vazio).
    public async Task<UserResponse> FindOrCreateGoogleUserAsync(string email, string? googleName)
    {
        email = AuthRules.NormalizeEmail(email);

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        if (user is null)
        {
            // o aviso dos termos aparece embaixo do botão do Google
            user = new User
            {
                Name = AuthRules.NameFromGoogle(googleName, email),
                Email = email,
                TermsVersion = LegalRules.TermsVersion,
                TermsAcceptedAt = DateTime.UtcNow,
            };
            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            _logger.LogInformation("Conta {UserId} criada pelo Google", user.Id);
        }

        _logger.LogInformation("Usuário {UserId} entrou pelo Google", user.Id);
        return UserResponse.From(user);
    }

    // Apaga a conta e tudo que é dela. O banco faz a limpeza em cascata (ver
    // OnDelete no AppDbContext): projetos, colunas, tasks, histórico, anexos,
    // sessões e colaborações saem junto com a linha do usuário.
    // Confirmação: a senha, se a conta tem uma; senão (conta do Google), o
    // próprio e-mail digitado. Assim um clique sem querer não apaga nada.
    public async Task DeleteAccountAsync(int userId, DeleteAccountRequest request)
    {
        var user = await FindUserAsync(userId);

        if (!string.IsNullOrEmpty(user.PasswordHash))
        {
            if (!PasswordMatches(user, request.Password))
                throw new BadRequestException("Senha incorreta", code: "password");
        }
        else if (AuthRules.NormalizeEmail(request.Email ?? "") != user.Email)
        {
            throw new BadRequestException("Digite o e-mail da conta para confirmar", code: "email");
        }

        _db.Users.Remove(user);
        await _db.SaveChangesAsync();

        _logger.LogInformation("Conta {UserId} excluída pela própria pessoa", userId);
    }

    // ---------- ajudantes (private: só esta classe usa) ----------

    // a pessoa está logada, mas a conta pode ter sido apagada nesse meio tempo
    private async Task<User> FindUserAsync(int userId) =>
        await _db.Users.FindAsync(userId)
            ?? throw new UnauthorizedException("A conta não existe mais.");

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
