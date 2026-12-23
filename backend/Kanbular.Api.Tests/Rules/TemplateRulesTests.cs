using Kanbular.Api.Dtos;
using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class TemplateRulesTests
{
    private static readonly TemplateTaskRequest Task = new("Beber água", "", "low");
    private static TemplateColumnRequest Column(int tasks = 1) => new(null, "Hábitos", Enumerable.Repeat(Task, tasks).ToList());
    private static SaveTemplateRequest Valid => new(
        "Mudar de vida", "Para recomeçar", "personal", "purple", "gradient", true, [Column()]);

    [Fact]
    public void A_valid_template_has_no_error()
    {
        Assert.Null(TemplateRules.Validate(Valid));
        Assert.Null(TemplateRules.Validate(Valid with { Columns = [Column(TemplateRules.MaxTasks)] }));
    }

    public static TheoryData<SaveTemplateRequest, string> Invalid => new()
    {
        { Valid with { Title = "  " }, "Dê um título ao template." },
        { Valid with { Title = new string('a', 61) }, "O título pode ter até 60 caracteres." },
        { Valid with { Summary = "" }, "Conte em poucas palavras para que serve o template." },
        { Valid with { Summary = new string('a', 301) }, "O resumo pode ter até 300 caracteres." },
        { Valid with { Title = "Veja loja.com" }, "Links e e-mails não são permitidos no título." },
        { Valid with { Summary = "Em https://loja.shop" }, "Links e e-mails não são permitidos no resumo." },
        { Valid with { Title = "Bosta puta que pariu" }, "Palavrões não são permitidos no título." },
        { Valid with { Summary = "Que m3rda" }, "Palavrões não são permitidos no resumo." },
        { Valid with { Columns = [new(null, "Merda", [])] }, "Palavrões não são permitidos no nome da coluna." },
        { Valid with { Columns = [new(null, "Hábitos", [Task with { Description = "puta" }])] }, "Palavrões não são permitidos na descrição da tarefa." },
        { Valid with { Category = "vendas" }, "Categoria inválida." },
        { Valid with { Color = "arco-iris" }, "Cor inválida." },
        { Valid with { Style = "listrado" }, "Estilo inválido." },
        { Valid with { Columns = [] }, "O template precisa ter pelo menos uma coluna." },
        { Valid with { Columns = Enumerable.Repeat(Column(), 11).ToList() }, "Um template pode ter até 10 colunas." },
        { Valid with { Columns = [Column(60), Column(41)] }, "Um template pode ter até 100 tarefas." },
        { Valid with { Columns = [null!] }, "Template inválido." },
        { Valid with { Columns = [new(null, "Hábitos", [null!])] }, "Template inválido." },
        { Valid with { Columns = [new(null, " ", [])] }, "O nome da coluna é obrigatório." },
        { Valid with { Columns = [new(null, "Hábitos", [Task with { Title = "" }])] }, "O título da tarefa é obrigatório." },
        { Valid with { Columns = [new(null, "Hábitos", [Task with { Priority = "urgente" }])] }, "Prioridade inválida." },
        {
            Valid with { Columns = [new(null, "Hábitos", [Task with { Description = new string('a', 2001) }])] },
            "A descrição da tarefa pode ter até 2000 caracteres."
        },
    };

    [Theory]
    [MemberData(nameof(Invalid))]
    public void An_invalid_template_says_what_is_wrong(SaveTemplateRequest request, string expected)
    {
        Assert.Equal(expected, TemplateRules.Validate(request));
    }

    [Theory]
    [InlineData("  Saúde e AÇÃO ", "saude e acao")]
    [InlineData(null, "")]
    public void The_search_ignores_accents_and_case(string? text, string expected)
    {
        Assert.Equal(expected, TemplateRules.Normalize(text));
    }

    [Theory]
    [InlineData("antes\r\n[[img:12]]\r\ndepois", "antes\ndepois")]
    [InlineData("[[img:12]]", "")]
    [InlineData("fala de [[img:12]] no meio", "fala de [[img:12]] no meio")]
    public void Pasted_images_do_not_go_into_a_template(string description, string expected)
    {
        Assert.Equal(expected, TemplateRules.CleanDescription(description));
    }

    [Fact]
    public void A_comment_needs_text_and_has_a_limit()
    {
        Assert.Null(TemplateRules.ValidateComment("Adorei!"));
        Assert.NotNull(TemplateRules.ValidateComment("   "));
        Assert.NotNull(TemplateRules.ValidateComment("Veja www.loja.com"));
        Assert.Equal("Telefone e pedidos de contato não são permitidos nos comentários.", TemplateRules.ValidateComment("Chama no zap"));
        Assert.NotNull(TemplateRules.ValidateComment(new string('a', 501)));
    }
}
