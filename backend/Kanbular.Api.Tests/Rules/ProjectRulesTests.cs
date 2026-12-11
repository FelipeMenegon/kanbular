using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class ProjectRulesTests
{
    [Fact]
    public void A_valid_project_has_no_error()
    {
        Assert.Null(ProjectRules.Validate("Meu projeto", "purple", "gradient"));
    }

    [Theory]
    [InlineData("   ", "purple", "gradient", "O nome do projeto é obrigatório.")]
    [InlineData("Projeto", "arco-iris", "gradient", "Cor inválida.")]
    [InlineData("Projeto", "purple", "listrado", "Estilo inválido.")]
    public void An_invalid_project_says_what_is_wrong(string name, string color, string style, string expected)
    {
        Assert.Equal(expected, ProjectRules.Validate(name, color, style));
    }

    [Fact]
    public void Every_project_starts_with_the_four_default_columns_in_order()
    {
        var columns = ColumnRules.CreateDefaults();

        Assert.Equal(["backlog", "todo", "in-progress", "done"], columns.Select(c => c.Key));
        Assert.Equal([0, 1, 2, 3], columns.Select(c => c.Position));
    }

    [Fact]
    public void New_column_keys_are_short_and_unique()
    {
        var first = ColumnRules.NewKey();
        var second = ColumnRules.NewKey();

        Assert.NotEqual(first, second);
        Assert.True(first.Length <= 20, "a Key cabe na coluna do banco (20 caracteres)");
    }
}
