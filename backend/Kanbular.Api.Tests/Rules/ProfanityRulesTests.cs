using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class ProfanityRulesTests
{
    [Theory]
    [InlineData("Merda")]
    [InlineData("Bosta puta que pariu")]
    [InlineData("M3RDAAA")]
    [InlineData("Merda!")]
    [InlineData("merda123")]
    [InlineData("p u t a")]
    [InlineData("m.e.r.d.a")]
    [InlineData("P0rr@")]
    [InlineData("Seu arrombado")]
    [InlineData("Caralhooo")]
    [InlineData("vai tomar no cu")]
    [InlineData("Cu")]
    [InlineData("Fuck you")]
    [InlineData("FDP")]
    public void A_swear_word_is_found_even_in_disguise(string text) => Assert.True(ProfanityRules.HasProfanity(text));

    [Theory]
    [InlineData("Hitler")]
    [InlineData("Adolf H1tler")]
    [InlineData("Estuprador")]
    [InlineData("Pedófilo")]
    [InlineData("p e d o f i l o")]
    [InlineData("Neonazista")]
    public void An_offensive_word_is_refused_only_in_names(string name)
    {
        Assert.Equal("Palavras ofensivas não são permitidas no nome.", AuthRules.ValidateName(name));
        Assert.False(ProfanityRules.HasProfanity(name));
    }

    [Theory]
    [InlineData("Ignazio Nazário")]
    [InlineData("Nazira Sieg")]
    [InlineData("Teófilo Heil")]
    [InlineData("Pedro Filó")]
    public void Names_that_look_like_an_offensive_word_are_fine(string name) => Assert.Null(AuthRules.ValidateName(name));

    [Fact]
    public void The_whole_board_is_checked_and_the_message_says_where()
    {
        Assert.Equal("Palavrões não são permitidos no título da tarefa.", TaskRules.Validate("Porra", "low"));
        Assert.Equal("Palavrões não são permitidos na descrição da tarefa.", TaskRules.Validate("Ler", "low", "que merda"));
        Assert.Equal("Palavrões não são permitidos nas etiquetas.", TaskRules.Validate(null, null, labels: ["Casa", "Bosta"]));
        Assert.Equal("Palavrões não são permitidos na checklist.", TaskRules.Validate(null, null, checklist: [new("Puta", false)]));
        Assert.Equal("Palavrões não são permitidos nos comentários da tarefa.", TaskRules.ValidateComment("porra"));
        Assert.Equal("Palavrões não são permitidos nos comentários.", TemplateRules.ValidateComment("Que template foda"));
        Assert.Null(TemplateRules.ValidateComment("Que template incrível"));
        Assert.Equal("Palavrões não são permitidos no nome da coluna.", ColumnRules.Validate("Merda", "gray"));
        Assert.Equal("Palavrões não são permitidos no nome do projeto.", ProjectRules.Validate("Merda", "teal", "solid"));
        Assert.Equal("Palavrões não são permitidos no nome do arquivo.", AttachmentRules.Validate("porra.png", 10, out _, out _));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("Disputa de computadores com o deputado")]
    [InlineData("Bruno Pinto Rego")]
    [InlineData("Merdan Yildiz")]
    [InlineData("Maria Rola")]
    [InlineData("Porto, por aí, porão e esporte")]
    [InlineData("Curso, currículo e cuidado")]
    [InlineData("Massa molar do Cu e do Zn")]
    [InlineData("Milho, cornucópia e corneta")]
    [InlineData("Ele porá a mesa")]
    [InlineData("Parar com a pornografia")]
    [InlineData("Níger e Nigéria")]
    [InlineData("Plano A B C")]
    [InlineData("Terminar até 10/05 às 14:30")]
    public void Ordinary_words_and_names_are_fine(string? text) => Assert.False(ProfanityRules.HasProfanity(text));
}
