using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class SpamRulesTests
{
    [Theory]
    [InlineData("Veja https://exemplo.dev")]
    [InlineData("WWW.loja.com.br")]
    [InlineData("Compre em minha-loja.com")]
    [InlineData("fale comigo: ana@loja.com")]
    [InlineData("bit.ly/abc")]
    [InlineData("entre em t.me/grupo")]
    [InlineData("loja\u200B.com")] // caractere invisível no meio
    [InlineData("ｌｏｊａ．ｃｏｍ")] // letras largas
    public void A_link_is_found(string text) => Assert.True(SpamRules.HasLink(text));

    [Theory]
    [InlineData(null)]
    [InlineData("Adorei! Me ajudou muito.")]
    [InlineData("Gostei.me ajudou bastante")] // faltou o espaço
    [InlineData("Uso com Node.js e ASP.NET")]
    [InlineData("Custa R$ 1.500,00 e/ou 3.5 horas")]
    [InlineData("Maria J. Souza")]
    [InlineData("Estudar redes.Compare os dois")]
    public void Normal_text_is_not_a_link(string? text) => Assert.False(SpamRules.HasLink(text));

    [Theory]
    [InlineData("Ganhe 5 mil por dia sem sair de casa, chama no zap")]
    [InlineData("Me CHAMA no meu WhatsApp")]
    [InlineData("chama pv")]
    [InlineData("fale comigo no telegram")]
    [InlineData("Segue lá no Insta")]
    [InlineData("Meu zap é outro")]
    [InlineData("(11) 98765-4321")]
    [InlineData("liga 11987654321")]
    [InlineData("9 8765 4321")]
    [InlineData("98765-4321")]
    [InlineData("(11) 3456-7890")]
    [InlineData("+351 912 345 678")]
    [InlineData("+55 11 98765-4321")]
    public void A_phone_or_a_call_to_talk_elsewhere_is_found(string text) => Assert.True(SpamRules.HasContact(text));

    [Theory]
    [InlineData(null)]
    [InlineData("Planejamento 2024-2025")]
    [InlineData("Metas 12 2024 2025")]
    [InlineData("Responder o WhatsApp dos clientes")]
    [InlineData("Uso junto com o Telegram e meu WhatsApp")]
    [InlineData("Falar com o fornecedor no WhatsApp")]
    [InlineData("Esse template me chama a atenção no trabalho")]
    [InlineData("Juntar R$ 10.000,00 até 31/12/2026")]
    [InlineData("Reunião 10:30, sala 9, bloco 1200")]
    [InlineData("Um projeto privado")]
    public void Numbers_dates_and_app_names_are_not_contact(string? text) => Assert.False(SpamRules.HasContact(text));

    [Theory]
    [InlineData("Compre  JÁ!!", "compre já", true)]
    [InlineData("👍", "👍", true)]
    [InlineData("👍", "🎉", false)]
    [InlineData("Dica 1", "Dica 2", false)]
    public void Comments_are_compared_by_their_letters(string a, string b, bool same) =>
        Assert.Equal(same, SpamRules.Fingerprint(a) == SpamRules.Fingerprint(b));
}
