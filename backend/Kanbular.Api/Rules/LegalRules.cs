namespace Kanbular.Api.Rules;

// regras dos Termos de Uso e da Política de Privacidade (página /terms do front)
public static class LegalRules
{
    // Versão dos termos em vigor: a data da última atualização. Mudou o texto dos
    // termos? Troque aqui e no front (shared/config/legal.config.ts, que também tem
    // o resumo do que mudou). Com isso, todo mundo que aceitou uma versão anterior
    // recebe o aviso na aba Sistema do sino. Cada conta guarda a versão que aceitou,
    // e o histórico do git mostra o texto exato de cada uma.
    public const string TermsVersion = "2026-12-24";
}
