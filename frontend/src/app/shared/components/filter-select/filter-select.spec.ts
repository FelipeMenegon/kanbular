import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FilterOption, FilterSelect } from './filter-select';

const OPTIONS: FilterOption<number | null>[] = [
  { value: null, label: 'Todos' },
  { value: 1, label: 'Kanbular', color: 'purple' },
  { value: 2, label: 'Site', color: 'teal' },
];

describe('FilterSelect', () => {
  let fixture: ComponentFixture<FilterSelect<number | null>>;
  let element: HTMLElement;
  let trigger: HTMLButtonElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent<FilterSelect<number | null>>(FilterSelect);
    fixture.componentRef.setInput('label', 'Projeto');
    fixture.componentRef.setInput('icon', 'view_kanban');
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('value', null);
    element = fixture.nativeElement;
    document.body.append(element);
    await fixture.whenStable();
    trigger = element.querySelector('button')!;
  });

  afterEach(() => element.remove());

  async function press(key: string) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    trigger.dispatchEvent(event);
    await fixture.whenStable();
  }

  const list = () => element.querySelector('[role="listbox"]');
  const activeText = () =>
    document.getElementById(trigger.getAttribute('aria-activedescendant')!)?.textContent?.trim();

  it('chooses an option with the mouse and closes', async () => {
    trigger.click();
    await fixture.whenStable();
    element.querySelectorAll<HTMLElement>('[role="option"]')[2].click();
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toBe(2);
    expect(trigger.textContent).toContain('Site');
    expect(list()).toBeNull();
  });

  it('shows a disabled option but does not choose it', async () => {
    fixture.componentRef.setInput(
      'options',
      OPTIONS.map((option) => ({ ...option, disabled: option.value === 2 })),
    );
    trigger.click();
    await fixture.whenStable();
    const option = element.querySelectorAll<HTMLElement>('[role="option"]')[2];
    expect(option.getAttribute('aria-disabled')).toBe('true');
    option.click();
    await press('End');
    await press('Enter');

    expect(fixture.componentInstance.value()).toBeNull();
    expect(list()).not.toBeNull();
  });

  it('works with the keyboard', async () => {
    await press('ArrowDown');
    expect(activeText()).toContain('Todos');
    await press('End');
    expect(activeText()).toContain('Site');
    await press('k');
    expect(activeText()).toContain('Kanbular');
    await press('Enter');

    expect(fixture.componentInstance.value()).toBe(1);
    expect(list()).toBeNull();
  });

  it('closes on Escape without changing the value or closing what is around it', async () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    await press('ArrowDown');
    outside.mockClear();
    await press('ArrowDown');
    expect(outside).toHaveBeenCalledTimes(1);
    await press('Escape');
    document.removeEventListener('keydown', outside);

    expect(outside).toHaveBeenCalledTimes(1);
    expect(list()).toBeNull();
    expect(fixture.componentInstance.value()).toBeNull();
  });

  it('shows the placeholder until something is chosen', async () => {
    fixture.componentRef.setInput('options', OPTIONS.slice(1));
    fixture.componentRef.setInput('placeholder', 'Escolha um projeto');
    await fixture.whenStable();
    expect(trigger.textContent).toContain('Escolha um projeto');

    await press('ArrowDown');
    expect(element.querySelector('[aria-selected="true"]')).toBeNull();
    await press('Enter');

    expect(fixture.componentInstance.value()).toBe(1);
    expect(trigger.textContent).not.toContain('Escolha um projeto');
  });

  it('closes when the page around it scrolls', async () => {
    trigger.click();
    await fixture.whenStable();
    list()!.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(list()).not.toBeNull();

    document.body.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(list()).toBeNull();
  });

  it('closes when the focus leaves', async () => {
    trigger.click();
    await fixture.whenStable();
    expect(list()).not.toBeNull();

    trigger.blur();
    await fixture.whenStable();
    expect(list()).toBeNull();
  });
});
