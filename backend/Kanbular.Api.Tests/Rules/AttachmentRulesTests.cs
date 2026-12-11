using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class AttachmentRulesTests
{
    [Fact]
    public void The_content_type_comes_from_the_extension()
    {
        var error = AttachmentRules.Validate("foto.PNG", 1000, out var fileName, out var contentType);

        Assert.Null(error);
        Assert.Equal("foto.PNG", fileName);
        Assert.Equal("image/png", contentType);
    }

    [Fact]
    public void Folders_in_the_file_name_are_removed()
    {
        AttachmentRules.Validate("../../segredo/nota.txt", 10, out var fileName, out _);

        Assert.Equal("nota.txt", fileName);
    }

    [Theory]
    [InlineData("pagina.html", 100, "Tipo de arquivo não permitido.")]
    [InlineData("desenho.svg", 100, "Tipo de arquivo não permitido.")]
    [InlineData("vazio.txt", 0, "Arquivo vazio.")]
    [InlineData("grande.pdf", AttachmentRules.MaxFileSize + 1, "O arquivo passa de 5 MB.")]
    public void Dangerous_or_invalid_files_are_refused(string name, long size, string expected)
    {
        Assert.Equal(expected, AttachmentRules.Validate(name, size, out _, out _));
    }
}
