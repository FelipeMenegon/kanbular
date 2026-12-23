using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using Kanbular.Api.Localization;
using Kanbular.Api.Rules;
using Kanbular.Api.Services;
using Kanbular.Api.Tests.Helpers;
using static Kanbular.Api.Localization.Texts;

namespace Kanbular.Api.Tests.Localization;

// As mensagens da API em inglês e espanhol
public class TranslationsTests
{
    // ---------- não falta nem sobra nada ----------

    // Lê o código da API e junta todas as chaves: os T("...") e T($"...") e o que é
    // traduzido depois de gravado no banco (o registro do painel)
    [Fact]
    public void Every_message_in_the_code_has_a_translation_and_nothing_is_left_over()
    {
        var used = new HashSet<string>();
        foreach (var file in Directory.EnumerateFiles(ApiFolder(), "*.cs", SearchOption.AllDirectories))
        {
            if (Regex.IsMatch(file, @"[\\/](bin|obj|Migrations|Localization)[\\/]")) continue;
            var code = Regex.Replace(File.ReadAllText(file), @"^\s*//.*$", "", RegexOptions.Multiline);
            var pattern = file.Contains($"{Path.DirectorySeparatorChar}Admin{Path.DirectorySeparatorChar}")
                ? @"(?:\bT\(|(?:LogAsync|SaveAsync)\((?:\w+ \? )?|(?<=SaveAsync\([^;]*) : )(\$?)""([^""]*)"""
                : @"\bT\((\$?)""([^""]*)""";
            foreach (Match text in Regex.Matches(code, pattern))
                used.Add(text.Groups[1].Value == "$" ? KeyOf(text.Groups[2].Value) : text.Groups[2].Value);
        }

        // estes chegam ao T por uma variável
        used.UnionWith(ColumnRules.Defaults.Select(c => c.Name));
        used.Add(ProjectRules.MainName);
        used.UnionWith(ModerationRules.Labels);
        used.Add(ModerationRules.Explain(new ModerationResult(Verdict.Unavailable)));

        Assert.True(used.Count > 150, "a leitura do código parou de achar as mensagens");
        Assert.Empty(used.Except(Translations.All.Keys));
        Assert.Empty(Translations.All.Keys.Except(used));
    }

    [Fact]
    public void Each_translation_has_the_same_placeholders_and_the_same_ending()
    {
        static string Placeholders(string text) =>
            string.Join(",", Regex.Matches(text, @"\{\d+\}").Select(m => m.Value).Distinct().Order());
        static bool Dot(string text) => text.EndsWith('.');

        Assert.All(Translations.All, item =>
        {
            foreach (var text in new[] { item.Value.En, item.Value.Es })
            {
                Assert.False(string.IsNullOrWhiteSpace(text));
                Assert.Equal(Placeholders(item.Key), Placeholders(text));
                Assert.Equal(Dot(item.Key), Dot(text));
                Assert.DoesNotMatch("(?i)[ãõçàâêô]", text);
            }
        });
    }

    // $"até {MaxNameLength} caracteres" -> "até {0} caracteres"
    private static string KeyOf(string interpolated)
    {
        var index = 0;
        return Regex.Replace(interpolated, @"\{[^}]*\}", _ => $"{{{index++}}}");
    }

    private static string ApiFolder([CallerFilePath] string here = "") =>
        Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "..", "..", "Kanbular.Api"));

    // ---------- como a tradução funciona ----------

    [Theory]
    [InlineData("pt-BR", "O nome pode ter até 60 caracteres.", "Palavrões não são permitidos no nome do projeto.")]
    [InlineData("en", "The name can have up to 60 characters.", "Swear words aren't allowed in the project name.")]
    [InlineData("es-MX", "El nombre puede tener hasta 60 caracteres.", "No se permiten palabrotas en el nombre del proyecto.")]
    [InlineData("fr", "O nome pode ter até 60 caracteres.", "Palavrões não são permitidos no nome do projeto.")]
    public void Rules_answer_in_the_language_of_the_request(string language, string tooLong, string swearing)
    {
        using var _ = Language.In(language);

        Assert.Equal(tooLong, ProjectRules.Validate(new string('a', 61), "purple", "solid"));
        Assert.Equal(swearing, ProjectRules.Validate("projeto de merda", "purple", "solid"));
    }

    [Fact]
    public void What_was_typed_is_never_read_as_a_placeholder()
    {
        using var _ = Language.In("en");
        var name = "{0} {name}";

        Assert.Equal("You and {0} {name} are already collaborators", T($"Você e {name} já são colaboradores"));
    }

    [Fact]
    public void Stored_texts_are_translated_when_read()
    {
        const string deleted = "Excluiu o comentário #12 (da conta #3, no template #45)";
        Assert.Equal(deleted, TranslateStored(deleted));

        using var _ = Language.In("es");
        Assert.Equal("Eliminó el comentario #12 (de la cuenta #3, en la plantilla #45)", TranslateStored(deleted));
        Assert.Equal("Algo antigo, sem tradução", TranslateStored("Algo antigo, sem tradução"));
    }

    [Fact]
    public void The_explanation_of_the_filter_is_stored_in_portuguese_and_translated_when_read()
    {
        using var _ = Language.In("en");
        var saved = ModerationRules.Explain(new ModerationResult(Verdict.Doubtful, "violence", 0.82));

        Assert.Equal("Pode ter violência (82%).", saved);
        Assert.Equal("May contain violence (82%).", ModerationRules.TranslateExplanation(saved));
    }

    [Fact]
    public void Factory_columns_go_back_to_portuguese_when_saved()
    {
        using var _ = Language.In("en");

        Assert.Equal("Concluído", ColumnRules.StoredName("done", "Done"));
        Assert.Equal("Finished", ColumnRules.StoredName("done", "Finished")); // a pessoa renomeou
        Assert.Equal("Done", ColumnRules.StoredName("c1234567", "Done")); // é uma coluna dela
    }

    // ---------- os templates oficiais ----------

    public static TheoryData<string> Languages => ["en", "es"];

    private static IReadOnlyList<OfficialTemplate> Catalog(string language) =>
        language == "en" ? OfficialTemplatesEn.All : OfficialTemplatesEs.All;

    [Theory]
    [MemberData(nameof(Languages))]
    public void Official_templates_are_the_same_in_every_language(string language)
    {
        // tudo menos os textos
        static object Shape(OfficialTemplate t) => new
        {
            t.Key, t.Content.Category, t.Content.Color, t.Content.Style, t.Content.AllowNewTasks,
            Columns = string.Join("|", t.Content.Columns.Select(c =>
                $"{c.Key}:{string.Join(",", c.Tasks.Select(task => $"{task.Priority}{(task.Description == "" ? "" : "+")}"))}")),
        };

        Assert.Equal(OfficialTemplates.All.Select(Shape), Catalog(language).Select(Shape));
        Assert.All(Catalog(language), t => Assert.Null(TemplateRules.Validate(t.Content)));
        Assert.All(Catalog(language), t => Assert.DoesNotMatch(
            "(?i)[ãõçàâêô]",
            string.Join(" ", t.Content.Columns.SelectMany(c => c.Tasks.Select(x => $"{x.Title} {x.Description} {c.Name}"))
                .Append($"{t.Content.Title} {t.Content.Summary}"))));
    }

    // o mesmo cuidado do Some_official_template_is_locked..., nos outros idiomas
    [Theory]
    [MemberData(nameof(Languages))]
    public void Locked_templates_never_ask_for_what_they_block(string language) =>
        Assert.All(
            Catalog(language).Where(t => !t.Content.AllowNewTasks).SelectMany(t => t.Content.Columns).SelectMany(c => c.Tasks),
            t => Assert.DoesNotMatch(@"(?i)\b(create|add|rename|crea|crear|añade|añadir|renombra)\b", $"{t.Title} {t.Description}"));

    [Fact]
    public async Task An_official_template_is_shown_copied_and_found_in_the_language_of_the_person()
    {
        using var database = new TestDatabase();
        var ana = await database.AddUserAsync();
        await database.Templates().SyncOfficialsAsync(OfficialTemplates.All);

        using var _ = Language.In("en");
        var card = Assert.Single((await database.Templates().ListAsync(ana, "weekly planner")).Items);
        Assert.Equal(("Weekly planner", "Inbox"), (card.Title, card.Columns[0].Name));
        Assert.Contains((await database.Templates().ListAsync(ana, "planejamento")).Items, t => t.Id == card.Id);

        var template = await database.Templates().GetAsync(ana, card.Id);
        Assert.Equal("How to use this board", template.Columns[0].Tasks[0].Title);

        // a cópia nasce traduzida, e a coluna de fábrica fica em português no banco (o front traduz)
        var project = await database.Templates().UseAsync(ana, card.Id);
        Assert.Equal("Weekly planner", project.Name);
        Assert.Equal(["Inbox", "This week", "Today", "Waiting on someone", "Concluído"], project.Columns.Select(c => c.Name));

        // e o original não mudou
        using var portuguese = Language.In("pt-BR");
        Assert.Equal("Planejamento da semana", (await database.Templates().GetAsync(ana, card.Id)).Card.Title);
    }
}
