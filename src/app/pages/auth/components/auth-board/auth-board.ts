import { Component, afterNextRender, computed, input, signal } from '@angular/core';
import { Task } from '../../../../shared/models/task';
import { AUTH_STEPS, AuthProgress, AuthStep } from '../../../../shared/services/auth.service';

// Quanto do formulário já foi preenchido: move o card "Preencher seus dados".
export type FormFill = 'empty' | 'partial' | 'ready';

// as mesmas colunas do quadro de tarefas, mais "falhou" (fica em Em Andamento)
type Lane = Task['status'] | 'failed';

interface StepCard {
  id: 'credentials' | AuthStep;
  title: string;
  tag: string;
  icon: string;
}

const CARDS: StepCard[] = [
  { id: 'credentials', title: 'Preencher seus dados', tag: 'ACESSO-1', icon: 'edit_note' },
  { id: 'verify', title: 'Conectar ao servidor', tag: 'ACESSO-2', icon: 'dns' },
  { id: 'exchange', title: 'Proteger a conexão', tag: 'ACESSO-3', icon: 'shield' },
  { id: 'seal', title: 'Enviar seus dados', tag: 'ACESSO-4', icon: 'send' },
  { id: 'session', title: 'Abrir seus quadros', tag: 'ACESSO-5', icon: 'view_kanban' },
];

const COLUMNS: { lane: Task['status']; label: string }[] = [
  { lane: 'backlog', label: 'Backlog' },
  { lane: 'todo', label: 'A Fazer' },
  { lane: 'in-progress', label: 'Em Andamento' },
  { lane: 'done', label: 'Concluído' },
];

const COLUMN_OF: Record<Lane, number> = {
  backlog: 0,
  todo: 1,
  'in-progress': 2,
  failed: 2,
  done: 3,
};

// Confete que estoura da coluna Concluído quando o login termina. Valores fixos
// (não aleatórios) pra animação ser sempre a mesma e os testes, estáveis.
const CONFETTI_COLORS = [
  'var(--todo)',
  'var(--doing)',
  'var(--done)',
  'var(--accent)',
  'var(--high)',
];
const CONFETTI = Array.from({ length: 22 }, (_, i) => {
  const angle = ((-90 + (i / 21 - 0.5) * 150) * Math.PI) / 180; // leque pra cima
  const distance = 55 + ((i * 37) % 45);
  return {
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    spin: 180 + ((i * 97) % 540),
    delay: (i * 23) % 140,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
  };
});

// O login como um quadro kanban: cada etapa é um card que anda do Backlog até
// Concluído conforme acontece de verdade (AuthService.progress).
@Component({
  selector: 'app-auth-board',
  templateUrl: './auth-board.html',
  styleUrl: './auth-board.scss',
})
export class AuthBoard {
  readonly fill = input<FormFill>('empty');
  readonly progress = input<AuthProgress>('idle');
  readonly failed = input<AuthStep | null>(null);

  protected readonly columns = COLUMNS;
  protected readonly confetti = CONFETTI;

  // na primeira pintura os cards são "distribuídos" na mesa; depois disso,
  // cada troca de coluna vira um card levantado e solto no lugar novo
  protected readonly dealt = signal(false);
  protected readonly finished = computed(() => this.progress() === 'done');

  // sem a pessoa ter começado, o card dela pulsa pra chamar atenção
  protected readonly waiting = computed(
    () => this.progress() === 'idle' && this.fill() === 'empty',
  );

  private lastLanes = new Map<StepCard['id'], Lane>();

  protected readonly cards = computed(() => {
    const lanes = CARDS.map((card) => this.laneOf(card));

    // posição de cada card dentro da coluna, na ordem do fluxo. Quando vários
    // mudam de coluna juntos, saem um atrás do outro (stagger), em cascata.
    const filled = COLUMNS.map(() => 0);
    let moving = 0;
    const cards = CARDS.map((card, i) => {
      const lane = lanes[i];
      const before = this.lastLanes.get(card.id);
      const stagger = before && before !== lane ? moving++ : 0;
      const column = COLUMN_OF[lane];
      return { ...card, lane, column, row: filled[column]++, stagger };
    });

    this.lastLanes = new Map(cards.map((card) => [card.id, card.lane]));
    return cards;
  });

  protected readonly counts = computed(() => {
    const counts = COLUMNS.map(() => 0);
    for (const card of this.cards()) counts[card.column]++;
    return counts;
  });

  constructor() {
    afterNextRender(() => this.dealt.set(true));
  }

  private laneOf(card: StepCard): Lane {
    const progress = this.progress();
    const fill = this.fill();

    // o card da pessoa começa em A Fazer: é a única tarefa dela
    if (card.id === 'credentials') {
      if (progress !== 'idle' || fill === 'ready') return 'done';
      return fill === 'partial' ? 'in-progress' : 'todo';
    }

    if (card.id === this.failed()) return 'failed';
    if (progress === 'done') return 'done';
    // as etapas do sistema esperam no Backlog e entram na fila quando o
    // formulário fica pronto pra enviar
    if (progress === 'idle') return fill === 'ready' ? 'todo' : 'backlog';

    const current = AUTH_STEPS.indexOf(progress);
    const index = AUTH_STEPS.indexOf(card.id);
    return index < current ? 'done' : index === current ? 'in-progress' : 'todo';
  }
}
