import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sheet } from './sheet';

describe('Sheet', () => {
  let fixture: ComponentFixture<Sheet>;
  let dialog: HTMLDialogElement;
  let top: HTMLElement;
  let closed: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('heading', 'Mover para');
    closed = vi.fn<() => void>();
    fixture.componentInstance.closed.subscribe(closed);
    await fixture.whenStable();
    dialog = fixture.nativeElement.querySelector('dialog');
    top = fixture.nativeElement.querySelector('.top');
    top.setPointerCapture = () => {};
  });

  // timeStamp do evento não dá pra escolher ao criar
  function pointer(type: string, clientY: number, time: number) {
    const event = new MouseEvent(type, { clientY, bubbles: true });
    Object.defineProperty(event, 'timeStamp', { value: time });
    top.dispatchEvent(event);
  }

  it('closes when tapping outside, but not inside', () => {
    top.click();
    expect(closed).not.toHaveBeenCalled();
    dialog.click();
    expect(closed).toHaveBeenCalledOnce();
  });

  it('closes when pulled down', () => {
    pointer('pointerdown', 100, 0);
    pointer('pointermove', 220, 900);
    pointer('pointerup', 220, 900);
    expect(closed).toHaveBeenCalledOnce();
  });

  it('goes back to its place after a short and slow pull', () => {
    pointer('pointerdown', 100, 0);
    pointer('pointermove', 140, 900);
    expect(dialog.style.getPropertyValue('--pulled')).toBe('40px');
    pointer('pointerup', 140, 900);
    expect(closed).not.toHaveBeenCalled();
    expect(dialog.style.getPropertyValue('--pulled')).toBe('0px');
  });
});
