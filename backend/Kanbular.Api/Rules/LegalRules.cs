namespace Kanbular.Api.Rules;

// regras dos Termos de Uso e da Política de Privacidade (página /terms do front)
public static class LegalRules
{
    // Versão dos termos em vigor: a data da última atualização, a mesma que a
    // página mostra (LEGAL.updatedAt no terms.ts). Mudou o texto dos termos?
    // Troque aqui também. Cada conta guarda a versão que aceitou, e o histórico
    // do git mostra o texto exato de cada versão.
    public const string TermsVersion = "2026-12-10";
}
