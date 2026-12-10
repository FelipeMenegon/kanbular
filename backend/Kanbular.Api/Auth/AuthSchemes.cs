namespace Kanbular.Api.Auth;

// nomes usados no Program.cs e no AuthController (um lugar só, pra não errar a digitação)
public static class AuthSchemes
{
    // cookie de passagem do login com Google
    public const string External = "External";

    // regra de limite de tentativas do login e do cadastro
    public const string RateLimitPolicy = "auth";
}
