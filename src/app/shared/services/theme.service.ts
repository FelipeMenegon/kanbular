import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

// mesma chave lida pelo script inline do index.html, que aplica o tema
// antes do Angular carregar (evita piscar branco ao abrir no modo escuro)
const STORAGE_KEY = 'kanbular-theme';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private document = inject(DOCUMENT);
  private systemDark = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');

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
  }

  toggle() {
    const next: Theme = this.isDark() ? 'light' : 'dark';
    this.theme.set(next);

    try {
      localStorage.setItem(STORAGE_KEY, next);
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
