using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Configuration.UserSecrets;

namespace Kanbular.Api.Admin;

// "dotnet run -- painel": pede uma senha e liga o painel ou, se já estiver
// ligado, troca a senha dele (o endereço continua o mesmo).
// A senha é digitada, e nunca vai junto no comando: o terminal guarda os comandos. Só quem tem acesso ao servidor consegue rodar.
public static class AdminSetup
{
    public const string Command = "painel";

    public static void Run(IConfiguration config, IHostEnvironment environment)
    {
        var current = config[AdminPanel.PathSetting];
        var path = AdminPanel.IsValidPath(current) ? current! : Secrets.NewPath();
        var site = config["FrontendUrl"] ?? "http://localhost:4200";

        Console.OutputEncoding = Encoding.UTF8; // acentos no terminal do Windows
        Console.WriteLine();
        if (AskPassword() is not { } password)
        {
            Console.WriteLine("  Nada mudou.");
            return;
        }

        var hash = AdminPanel.HashPassword(password);
        Console.WriteLine();
        Console.WriteLine($"  Endereço: {site}/{path}");

        if (environment.IsDevelopment())
        {
            SaveToUserSecrets(path, hash);
            Console.WriteLine("  Pronto, já está salvo neste computador. Se a API estiver ligada, reinicie.");
        }
        else
        {
            // no servidor a configuração vem de variáveis de ambiente
            Console.WriteLine("  Coloque estas duas variáveis de ambiente no servidor e reinicie a API:");
            Console.WriteLine($"  Admin__Path={path}");
            Console.WriteLine($"  Admin__PasswordHash={hash}");
        }
    }

    // pergunta até a senha servir e as duas digitações baterem. null = desistiu
    private static string? AskPassword()
    {
        while (true)
        {
            var password = ReadHidden($"  Senha nova do painel (mínimo {AdminPanel.PasswordMinLength}, não aparece enquanto digita): ");
            if (string.IsNullOrEmpty(password)) return null;

            if (AdminPanel.ValidatePassword(password) is { } error)
            {
                Console.WriteLine($"  {error}");
                continue;
            }

            var again = ReadHidden("  Digite de novo: ");
            if (again == password) return password;
            if (again is null) return null;
            Console.WriteLine("  As duas ficaram diferentes. Tente de novo.");
        }
    }

    // lê uma linha sem mostrar nada na tela. null = não tem mais o que ler
    private static string? ReadHidden(string question)
    {
        Console.Write(question);
        if (Console.IsInputRedirected)
        {
            var line = Console.ReadLine();
            Console.WriteLine();
            return line;
        }

        var typed = new StringBuilder();
        while (Console.ReadKey(intercept: true) is var key && key.Key != ConsoleKey.Enter)
        {
            if (key.Key == ConsoleKey.Backspace) typed.Length = Math.Max(0, typed.Length - 1);
            else if (!char.IsControl(key.KeyChar)) typed.Append(key.KeyChar);
        }
        Console.WriteLine();
        return typed.ToString();
    }

    // o user-secrets é um arquivo na pasta do usuário do Windows, fora do projeto
    private static void SaveToUserSecrets(string path, string hash)
    {
        var id = typeof(AdminSetup).Assembly
            .GetCustomAttributes(typeof(UserSecretsIdAttribute), false)
            .Cast<UserSecretsIdAttribute>()
            .Single().UserSecretsId;
        var file = PathHelper.GetSecretsPathFromSecretsId(id);

        var secrets = File.Exists(file) ? JsonNode.Parse(File.ReadAllText(file))!.AsObject() : [];
        secrets[AdminPanel.PathSetting] = path;
        secrets[AdminPanel.PasswordSetting] = hash;

        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllText(file, secrets.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
    }
}
