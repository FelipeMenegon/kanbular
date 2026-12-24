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

// mesmas chaves lidas pelo script inline do index.html, que aplica o tema
// antes do Angular carregar (evita piscar branco ao abrir no modo escuro)
const STORAGE_KEY = 'kanbular-theme';
const ACCENT_KEY = 'kanbular-accent';
const MOTION_KEY = 'kanbular-reduce-motion';

// Logos com o selo do "K" na cor de destaque. O roxo é o arquivo original;
// as outras cores são cópias com só o selo recolorido (logo-blue.png etc.).
export type LogoVariant = 'full' | 'mini';

export function logoSrc(variant: LogoVariant, theme: Theme, accent: AccentColor) {
  const base = variant === 'mini' ? 'logo-mini' : theme === 'dark' ? 'logo-dark' : 'logo';
  return `assets/logos/${base}${accent === 'purple' ? '' : '-' + accent}.png`;
}

// quanto a troca de tema espera pelo logo
const LOGO_WAIT_MS = 300;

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

  constructor() {
    const root = this.document.documentElement;

    effect(() => {
      root.dataset['theme'] = this.theme();
      // a barra do navegador no celular acompanha o header (--surface)
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', this.isDark() ? '#0f0f0f' : '#ffffff');
    });

    effect(() => {
      root.dataset['accent'] = this.accent();
    });

    effect(() => {
      if (this.reducedMotion()) root.dataset['reduceMotion'] = '';
      else delete root.dataset['reduceMotion'];
    });

    this.systemDark?.addEventListener('change', () => {
      this.systemTheme.set(this.readSystemTheme());
    });

  }

  // O logo do outro tema só é baixado quando a pessoa vai trocar: na transição a
  // tela nova é "fotografada" na hora, e um logo ainda carregando sairia em branco.
  private async loadLogo(theme: Theme) {
    if (!this.window?.Image) return;
    const image = new this.window.Image();
    image.src = logoSrc('full', theme, this.accent());
    const late = new Promise<void>((resolve) => setTimeout(resolve, LOGO_WAIT_MS));
    // não abriu ou demorou: troca o tema assim mesmo
    await Promise.race([image.decode?.().catch(() => {}), late]);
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

  setReducedMotion(reduced: boolean) {
    this.reducedMotion.set(reduced);
    this.write(MOTION_KEY, String(reduced));
  }

  // Troca o tema com a View Transitions API: o navegador guarda uma imagem da
  // tela atual e mostra a nova por cima, recortada num círculo que cresce.
  private async growBubble(preference: ThemePreference, next: Theme, origin?: Element | null) {
    const id = ++this.transitionId;
    await this.loadLogo(next);
    if (id !== this.transitionId) return; // clicou de novo enquanto esperava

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
