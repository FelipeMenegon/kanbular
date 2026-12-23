using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

// Testes de unidade: testam uma função sozinha, sem banco e sem HTTP.
// [Fact] = um teste. [Theory] + [InlineData] = o mesmo teste rodado uma vez
// pra cada linha de dados.
public class AuthRulesTests
{
    [Fact]
    public void A_valid_registration_has_no_error()
    {
        var error = AuthRules.ValidateRegister("Ana", "ana@kanbular.dev", "senha123!");

        Assert.Null(error);
    }

    [Theory]
    [InlineData("", "ana@kanbular.dev", "senha123!", "Nome é obrigatório")]
    [InlineData("Ana", "", "senha123!", "Email é obrigatório")]
    [InlineData("Ana", "isso-nao-e-email", "senha123!", "Email inválido")]
    [InlineData("Ana", "ana@kanbular.dev", "a1!", "Senha deve ter pelo menos 8 caracteres")]
    [InlineData("Ana", "ana@kanbular.dev", "semnumero!", "Senha precisa ter pelo menos um número")]
    [InlineData("Ana", "ana@kanbular.dev", "semespecial1", "Senha precisa ter pelo menos um caractere especial")]
    public void An_invalid_registration_says_what_is_wrong(string name, string email, string password, string expected)
    {
        var error = AuthRules.ValidateRegister(name, email, password);

        Assert.Equal(expected, error);
    }

    [Fact]
    public void A_name_longer_than_the_limit_is_refused()
    {
        var name = new string('a', AuthRules.NameMaxLength + 1);

        Assert.Equal("Nome pode ter no máximo 80 caracteres", AuthRules.ValidateName(name));
    }

    [Theory]
    [InlineData("Ana", "", "", "", null)]
    [InlineData("", "Ana", "", "", "Nome é obrigatório")]
    [InlineData("Ana", "Um nome público grande demais pro limite!", "", "", "Nome público pode ter no máximo 40 caracteres")]
    [InlineData("Ana", "", "ela/dela e mais um monte de coisa", "", "Pronomes podem ter no máximo 30 caracteres")]
    public void The_profile_checks_each_field(string name, string displayName, string pronouns, string jobTitle, string? expected)
    {
        Assert.Equal(expected, AuthRules.ValidateProfile(name, displayName, pronouns, jobTitle));
    }

    [Fact]
    public void Emails_are_compared_without_spaces_and_case()
    {
        Assert.Equal("ana@x.com", AuthRules.NormalizeEmail("  Ana@X.com "));
    }

    [Theory]
    [InlineData("Porra", null, null, null)]
    [InlineData("Ana", "Porra", null, null)]
    [InlineData("Ana", null, "porra", null)]
    [InlineData("Ana", null, null, "Chefe da porra toda")]
    public void No_profile_field_accepts_swear_words(string name, string? displayName, string? pronouns, string? jobTitle)
    {
        Assert.StartsWith("Palavrões não são permitidos", AuthRules.ValidateProfile(name, displayName, pronouns, jobTitle));
        Assert.Null(AuthRules.ValidateProfile("Ana", "Aninha", "ela/dela", "Dev"));
    }

    [Theory]
    [InlineData("Ana Souza", "ana@x.com", "Ana Souza")]
    [InlineData(null, "ana.souza@x.com", "ana.souza")]
    [InlineData("   ", "bia@x.com", "bia")]
    [InlineData("Ganhe em loja.com", "bia@x.com", "bia")]
    [InlineData("Chama no zap", "bia@x.com", "bia")]
    [InlineData("Merda", "bia@x.com", "bia")]
    [InlineData("Merda", "puta@x.com", "Usuário")]
    public void A_google_account_gets_a_name(string? googleName, string email, string expected)
    {
        Assert.Equal(expected, AuthRules.NameFromGoogle(googleName, email));
    }
}
