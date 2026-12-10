import { Component, input } from '@angular/core';

// Sol e lua desenhados no mesmo estilo do logo: quadrados de cantos arredondados,
// como o selo do "K" e os cards do quadro. O tamanho segue o font-size do pai (1em).
@Component({
  selector: 'app-theme-icon',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @if (icon() === 'sun') {
        <g class="sun">
          <rect x="8" y="8" width="8" height="8" rx="2.5" />
          <!-- os raios são tracinhos curtos, como mini cards em volta do selo -->
          <path
            class="rays"
            d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.1 5.1l1.4 1.4M17.5 17.5l1.4 1.4M5.1 18.9l1.4-1.4M17.5 6.5l1.4-1.4"
          />
        </g>
      } @else {
        <g class="moon">
          <!-- o selo do logo com uma "mordida" redonda no canto: vira uma lua crescente -->
          <path d="M10.6 4H9a5 5 0 0 0-5 5v6a5 5 0 0 0 5 5h6a5 5 0 0 0 5-5v-1.6A8.5 8.5 0 0 1 10.6 4Z" />
          <path class="star" d="M19 2.8q0 2.2 2.2 2.2q-2.2 0-2.2 2.2q0-2.2-2.2-2.2q2.2 0 2.2-2.2Z" />
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      flex-shrink: 0;
      width: 1em;
      height: 1em;
      line-height: 0;
    }

    svg {
      width: 100%;
      height: 100%;
      overflow: visible;

      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .star {
      fill: currentColor;
      stroke-width: 1;
    }

    // ao trocar de tema o ícone novo entra girando de leve
    .sun,
    .moon,
    .rays {
      transform-box: view-box;
      transform-origin: center;
    }

    .sun {
      animation: sun-in 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .moon {
      animation: moon-in 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    // no hover do botão os raios dão um giro e a lua balança
    .rays,
    .moon {
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    :host-context(button:hover) .rays {
      transform: rotate(45deg);
    }

    :host-context(button:hover) .moon {
      transform: rotate(-12deg);
    }

    @keyframes sun-in {
      from {
        opacity: 0;
        transform: rotate(-90deg) scale(0.5);
      }
    }

    @keyframes moon-in {
      from {
        opacity: 0;
        transform: rotate(40deg) scale(0.5);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .sun,
      .moon,
      .rays {
        animation: none;
        transition: none;
      }
    }
  `,
})
export class ThemeIcon {
  // "sun" ou "moon": quem usa decide qual mostrar
  readonly icon = input.required<'sun' | 'moon'>();
}
