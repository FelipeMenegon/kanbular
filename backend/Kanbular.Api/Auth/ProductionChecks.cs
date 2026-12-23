namespace Kanbular.Api.Auth;

// Em produção a API não sobe com uma proteção faltando. Melhor falhar na hora de
// publicar, dizendo o que falta, do que o site funcionar desprotegido.
public static class ProductionChecks
{
    // onde ficam as chaves que criptografam os cookies de sessão
    public const string KeysPathSetting = "DataProtection:KeysPath";

    public static List<string> Problems(IConfiguration config)
    {
        var problems = new List<string>();

        // as de teste começam com 1x000, 2x000 ou 3x000
        var captcha = config["Captcha:SecretKey"];
        if (string.IsNullOrWhiteSpace(captcha))
            problems.Add("Captcha:SecretKey não foi configurada");
        else if (captcha.Length > 5 && captcha[1..].StartsWith("x0000"))
            problems.Add("Captcha:SecretKey é a chave de teste da Cloudflare, que não barra robôs");

        if (!Uri.TryCreate(config["FrontendUrl"], UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps)
            problems.Add("FrontendUrl precisa ser o endereço do site, com https://");

        if (string.IsNullOrWhiteSpace(config.GetConnectionString("Default")))
            problems.Add("ConnectionStrings:Default (o banco) não foi configurada");

        // sem uma pasta fixa, cada publicação cria chaves novas e desloga todo mundo
        if (string.IsNullOrWhiteSpace(config[KeysPathSetting]))
            problems.Add($"{KeysPathSetting} precisa ser uma pasta que continua existindo entre as publicações");

        return problems;
    }
}
