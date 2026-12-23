using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class ModerationRulesTests
{
    [Theory]
    [InlineData("violence", 0.94, true)] // "Vou te matar"
    [InlineData("violence", 0.35, false)] // "Kill Bill"
    [InlineData("sexual", 0.57, true)]
    [InlineData("sexual", 0.2, false)] // "Mata Hari"
    public void A_doubtful_name_is_refused_unless_it_may_be_a_surname(string category, double score, bool refused) =>
        Assert.Equal(refused, ModerationRules.RefusesName(
            ModerationRules.Judge(new Dictionary<string, double?> { [category] = score })));

    [Theory]
    [InlineData("sexual", 0.1, Verdict.Clean)]
    [InlineData("sexual", 0.3, Verdict.Doubtful)]
    [InlineData("sexual", 0.5, Verdict.Refused)]
    [InlineData("sexual/minors", 0.3, Verdict.Refused)]
    [InlineData("self-harm/intent", 0.99, Verdict.Doubtful)] // quem pede ajuda não é recusado
    [InlineData("categoria-nova", 0.99, Verdict.Clean)]
    public void Each_category_has_its_own_limits(string category, double score, Verdict expected) =>
        Assert.Equal(expected, ModerationRules.Judge([new(category, score), new("illicit", null)]).Verdict);

    [Fact]
    public void The_worst_category_decides()
    {
        var result = ModerationRules.Judge([new("violence", 0.8), new("hate", 0.76), new("sexual", 0.3)]);

        Assert.Equal((Verdict.Refused, "hate"), (result.Verdict, result.Category));
    }
}
