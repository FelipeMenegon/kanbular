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
import { language } from '../../i18n/translate';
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
      /* o Turnstile não tem tamanho menor (o 'compact' é mais alto), então o
         widget inteiro é encolhido um pouco; 1 = tamanho original */
      --scale: 0.93;
      /* largura final do widget, em relação aos campos (1 = mesma largura) */
      --width: 0.97;
    }
    .box {
      /* a caixa começa mais larga pra, depois do scale, terminar com --width
         dos campos; o widget 'flexible' se ajusta a ela sem esticar o texto */
      width: calc(100% * var(--width) / var(--scale));
      /* centraliza a caixa (a margem fica negativa quando ela passa de 100%) */
      margin-left: calc((100% - 100% * var(--width) / var(--scale)) / 2);
      /* encolhe largura e altura a partir do meio da borda de cima: fica
         centralizado, com a mesma sobra dos dois lados */
      transform: scale(var(--scale));
      transform-origin: top center;
      /* o scale não muda o espaço reservado na página: devolve a sobra da
         altura (o widget tem 65px) pra não ficar um buraco embaixo */
      margin-bottom: calc(65px * (var(--scale) - 1));
    }
    .box:empty {
      display: none;
    }
    /* celular bem estreito: encolhe mais, porque o widget não fica menor que 300px */
    @media (max-width: 359px) {
      :host {
        --scale: 0.8;
        --width: 1;
      }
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
        language: language.toLowerCase(),
        // 'flexible' ocupa a largura toda (mínimo 300px), alinhado com os campos;
        // o padrão ('normal') tem largura fixa de 300px
        size: 'flexible',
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
