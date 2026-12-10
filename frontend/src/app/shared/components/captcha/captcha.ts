import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  model,
  viewChild,
} from '@angular/core';
import { CAPTCHA_SITE_KEY } from '../../config/captcha.config';
import { ThemeService } from '../../services/theme.service';

// O que o script da Cloudflare coloca em window.turnstile (só o que usamos)
interface Turnstile {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// o script é baixado uma vez só, mesmo que o widget apareça várias vezes
let scriptLoading: Promise<void> | null = null;

function loadScript(document: Document): Promise<void> {
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoading = null; // deixa tentar de novo depois
      reject(new Error('captcha indisponível'));
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

// Captcha do Cloudflare Turnstile. Na maioria das vezes passa sozinho, sem a
// pessoa clicar em nada; quando desconfia, mostra uma caixinha pra marcar.
// O token que ele gera vai pra API junto com o login/cadastro (ver
// CaptchaVerifier.cs). [(token)] fica '' até o teste passar.
@Component({
  selector: 'app-captcha',
  template: `<div #box class="box"></div>`,
  styles: `
    :host {
      display: block;
    }
    .box:empty {
      display: none;
    }
  `,
})
export class Captcha {
  readonly token = model('');

  private siteKey = inject(CAPTCHA_SITE_KEY);
  private document = inject(DOCUMENT);
  private theme = inject(ThemeService);
  private box = viewChild.required<ElementRef<HTMLElement>>('box');

  private widgetId: string | null = null;

  constructor() {
    // sem chave (testes) não tem captcha
    if (!this.siteKey) return;

    // o widget sai da página junto com o componente
    inject(DestroyRef).onDestroy(() => {
      const turnstile = this.document.defaultView?.turnstile;
      if (turnstile && this.widgetId !== null) turnstile.remove(this.widgetId);
    });

    // só depois que o HTML existe na tela dá pra colocar o widget dentro
    afterNextRender(async () => {
      try {
        await loadScript(this.document);
      } catch {
        return; // sem internet: a API vai recusar e o formulário mostra o erro
      }

      const turnstile = this.document.defaultView?.turnstile;
      if (!turnstile) return;

      this.widgetId = turnstile.render(this.box().nativeElement, {
        sitekey: this.siteKey,
        theme: this.theme.theme(),
        language: 'pt-br',
        callback: (token: string) => this.token.set(token),
        'expired-callback': () => this.token.set(''),
        'error-callback': () => this.token.set(''),
      });
    });
  }

  // cada token só vale uma vez: depois de uma tentativa, pede um novo
  reset() {
    this.token.set('');
    const turnstile = this.document.defaultView?.turnstile;
    if (turnstile && this.widgetId !== null) turnstile.reset(this.widgetId);
  }
}
