// Física da task arrastada: ela balança como um card de papel seguro pelo
// ponto onde o mouse pegou. Mexeu o mouse pra direita, a parte de baixo
// "fica pra trás" e o card inclina; parou, ele volta balançando até assentar.
//
// Como funciona (uma "mola"):
// - a cada quadro da tela (requestAnimationFrame, ~60x por segundo) mede a
//   velocidade do mouse na horizontal;
// - a velocidade vira um ângulo "alvo" (mais rápido = mais inclinado);
// - o ângulo de verdade é puxado até o alvo por uma mola com atrito. A mola
//   dá o balanço; o atrito faz o balanço morrer suave em vez de ficar pra sempre.
//
// O ângulo vai pra variável CSS --swing na cópia arrastada (.cdk-drag-preview);
// task.scss soma ela na inclinação do card. Tudo roda fora do Angular: mexer
// no estilo direto 60x por segundo não precisa redesenhar componente nenhum.

// quanto o card inclina por velocidade: 1000px/s de mouse = 9 graus
const DEGREES_PER_SPEED = 0.009;
const MAX_ANGLE = 12; // graus, pra um puxão muito rápido não virar o card

// a mola: mais "rigidez" = volta mais rápido; mais "atrito" = balança menos.
// Com esses valores ele passa um pouquinho do ponto e assenta (bem natural).
const STIFFNESS = 260;
const DAMPING = 17;

// a velocidade do mouse é suavizada (média dos últimos ~50ms) pra pequenas
// tremidas da mão não virarem tremidas do card
const SPEED_SMOOTHING_MS = 50;

export class DragSwing {
  private preview: HTMLElement | null = null;
  private frame = 0;

  private pointerX = 0;
  private lastX = 0;
  private lastTime = 0;

  private speed = 0; // px por segundo, suavizada
  private angle = 0; // graus
  private angleSpeed = 0; // graus por segundo

  // começa quando a task é pega (cdkDragStarted). O CDK já criou a cópia.
  start(event: MouseEvent | TouchEvent) {
    this.stop();

    // quem pediu "menos movimento" no sistema não ganha balanço (task.scss
    // também tira a inclinação nesse caso)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    this.preview = document.querySelector<HTMLElement>('.cdk-drag-preview');
    if (!this.preview) return;

    const { x, y } = pointerOf(event);
    const rect = this.preview.getBoundingClientRect();

    // o card gira em volta do ponto onde o mouse segurou
    this.preview.style.setProperty('--grab-x', `${x - rect.left}px`);
    this.preview.style.setProperty('--grab-y', `${y - rect.top}px`);

    this.pointerX = this.lastX = x;
    this.lastTime = performance.now();
    this.speed = this.angle = this.angleSpeed = 0;

    document.addEventListener('mousemove', this.onMove, { passive: true });
    document.addEventListener('touchmove', this.onMove, { passive: true });
    this.frame = requestAnimationFrame(this.tick);
  }

  // ao soltar (cdkDragReleased): para a física. O pouso na vaga é animado
  // pelo CSS (task.scss), que desinclina o card a partir de onde ele estava.
  stop() {
    cancelAnimationFrame(this.frame);
    document.removeEventListener('mousemove', this.onMove);
    document.removeEventListener('touchmove', this.onMove);
    this.preview = null;
  }

  private onMove = (event: MouseEvent | TouchEvent) => {
    this.pointerX = pointerOf(event).x;
  };

  private tick = (now: number) => {
    // segundos desde o último quadro. Limitado pra uma aba que ficou parada
    // (ou um quadro muito atrasado) não dar um "chute" na mola.
    const dt = Math.min((now - this.lastTime) / 1000, 1 / 30);
    this.lastTime = now;

    if (dt > 0) {
      const rawSpeed = (this.pointerX - this.lastX) / dt;
      this.lastX = this.pointerX;

      const blend = 1 - Math.exp((-dt * 1000) / SPEED_SMOOTHING_MS);
      this.speed += (rawSpeed - this.speed) * blend;

      const target = clamp(this.speed * DEGREES_PER_SPEED, -MAX_ANGLE, MAX_ANGLE);

      // mola: aceleração = rigidez * (distância até o alvo) - atrito * velocidade
      const acceleration = STIFFNESS * (target - this.angle) - DAMPING * this.angleSpeed;
      this.angleSpeed += acceleration * dt;
      this.angle += this.angleSpeed * dt;

      this.preview?.style.setProperty('--swing', `${this.angle.toFixed(2)}deg`);
    }

    this.frame = requestAnimationFrame(this.tick);
  };
}

function pointerOf(event: MouseEvent | TouchEvent) {
  const point = 'touches' in event ? (event.touches[0] ?? event.changedTouches[0]) : event;
  return { x: point.clientX, y: point.clientY };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
