// Imagens coladas na descrição ficam no texto como [[img:ID]], numa linha só delas.
// A API usa o mesmo formato (Data/InlineImages.cs) pra ligar as imagens à task.

export const MAX_INLINE_IMAGES = 10;

const TOKEN_LINE = /^\[\[img:(\d+)\]\]$/;

export function imageToken(id: number) {
  return `[[img:${id}]]`;
}

// id da imagem se a linha for só um [[img:ID]], senão null
export function imageIdOf(line: string): number | null {
  const match = TOKEN_LINE.exec(line);
  return match ? Number(match[1]) : null;
}

// descrição sem as imagens: o que aparece no card e entra na busca
export function plainDescription(description: string | null | undefined) {
  return (description ?? '')
    .split('\n')
    .filter((line) => imageIdOf(line) === null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
