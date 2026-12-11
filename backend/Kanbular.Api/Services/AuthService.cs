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

        var user = new User
        {
            Name = request.Name.Trim(),
            Email = email,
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

        // conta criada pelo Google não tem senha: só entra pelo Google
        var passwordOk =
            user is not null &&
            !string.IsNullOrEmpty(user.PasswordHash) &&
            _hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) != PasswordVerificationResult.Failed;

        if (!passwordOk)
        {
            // sem o e-mail no log: log não é lugar de dado pessoal
            _logger.LogWarning("Login recusado: e-mail ou senha incorretos");
            throw new UnauthorizedException(InvalidCredentials);
        }

        _logger.LogInformation("Usuário {UserId} entrou com e-mail e senha", user!.Id);
        return UserResponse.From(user);
    }

    // null = a conta não existe mais (foi apagada)
    public async Task<UserResponse?> FindAsync(int userId)
    {
        var user = await _db.Users.FindAsync(userId);
        return user is null ? null : UserResponse.From(user);
    }

    // por enquanto só o nome; trocar e-mail pediria confirmação por e-mail
    public async Task<UserResponse> UpdateNameAsync(int userId, string name)
    {
        if (AuthRules.ValidateName(name) is { } error) throw new BadRequestException(error);

        var user = await _db.Users.FindAsync(userId)
            ?? throw new UnauthorizedException("A conta não existe mais.");

        user.Name = name.Trim();
        await _db.SaveChangesAsync();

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
            user = new User { Name = AuthRules.NameFromGoogle(googleName, email), Email = email };
            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            _logger.LogInformation("Conta {UserId} criada pelo Google", user.Id);
        }

        _logger.LogInformation("Usuário {UserId} entrou pelo Google", user.Id);
        return UserResponse.From(user);
    }
}
