// Física da task arrastada: ela balança como um card de papel pendurado pela
// parte de cima. Mexeu o mouse pra direita, a parte de baixo "fica pra trás"
// e o card inclina, com um pequeno atraso; parou, ele volta balançando devagar.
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

// quanto o card inclina: cresce MAIS que a velocidade (curva, não reta).
// Devagar quase não inclina; rápido inclina bem mais. Alguns pontos da curva:
//   500px/s ≈ 1,5°   1000px/s ≈ 3,7°   1800px/s ou mais = 8° (o máximo)
const MAX_ANGLE = 8; // graus, pra um puxão muito rápido não virar o card
const FULL_SPEED = 1800; // px/s em que chega no máximo
const CURVE = 1.3; // 1 = reta; maior = devagar inclina ainda menos

// a mola: mais "rigidez" = reage e volta mais rápido; mais "atrito" = balança
// menos. O atrito muda o tempo todo:
// - com o mouse em movimento: alto (DAMPING_MOVING), pra o card seguir a
//   inclinação sem passar do máximo;
// - quando o mouse para: depende de como foi o movimento. Depois de um rápido
//   fica baixo (DAMPING_FAST): o card passa do ponto e balança. Depois de um
//   lento fica alto (DAMPING_SLOW): o card só assenta, quase sem balançar.
const STIFFNESS = 240;
const DAMPING_MOVING = 44;
const DAMPING_SLOW = 20;
const DAMPING_FAST = 4;

// o card "lembra" do movimento rápido por um tempinho (~0,5s), pra a
// balançadinha acontecer depois que o mouse para
const MEMORY_MS = 500;

// a velocidade do mouse é suavizada (média dos últimos ~30ms): tremidas da mão
// não viram tremidas do card, e o card sente o movimento "chegando" aos poucos
const SPEED_SMOOTHING_MS = 30;

// onde fica o eixo do giro. Mesmo pegando o card perto da ponta, o eixo fica
// perto do centro (só 20% do caminho até o mouse), senão o lado oposto do card
// varre um arco enorme. Na altura, fica na parte de cima do card (entre 0 e 30%
// da altura): pendurado de cima, o corpo do card fica pra trás como um pêndulo.
const PIVOT_FOLLOW_X = 0.2;
const PIVOT_MAX_Y = 0.3;

export class DragSwing {
  private preview: HTMLElement | null = null;
  private frame = 0;

  private pointerX = 0;
  private lastX = 0;
  private lastTime = 0;

  private speed = 0; // px por segundo, suavizada
  private peakSpeed = 0; // maior velocidade recente, que vai sendo esquecida
  private angle = 0; // graus
  private angleSpeed = 0; // graus por segundo

  // começa quando a task é pega (cdkDragStarted). O CDK já criou a cópia.
  start(event: MouseEvent | TouchEvent) {
    this.stop();

    // quem pediu "menos movimento" (no sistema ou em Configurações > Aparência,
    // que marca data-reduce-motion no <html>) não ganha balanço
    if (
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      'reduceMotion' in document.documentElement.dataset
    ) {
      return;
    }

    this.preview = document.querySelector<HTMLElement>('.cdk-drag-preview');
    if (!this.preview) return;

    const { x, y } = pointerOf(event);
    const rect = this.preview.getBoundingClientRect();

    // eixo do giro: perto do centro na horizontal, na parte de cima na vertical
    const centerX = rect.width / 2;
    const pivotX = centerX + (x - rect.left - centerX) * PIVOT_FOLLOW_X;
    const pivotY = clamp(y - rect.top, 0, rect.height * PIVOT_MAX_Y);
    this.preview.style.setProperty('--grab-x', `${pivotX}px`);
    this.preview.style.setProperty('--grab-y', `${pivotY}px`);

    this.pointerX = this.lastX = x;
    this.lastTime = performance.now();
    this.speed = this.peakSpeed = this.angle = this.angleSpeed = 0;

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

      // 0 = parado, 1 = rápido (FULL_SPEED ou mais)
      const strength = Math.min(Math.abs(this.speed) / FULL_SPEED, 1);
      const target = Math.sign(this.speed) * MAX_ANGLE * strength ** CURVE;

      // atrito (ver DAMPING_*): quanto o mouse se move agora (strength) e quão
      // forte foi o movimento recente (intensity)
      const memory = Math.exp((-dt * 1000) / MEMORY_MS);
      this.peakSpeed = Math.max(Math.abs(this.speed), this.peakSpeed * memory);
      const intensity = Math.min(this.peakSpeed / FULL_SPEED, 1);
      const settling = DAMPING_SLOW + (DAMPING_FAST - DAMPING_SLOW) * intensity;
      const damping = settling + (DAMPING_MOVING - settling) * strength;

      // mola: aceleração = rigidez * (distância até o alvo) - atrito * velocidade
      const acceleration = STIFFNESS * (target - this.angle) - damping * this.angleSpeed;
      this.angleSpeed += acceleration * dt;
      this.angle += this.angleSpeed * dt;

      this.preview?.style.setProperty('--swing', `${this.angle.toFixed(2)}deg`);
    }

    this.frame = requestAnimationFrame(this.tick);
  };
}

export function pointerOf(event: MouseEvent | TouchEvent) {
  const point = 'touches' in event ? (event.touches[0] ?? event.changedTouches[0]) : event;
  return { x: point.clientX, y: point.clientY };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
