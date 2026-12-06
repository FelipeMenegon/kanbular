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

// mesma chave lida pelo script inline do index.html, que aplica o tema
// antes do Angular carregar (evita piscar branco ao abrir no modo escuro)
const STORAGE_KEY = 'kanbular-theme';

const LOGOS = ['assets/logos/logo.png', 'assets/logos/logo-dark.png'];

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

  theme = signal<Theme>(this.savedTheme() ?? this.systemTheme());

  isDark = computed(() => this.theme() === 'dark');

  constructor() {
    effect(() => {
      this.document.documentElement.dataset['theme'] = this.theme();
    });

    // enquanto a pessoa não escolheu um tema, acompanha o do sistema
    this.systemDark?.addEventListener('change', () => {
      if (!this.savedTheme()) this.theme.set(this.systemTheme());
    });

    // deixa os dois logos em cache: na transição a tela nova é "fotografada"
    // na hora, e um logo ainda carregando apareceria em branco
    if (this.window?.Image) {
      for (const src of LOGOS) new this.window.Image().src = src;
    }
  }

  // origin: o botão clicado; a bolinha do tema novo nasce do centro dele
  toggle(origin?: Element | null) {
    const next: Theme = this.isDark() ? 'light' : 'dark';
    this.save(next);

    const reduceMotion = this.window?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (typeof this.document.startViewTransition !== 'function' || reduceMotion) {
      this.theme.set(next);
      return;
    }

    this.growBubble(next, origin);
  }

  // Troca o tema com a View Transitions API: o navegador guarda uma imagem da
  // tela atual e mostra a nova por cima, recortada num círculo que cresce.
  private growBubble(next: Theme, origin?: Element | null) {
    const id = ++this.transitionId;
    const root = this.document.documentElement;
    const { x, y } = this.centerOf(origin);

    // raio até o canto da tela mais longe do botão
    const width = this.window?.innerWidth ?? 0;
    const height = this.window?.innerHeight ?? 0;
    const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

    const transition = this.document.startViewTransition(() => {
      root.dataset['themeTransition'] = next;
      this.theme.set(next);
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

  private save(theme: Theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // storage bloqueado (aba anônima, etc.): o tema só não fica salvo
    }
  }

  private savedTheme(): Theme | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  }

  private systemTheme(): Theme {
    return this.systemDark?.matches ? 'dark' : 'light';
  }
}
