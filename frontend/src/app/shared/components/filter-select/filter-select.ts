import {
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

export interface FilterOption<T> {
  value: T;
  label: string;
  color?: string; // cor do projeto: vira um quadradinho antes do nome
  icon?: string;
  disabled?: boolean; // aparece na lista, mas não dá pra escolher
}

let nextId = 0;

const GAP = 6; // espaço entre o botão e a lista
const EDGE = 8; // respiro até a borda da tela
const MAX_HEIGHT = 320;

// Filtro ou, com "field", campo de formulário (do tamanho de um .ui-input), com a
// lista no visual do app (a do <select> é do navegador
// e não aceita estilo). O foco fica sempre no botão; as setas só mudam qual
// opção está marcada, que é o que o leitor de tela lê (aria-activedescendant).
@Component({
  selector: 'app-filter-select',
  templateUrl: './filter-select.html',
  styleUrl: './filter-select.scss',
  host: {
    '[class.field]': 'field()',
    '[class.inline]': 'inline()',
    '[class.pill]': 'pill()',
    '(window:resize)': 'close()',
  },
})
export class FilterSelect<T> {
  readonly label = input.required<string>(); // só pra leitor de tela
  readonly icon = input('');
  readonly options = input.required<FilterOption<T>[]>();
  readonly value = model.required<T>();

  readonly field = input(false, { transform: booleanAttribute });
  // parece texto e só vira botão com o mouse em cima (propriedades da tarefa)
  readonly inline = input(false, { transform: booleanAttribute });
  readonly pill = input(false, { transform: booleanAttribute }); // com "inline": em destaque
  readonly disabled = input(false);
  // o que aparece enquanto nada foi escolhido. Sem ele, vale a primeira opção
  readonly placeholder = input('');
  readonly invalid = input(false);
  readonly describedBy = input<string>();

  readonly id = `filter-select-${nextId++}`;
  readonly open = signal(false);
  readonly active = signal(0); // opção marcada pelas setas ou pelo mouse

  // -1 = nada escolhido ainda (só com placeholder)
  readonly selectedIndex = computed(() =>
    Math.max(
      this.placeholder() ? -1 : 0,
      this.options().findIndex((o) => o.value === this.value()),
    ),
  );
  readonly selected = computed<FilterOption<T> | undefined>(
    () => this.options()[this.selectedIndex()],
  );

  // com quadradinhos na lista, a opção sem cor ("Todos") ganha o ícone pra alinhar
  readonly hasColors = computed(() => this.options().some((o) => o.color));

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  constructor() {
    // popover: a lista fica por cima de tudo, sem ser cortada pelo painel
    afterRenderEffect(() => {
      const list = this.list()?.nativeElement;
      if (!list) return;

      const button = this.trigger().nativeElement.getBoundingClientRect();
      list.style.minWidth = `${button.width}px`;
      list.style.maxHeight = `${MAX_HEIGHT}px`;
      list.showPopover?.();

      // abre pra cima quando não cabe embaixo e em cima tem mais espaço
      const below = window.innerHeight - button.bottom - GAP - EDGE;
      const above = button.top - GAP - EDGE;
      const up = list.offsetHeight > below && above > below;
      list.style.maxHeight = `${Math.min(MAX_HEIGHT, up ? above : below)}px`;
      list.style.top = `${up ? button.top - GAP - list.offsetHeight : button.bottom + GAP}px`;

      const left = Math.min(button.left, window.innerWidth - list.offsetWidth - EDGE);
      list.style.left = `${Math.max(EDGE, left)}px`;
    });

    // a lista é fixa na tela: se o que está em volta rolar, ela ficaria pra trás
    effect((onCleanup) => {
      if (!this.open()) return;
      const onScroll = (event: Event) => {
        if (event.target !== this.list()?.nativeElement) this.close();
      };
      document.addEventListener('scroll', onScroll, { capture: true, passive: true });
      onCleanup(() => document.removeEventListener('scroll', onScroll, { capture: true }));
    });

    // lista comprida: a opção marcada pelas setas rola pra dentro da tela
    afterRenderEffect(() => {
      const option = this.list()?.nativeElement.children[this.active()];
      option?.scrollIntoView?.({ block: 'nearest' });
    });
  }

  toggle() {
    if (this.open()) this.close();
    else this.show();
  }

  close() {
    this.open.set(false);
  }

  choose(index: number) {
    const option = this.options().at(index);
    if (option?.disabled) return;
    if (option) this.value.set(option.value);
    this.close();
  }

  onKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;

    if (!this.open()) {
      if (key !== 'ArrowDown' && key !== 'ArrowUp') return; // Enter e espaço já clicam no botão
      this.show();
    } else if (key === 'ArrowDown') this.move(this.active() + 1);
    else if (key === 'ArrowUp') this.move(this.active() - 1);
    else if (key === 'Home') this.move(0);
    else if (key === 'End') this.move(this.options().length - 1);
    else if (key === 'Enter' || key === ' ') this.choose(this.active());
    else if (key === 'Escape') {
      event.stopPropagation(); // fecha só a lista, não o painel em volta
      this.close();
    } else if (key.length === 1) this.jumpTo(key);
    else return;

    event.preventDefault();
  }

  private show() {
    this.active.set(Math.max(0, this.selectedIndex()));
    this.open.set(true);
    // o Safari não foca o botão no clique, e é o blur que fecha a lista
    this.trigger().nativeElement.focus({ preventScroll: true });
  }

  private move(index: number) {
    this.active.set(Math.min(Math.max(index, 0), this.options().length - 1));
  }

  // digitar uma letra pula pra próxima opção que começa com ela
  private jumpTo(letter: string) {
    const options = this.options();
    for (let step = 1; step <= options.length; step++) {
      const index = (this.active() + step) % options.length;
      if (options[index].label.toLowerCase().startsWith(letter.toLowerCase())) {
        this.active.set(index);
        return;
      }
    }
  }
}
