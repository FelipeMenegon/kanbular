import {
  ApplicationRef,
  DOCUMENT,
  Injectable,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

export type Theme = 'light' | 'dark';

// "system" segue o tema do sistema operacional
export type ThemePreference = Theme | 'system';

export const ACCENT_COLORS = ['purple', 'blue', 'teal', 'green', 'orange', 'pink', 'red'] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

// paleta das cores das colunas do quadro (styles/_column-colors.scss).
// "theme" (padrão) usa tons da cor de destaque, pra não encher a tela de cor.
export const COLUMN_PALETTES = ['theme', 'neutral', 'soft', 'vivid'] as const;
export type ColumnPalette = (typeof COLUMN_PALETTES)[number];

// mesmas chaves lidas pelo script inline do index.html, que aplica o tema
// antes do Angular carregar (evita piscar branco ao abrir no modo escuro)
const STORAGE_KEY = 'kanbular-theme';
const ACCENT_KEY = 'kanbular-accent';
const MOTION_KEY = 'kanbular-reduce-motion';
const COLUMN_COLOR_KEY = 'kanbular-column-color';
const COLUMN_PALETTE_KEY = 'kanbular-column-palette';

// Logos com o selo do "K" na cor de destaque. O roxo é o arquivo original;
// as outras cores são cópias com só o selo recolorido (logo-blue.png etc.).
export type LogoVariant = 'full' | 'mini';

export function logoSrc(variant: LogoVariant, theme: Theme, accent: AccentColor) {
  const base = variant === 'mini' ? 'logo-mini' : theme === 'dark' ? 'logo-dark' : 'logo';
  return `assets/logos/${base}${accent === 'purple' ? '' : '-' + accent}.png`;
}

const BUBBLE_DURATION = 650;
const BUBBLE_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private document = inject(DOCUMENT);
  private appRef = inject(ApplicationRef);
  private window = this.document.defaultView;
  private systemDark = this.window?.matchMedia?.('(prefers-color-scheme: dark)');

  // identifica a transição mais recente, caso a pessoa clique várias vezes seguidas
  private transitionId = 0;

  readonly preference = signal<ThemePreference>(this.savedTheme() ?? 'system');

  // tema do sistema, atualizado quando a pessoa troca no sistema operacional
  readonly systemTheme = signal<Theme>(this.readSystemTheme());

  readonly theme = computed<Theme>(() => {
    const preference = this.preference();
    return preference === 'system' ? this.systemTheme() : preference;
  });

  readonly isDark = computed(() => this.theme() === 'dark');

  // cor dos destaques (botões, item ativo do menu, foco)
  readonly accent = signal<AccentColor>(this.savedAccent());

  readonly logo = computed(() => logoSrc('full', this.theme(), this.accent()));
  readonly logoMini = computed(() => logoSrc('mini', this.theme(), this.accent()));

  // desliga transições e animações do app todo (inclusive a bolha do tema)
  readonly reducedMotion = signal(this.read(MOTION_KEY) === 'true');

  // faixinha na cor da coluna no lado direito de cada task do quadro.
  // Ligada por padrão: só fica desligada se a pessoa desligou nas Configurações.
  readonly columnColor = signal(this.read(COLUMN_COLOR_KEY) !== 'false');

  // cores das colunas: tons da cor de destaque, cinzas, suaves ou coloridas
  readonly columnPalette = signal<ColumnPalette>(this.savedColumnPalette());

  constructor() {
    const root = this.document.documentElement;

    effect(() => {
      root.dataset['theme'] = this.theme();
    });

    effect(() => {
      root.dataset['accent'] = this.accent();
    });

    effect(() => {
      root.dataset['columnPalette'] = this.columnPalette();
    });

    effect(() => {
      if (this.reducedMotion()) root.dataset['reduceMotion'] = '';
      else delete root.dataset['reduceMotion'];
    });

    this.systemDark?.addEventListener('change', () => {
      this.systemTheme.set(this.readSystemTheme());
    });

    // deixa os logos claro e escuro da cor atual em cache: na transição de tema
    // a tela nova é "fotografada" na hora, e um logo ainda carregando sairia em branco
    effect(() => {
      const accent = this.accent();
      if (!this.window?.Image) return;
      for (const theme of ['light', 'dark'] as const) {
        new this.window.Image().src = logoSrc('full', theme, accent);
      }
    });
  }

  // origin: o botão clicado; a bolinha do tema novo nasce do centro dele
  toggle(origin?: Element | null) {
    this.setPreference(this.isDark() ? 'light' : 'dark', origin);
  }

  setPreference(preference: ThemePreference, origin?: Element | null) {
    if (preference === 'system') this.remove(STORAGE_KEY);
    else this.write(STORAGE_KEY, preference);

    const next = preference === 'system' ? this.systemTheme() : preference;
    const reduceMotion =
      this.reducedMotion() ||
      this.window?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (
      next === this.theme() ||
      typeof this.document.startViewTransition !== 'function' ||
      reduceMotion
    ) {
      this.preference.set(preference);
      return;
    }

    this.growBubble(preference, next, origin);
  }

  setAccent(accent: AccentColor) {
    this.accent.set(accent);
    this.write(ACCENT_KEY, accent);
  }

  setColumnColor(enabled: boolean) {
    this.columnColor.set(enabled);
    this.write(COLUMN_COLOR_KEY, String(enabled));
  }

  setColumnPalette(palette: ColumnPalette) {
    this.columnPalette.set(palette);
    this.write(COLUMN_PALETTE_KEY, palette);
  }

  setReducedMotion(reduced: boolean) {
    this.reducedMotion.set(reduced);
    this.write(MOTION_KEY, String(reduced));
  }

  // Troca o tema com a View Transitions API: o navegador guarda uma imagem da
  // tela atual e mostra a nova por cima, recortada num círculo que cresce.
  private growBubble(preference: ThemePreference, next: Theme, origin?: Element | null) {
    const id = ++this.transitionId;
    const root = this.document.documentElement;
    const { x, y } = this.centerOf(origin);

    // raio até o canto da tela mais longe do botão
    const width = this.window?.innerWidth ?? 0;
    const height = this.window?.innerHeight ?? 0;
    const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

    const transition = this.document.startViewTransition(() => {
      root.dataset['themeTransition'] = next;
      this.preference.set(preference);
      root.dataset['theme'] = next;
      // renderiza já (logo, ícone) pra a tela nova sair completa na captura
      this.appRef.tick();
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
          },
          {
            duration: BUBBLE_DURATION,
            easing: BUBBLE_EASING,
            pseudoElement: '::view-transition-new(root)',
          },
        );
      })
      .catch(() => {});

    transition.finished
      .catch(() => {})
      .finally(() => {
        if (id === this.transitionId) delete root.dataset['themeTransition'];
      });
  }

  // centro do botão; sem botão, o centro da tela
  private centerOf(element?: Element | null) {
    if (element) {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }

    return { x: (this.window?.innerWidth ?? 0) / 2, y: (this.window?.innerHeight ?? 0) / 2 };
  }

  private savedTheme(): Theme | null {
    const saved = this.read(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  }

  private savedAccent(): AccentColor {
    const saved = this.read(ACCENT_KEY);
    return ACCENT_COLORS.find((color) => color === saved) ?? 'purple';
  }

  private savedColumnPalette(): ColumnPalette {
    const saved = this.read(COLUMN_PALETTE_KEY);
    return COLUMN_PALETTES.find((palette) => palette === saved) ?? 'theme';
  }

  private readSystemTheme(): Theme {
    return this.systemDark?.matches ? 'dark' : 'light';
  }

  private read(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // storage bloqueado (aba anônima, etc.): só não fica salvo
    }
  }

  private remove(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {
      // storage bloqueado: nada a remover
    }
  }
}
