import { locale, t } from '../i18n/translate';

// regras dos anexos: os mesmos valores ficam na API (Models/AttachmentRules.cs)
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB por arquivo
export const MAX_FILES_PER_TASK = 5;

export const ALLOWED_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp',
  'pdf',
  'doc', 'docx',
  'xls', 'xlsx',
  'ppt', 'pptx',
  'csv', 'txt',
];

// valor do accept="" do <input type="file">
export const ACCEPT_ATTRIBUTE = ALLOWED_EXTENSIONS.map((ext) => '.' + ext).join(',');

export function extensionOf(fileName: string) {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot + 1).toLowerCase();
}

export function isImage(fileName: string) {
  return ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extensionOf(fileName));
}

// devolve a mensagem de erro, ou null se o arquivo pode ser anexado
export function validateFile(file: File): string | null {
  if (!ALLOWED_EXTENSIONS.includes(extensionOf(file.name))) {
    return t('"{name}": tipo de arquivo não permitido', { name: file.name });
  }
  if (file.size === 0) {
    return t('"{name}" está vazio', { name: file.name });
  }
  if (file.size > MAX_FILE_SIZE) {
    return t('"{name}" passa de {size}', { name: file.name, size: formatSize(MAX_FILE_SIZE) });
  }
  return null;
}

// Vários de uma vez e um aviso só na tela: conta quantos foram e mostra o primeiro
// motivo. "errors" não pode vir vazio
export function filesErrorMessage(errors: string[]) {
  return errors.length === 1
    ? errors[0]
    : t('{count} arquivos não foram anexados. {reason}', { count: errors.length, reason: errors[0] });
}

// prints colados chegam todos como "image.png": dá um nome que dá pra distinguir
export function renamePastedImage(file: File, index: number) {
  if (!/^image\.(png|jpe?g|gif|webp)$/i.test(file.name)) return file;

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const suffix = index > 0 ? `-${index + 1}` : '';

  return new File([file], `${t('imagem')}_${stamp}${suffix}.${extensionOf(file.name)}`, { type: file.type });
}

const megabytes = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${megabytes.format(bytes / 1024 / 1024)} MB`;
}

// ícone (material symbols) e cor de cada tipo de arquivo
export function fileKind(fileName: string): { icon: string; kind: string } {
  const ext = extensionOf(fileName);
  if (isImage(fileName)) return { icon: 'image', kind: 'image' };
  if (ext === 'pdf') return { icon: 'picture_as_pdf', kind: 'pdf' };
  if (ext === 'doc' || ext === 'docx') return { icon: 'description', kind: 'word' };
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return { icon: 'table_chart', kind: 'excel' };
  if (ext === 'ppt' || ext === 'pptx') return { icon: 'slideshow', kind: 'powerpoint' };
  return { icon: 'draft', kind: 'other' };
}

// imagens de um Ctrl+V (print, imagem copiada no navegador).
// Se o clipboard tem texto, devolve [] e o texto é colado normalmente: copiar
// células do Excel ou um trecho do Word traz texto E uma imagem, e aí o texto vale.
export function imagesFromPaste(event: ClipboardEvent): File[] {
  const data = event.clipboardData;
  if (!data?.files.length) return [];
  if (data.getData('text/plain').trim()) return [];

  return Array.from(data.files)
    .filter((file) => isImage(file.name))
    .map(renamePastedImage);
}
