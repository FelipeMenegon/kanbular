using Kanbular.Api.Rules;

namespace Kanbular.Api.Tests.Rules;

public class AvatarRulesTests
{
    [Theory]
    [InlineData("Ana Clara Souza", "AS")]
    [InlineData("  ana   souza ", "AS")]
    [InlineData("Ana", "A")]
    [InlineData(" ", "")]
    public void The_initials_are_the_first_and_last_names(string name, string expected)
    {
        Assert.Equal(expected, AvatarRules.InitialsOf(name));
    }

    [Fact]
    public void A_photo_is_read_from_the_data_url()
    {
        byte[] png = [0x89, 0x50, 0x4E, 0x47, 1, 2, 3];

        Assert.Null(AvatarRules.ParsePhoto($"data:image/png;base64,{Convert.ToBase64String(png)}", out var data, out var type));

        Assert.Equal(png, data);
        Assert.Equal("image/png", type);
    }

    [Theory]
    [InlineData("data:image/svg+xml;base64,PHN2Zz4=")] // svg pode ter script dentro
    [InlineData("data:image/png;base64,PHN2Zz4=")] // diz que é png, mas não é
    [InlineData("data:image/png;base64,###")]
    [InlineData("https://site.com/foto.png")]
    public void What_is_not_a_photo_is_refused(string dataUrl)
    {
        Assert.NotNull(AvatarRules.ParsePhoto(dataUrl, out _, out _));
    }

    [Fact]
    public void A_photo_that_is_too_big_is_refused()
    {
        var big = new byte[AvatarRules.MaxPhotoBytes + 3];
        byte[] jpeg = [0xFF, 0xD8, 0xFF];
        jpeg.CopyTo(big, 0);

        Assert.Equal(
            "A foto ficou grande demais.",
            AvatarRules.ParsePhoto($"data:image/jpeg;base64,{Convert.ToBase64String(big)}", out _, out _));
    }
}
