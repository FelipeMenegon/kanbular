import { BoardPager } from './board-pager';

// quadro de três colunas de 400px, numa tela de 400px
function fakeBoard() {
  const board = document.createElement('div');
  for (let i = 0; i < 3; i++) {
    const column = document.createElement('div');
    Object.defineProperty(column, 'offsetLeft', { value: 12 + i * 400 });
    board.append(column);
  }
  let left = 0;
  Object.defineProperty(board, 'scrollLeft', { get: () => left, set: (value) => (left = value) });
  return board;
}

describe('BoardPager', () => {
  let board: HTMLElement;
  let pager: BoardPager;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(400);
    board = fakeBoard();
    pager = new BoardPager();
  });

  afterEach(() => {
    pager.stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('knows which column is on the screen', () => {
    board.scrollLeft = 390;
    expect(BoardPager.pageOf(board)).toBe(1);
  });

  it('turns the page when the finger stays at the edge, and stops at the last one', () => {
    pager.start(board, 200);
    pager.move(200);
    pager.move(390);
    vi.advanceTimersByTime(700);
    expect(board.scrollLeft).toBe(400);
    vi.advanceTimersByTime(5000);
    expect(board.scrollLeft).toBe(800);
  });

  it('does not turn when the finger only passes by the edge', () => {
    pager.start(board, 200);
    pager.move(390);
    vi.advanceTimersByTime(100);
    pager.move(200);
    vi.advanceTimersByTime(2000);
    expect(board.scrollLeft).toBe(0);
  });

  it('does not turn when the card was picked up already near the edge', () => {
    pager.start(board, 380);
    pager.move(385);
    vi.advanceTimersByTime(2000);
    expect(board.scrollLeft).toBe(0);
  });

  it('gives the scroll of the board back when the drag ends', () => {
    pager.start(board, 200);
    expect(Object.hasOwn(board, 'scrollBy')).toBe(true);
    pager.stop();
    expect(Object.hasOwn(board, 'scrollBy')).toBe(false);
  });
});
