namespace Kanbular.Api.Auth;

// Em produção a API não sobe com uma proteção faltando. Melhor falhar na hora de
// publicar, dizendo o que falta, do que o site funcionar desprotegido.
public static class ProductionChecks
{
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

        return problems;
    }
}
