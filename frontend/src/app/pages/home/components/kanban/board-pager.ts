// No celular o quadro mostra uma coluna por vez, como páginas lado a lado. Isto
// cuida de qual está na tela e, durante o arraste, de virar a página quando a
// task encosta na borda.
//
// A biblioteca de arrastar (CDK) também rola o quadro sozinha perto da borda, mas
// um pouquinho por vez: atravessar uma coluna levava uns 3 segundos. Aqui a página
// vira inteira, e enquanto isso o empurrão do CDK (scrollBy) fica desligado.

const EDGE = 40; // px da borda da tela em que a página vira
const PULL = 24; // px puxados em direção à borda, pra quem pegou o card já perto dela
const FIRST_TURN_MS = 280; // espera antes de virar: dá tempo de só passar pela borda
const NEXT_TURN_MS = 750; // parado na borda, continua virando neste ritmo
const TURN_MS = 300; // duração da virada

export class BoardPager {
  private board: HTMLElement | null = null;
  private frame = 0;
  private timer?: ReturnType<typeof setTimeout>;

  private page = 0;
  private from = 0;
  private turnedAt = 0;

  private startX = 0;
  private side = 0; // -1 = borda esquerda, 1 = direita
  private leftEdge = false; // o dedo já esteve longe das bordas

  // onde começa cada coluna, na rolagem do quadro
  static offsets(board: HTMLElement): number[] {
    const columns = Array.from(board.children) as HTMLElement[];
    return columns.map((column) => column.offsetLeft - columns[0].offsetLeft);
  }

  // a coluna que está na tela
  static pageOf(board: HTMLElement): number {
    const distances = BoardPager.offsets(board).map((left) => Math.abs(left - board.scrollLeft));
    return Math.max(0, distances.indexOf(Math.min(...distances)));
  }

  start(board: HTMLElement, x: number) {
    this.stop();
    this.board = board;
    board.scrollBy = () => {};
    this.page = BoardPager.pageOf(board);
    this.from = board.scrollLeft;
    this.turnedAt = performance.now();
    this.startX = x;
    this.side = 0;
    this.leftEdge = false;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    if (this.board) delete (this.board as Partial<HTMLElement>).scrollBy; // volta o do navegador
    this.board = null;
  }

  // o dedo andou, arrastando uma task
  move(x: number) {
    const width = document.documentElement.clientWidth;
    let side = x < EDGE ? -1 : x > width - EDGE ? 1 : 0;
    if (!side) this.leftEdge = true;
    // pegou o card perto da borda pra mudar só a ordem: não vira a página
    if (!this.leftEdge && side * (x - this.startX) < PULL) side = 0;
    if (side === this.side) return;

    this.side = side;
    clearTimeout(this.timer);
    if (side) this.timer = setTimeout(this.turn, FIRST_TURN_MS);
  }

  goTo(page: number) {
    const board = this.board;
    if (!board || page < 0 || page >= board.children.length || page === this.page) return;
    this.page = page;
    this.from = board.scrollLeft;
    this.turnedAt = performance.now();
  }

  private turn = () => {
    this.goTo(this.page + this.side);
    this.timer = setTimeout(this.turn, NEXT_TURN_MS);
  };

  private tick = (now: number) => {
    const board = this.board;
    if (!board) return;
    const target = BoardPager.offsets(board)[this.page] ?? 0;
    const progress = reducedMotion() ? 1 : Math.min(Math.max(0, now - this.turnedAt) / TURN_MS, 1);
    const eased = 1 - (1 - progress) ** 3; // começa rápido e assenta devagar
    board.scrollLeft = this.from + (target - this.from) * eased;
    this.frame = requestAnimationFrame(this.tick);
  };
}

export function reducedMotion() {
  return (
    !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    'reduceMotion' in document.documentElement.dataset
  );
}
