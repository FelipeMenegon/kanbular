import { locale, t } from '../i18n/translate';

const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

// "Agora", "Há 5 minutos", "Ontem": aparece sozinho na linha, então começa
// com maiúscula
export function timeAgo(iso: string) {
  const text = relativeTime(iso);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function relativeTime(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const minutes = Math.round(diff / 60_000);

  if (Math.abs(minutes) < 1) return t('agora');
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');

  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');

  return relative.format(Math.round(hours / 24), 'day');
}
