using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class TextRulesTests
{
    [Theory]
    [InlineData("abc", 3, "abc")]
    [InlineData("abcd", 3, "abc")]
    [InlineData("ab😀c", 3, "ab")] // o emoji ocupa dois: ou entra inteiro, ou fica fora
    [InlineData("a😀bc", 3, "a😀")]
    public void Cutting_never_splits_an_emoji(string text, int max, string expected) =>
        Assert.Equal(expected, TextRules.Cut(text, max));

    [Fact]
    public void Invisible_characters_are_removed() =>
        Assert.Equal("fotofinal.png", TextRules.WithoutControls("foto\0fi\r\nnal.png"));
}
