namespace Kanbular.Api.Rules;

public static class TextRules
{
    // Corta sem partir um emoji no meio: ele ocupa dois "char", e metade de um
    // emoji não é um texto válido (o PostgreSQL recusa).
    public static string Cut(string text, int maxLength)
    {
        if (text.Length <= maxLength) return text;
        return text[..(char.IsHighSurrogate(text[maxLength - 1]) ? maxLength - 1 : maxLength)];
    }

    // tira o que não aparece na tela (nulo, quebra de linha...)
    public static string WithoutControls(string text) => string.Concat(text.Where(c => !char.IsControl(c)));
}
