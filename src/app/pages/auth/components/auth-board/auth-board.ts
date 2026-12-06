import { Component, computed, input } from '@angular/core';
import { AUTH_STEPS, AuthProgress, AuthStep } from '../../../../shared/services/auth.service';

// Quanto do formulário já foi preenchido: move o card "Suas credenciais".
export type FormFill = 'empty' | 'partial' | 'ready';

type Lane = 'todo' | 'doing' | 'done' | 'failed';

interface StepCard {
  id: 'credentials' | AuthStep;
  title: string;
  tag: string;
  icon: string;
}

const CARDS: StepCard[] = [
  { id: 'credentials', title: 'Suas credenciais', tag: 'Você', icon: 'person' },
  { id: 'verify', title: 'Verificar servidor', tag: 'ML-DSA-65', icon: 'verified_user' },
  { id: 'exchange', title: 'Trocar chaves', tag: 'ML-KEM-768', icon: 'key' },
  { id: 'seal', title: 'Cifrar credenciais', tag: 'AES-256-GCM', icon: 'lock' },
  { id: 'session', title: 'Abrir sessão', tag: 'HttpOnly', icon: 'login' },
];

const COLUMNS = [
  { lane: 'todo', label: 'A fazer' },
  { lane: 'doing', label: 'Fazendo' },
  { lane: 'done', label: 'Feito' },
] as const;

// "falhou" fica na coluna Fazendo, marcado de vermelho
const COLUMN_OF: Record<Lane, number> = { todo: 0, doing: 1, failed: 1, done: 2 };

// O login como um quadro kanban: cada etapa é um card que anda de "A fazer"
// até "Feito" conforme acontece de verdade (AuthService.progress).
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

  protected readonly cards = computed(() => {
    const lanes = CARDS.map((card) => this.laneOf(card));

    // posição de cada card dentro da coluna, na ordem do fluxo
    const filled = [0, 0, 0];
    return CARDS.map((card, i) => {
      const column = COLUMN_OF[lanes[i]];
      return { ...card, lane: lanes[i], column, row: filled[column]++ };
    });
  });

  protected readonly counts = computed(() => {
    const counts = [0, 0, 0];
    for (const card of this.cards()) counts[card.column]++;
    return counts;
  });

  private laneOf(card: StepCard): Lane {
    const progress = this.progress();

    if (card.id === 'credentials') {
      if (progress !== 'idle') return 'done';
      const fill = this.fill();
      return fill === 'ready' ? 'done' : fill === 'partial' ? 'doing' : 'todo';
    }

    if (card.id === this.failed()) return 'failed';
    if (progress === 'done') return 'done';
    if (progress === 'idle') return 'todo';

    const current = AUTH_STEPS.indexOf(progress);
    const index = AUTH_STEPS.indexOf(card.id);
    return index < current ? 'done' : index === current ? 'doing' : 'todo';
  }
}
