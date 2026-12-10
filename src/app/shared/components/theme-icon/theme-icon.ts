import { Component, booleanAttribute, input } from '@angular/core';

// O selo do logo (o quadrado arredondado do "K") com o sol ou a lua no lugar da letra.
// Fica cinza como os outros ícones e ganha um toque da cor de destaque no hover.
// O tamanho segue o font-size do pai (1em).
@Component({
  selector: 'app-theme-icon',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect class="tile" x="2.5" y="2.5" width="19" height="19" rx="6" />

      @if (icon() === 'sun') {
        <!-- sol nascendo atrás de uma linha de horizonte -->
        <g class="sunrise">
          <path class="disc" d="M8.6 16.5a3.4 3.4 0 0 1 6.8 0Z" />
          <path class="rays" d="M12 7.6v1.5M7.4 9.6l1 1M16.6 9.6l-1 1" />
        </g>
        <path d="M6.5 16.5h11" />
      } @else {
        <path class="crescent" d="M15.8 14.6a5 5 0 1 1-5.4-7.4a3.9 3.9 0 0 0 5.4 7.4Z" />
        <path class="star" d="M15.6 6.4q0 1.6 1.6 1.6q-1.6 0-1.6 1.6q0-1.6-1.6-1.6q1.6 0 1.6-1.6Z" />
      }
    </svg>
  `,
  host: {
    '[class.filled]': 'filled()',
  },
  styles: `
    :host {
      display: inline-block;
      flex-shrink: 0;
      width: 1em;
      height: 1em;
      line-height: 0;

      // neutro, igual aos outros ícones do header (sino, busca)
      --tile: var(--chip);
      --glyph: var(--text-muted);
    }

    // no hover ganha só um toque da cor de destaque
    :host-context(button:hover) {
      --tile: var(--accent-tint);
      --glyph: var(--accent-text);
    }

    // selo cheio na cor de destaque (o marcador em Configurações > Aparência)
    :host(.filled) {
      --tile: var(--accent);
      --glyph: var(--text-on-accent);
    }

    svg {
      width: 100%;
      height: 100%;
      overflow: visible;

      color: var(--glyph);
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: color 0.2s;
    }

    .tile {
      fill: var(--tile);
      stroke: none;
      transition: fill 0.2s;
    }

    .disc,
    .crescent,
    .star {
      fill: currentColor;
    }

    .star {
      stroke-width: 0.8;
    }

    .sunrise,
    .rays,
    .crescent,
    .star {
      transform-box: fill-box;
      transform-origin: center;
    }

    .rays {
      transform-origin: center bottom;
    }

    // ao trocar de tema: o sol sobe do horizonte; a lua desce balançando e a estrela pisca
    .sunrise {
      animation: rise 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .crescent {
      animation: swing-in 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .star {
      animation: twinkle 0.5s 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
    }

    // hover: os raios crescem e a lua inclina
    .rays,
    .crescent {
      transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    :host-context(button:hover) .rays {
      transform: scale(1.25);
    }

    :host-context(button:hover) .crescent {
      transform: rotate(-14deg);
    }

    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(5px);
      }
    }

    @keyframes swing-in {
      from {
        opacity: 0;
        transform: translateY(-4px) rotate(35deg);
      }
    }

    @keyframes twinkle {
      from {
        opacity: 0;
        transform: scale(0) rotate(-90deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .sunrise,
      .rays,
      .crescent,
      .star {
        animation: none;
        transition: none;
      }
    }
  `,
})
export class ThemeIcon {
  // "sun" ou "moon": quem usa decide qual mostrar
  readonly icon = input.required<'sun' | 'moon'>();

  // selo sempre cheio na cor de destaque (sem precisar de hover)
  readonly filled = input(false, { transform: booleanAttribute });
}
