using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class CollabRulesTests
{
    [Fact]
    public void A_new_code_has_8_characters_from_the_alphabet()
    {
        var code = CollabRules.NewCode();

        Assert.Equal(CollabRules.CodeLength, code.Length);
        Assert.All(code, c => Assert.Contains(c, CollabRules.Alphabet));
    }

    [Fact]
    public void Two_new_codes_are_different()
    {
        Assert.NotEqual(CollabRules.NewCode(), CollabRules.NewCode());
    }

    [Theory]
    [InlineData(" 7x3q-9mka ", "7X3Q9MKA")]
    [InlineData("7X3Q 9MKA", "7X3Q9MKA")]
    [InlineData(null, "")]
    public void The_code_ignores_spaces_dashes_and_casing(string? typed, string expected)
    {
        Assert.Equal(expected, CollabRules.NormalizeCode(typed));
    }

    [Theory]
    [InlineData("", "Digite o código do colaborador")]
    [InlineData("7X3Q", "O código tem 8 letras e números, como 7X3Q-9MKA")]
    [InlineData("7X3Q9MK0", "O código tem 8 letras e números, como 7X3Q-9MKA")]
    public void An_invalid_code_says_what_is_wrong(string code, string expected)
    {
        Assert.Equal(expected, CollabRules.ValidateCode(code));
    }

    [Theory]
    [InlineData("Ana Souza", "", "Ana")]
    [InlineData("Ana Souza", "Aninha", "Aninha")]
    public void The_public_name_is_the_display_name_or_the_first_name(string name, string displayName, string expected)
    {
        Assert.Equal(expected, CollabRules.PublicName(name, displayName));
    }
}
