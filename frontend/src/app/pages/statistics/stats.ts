import { BoardColumn, DEFAULT_COLUMN_NAMES } from '../../shared/models/project';
import { Task } from '../../shared/models/task';
import { TaskEvent } from '../../shared/models/task-event';
import { StatsTask } from '../../shared/services/statistics.service';
import { doneKey } from '../../shared/utils/task-details';

// Cálculos da página Estatísticas. Tudo aqui é função pura (recebe as tasks,
// o histórico de colunas e o "agora"), pra dar pra testar sem Angular nem API.

export type Status = Task['status']; // depois do toStandardColumns: backlog, todo, in-progress ou done
export type Priority = Task['priority'];
export type Granularity = 'week' | 'month';
export type RangeMonths = 1 | 3 | 6 | 12;

export const STATUSES: Status[] = ['backlog', 'todo', 'in-progress', 'done'];

export const STATUS_LABELS: Record<Status, string> = {
  backlog: 'Backlog',
  todo: 'A Fazer',
  'in-progress': 'Em Andamento',
  done: 'Concluído',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

// ---------------------------------------------------------------------------
// projetos com colunas próprias
// ---------------------------------------------------------------------------

// Cada projeto tem as colunas que quiser, mas os gráficos falam de quatro
// etapas. As colunas de fábrica são elas mesmas; as outras:
// - a última do quadro é "Concluído" (se a Concluído de fábrica foi excluída);
// - a primeira é "Backlog";
// - as do meio, e as que já foram excluídas, são "Em Andamento".
export function stageOf(key: string, columns: BoardColumn[]): Status {
  if (key === doneKey(columns)) return 'done';
  if (key in DEFAULT_COLUMN_NAMES) return key;
  return key === columns[0]?.key ? 'backlog' : 'in-progress';
}

// o projeto só tem as colunas de fábrica?
export function hasOnlyDefaultColumns(columns: BoardColumn[]) {
  return columns.every((column) => column.key in DEFAULT_COLUMN_NAMES);
}

export function toStandardColumns(
  data: { tasks: StatsTask[]; events: TaskEvent[] },
  columnsOf: (projectId: number) => BoardColumn[],
) {
  return {
    tasks: data.tasks.map((task) => ({ ...task, status: stageOf(task.status, columnsOf(task.projectId)) })),
    events: data.events.map((event) => {
      const columns = columnsOf(event.projectId);
      return {
        ...event,
        fromStatus: event.fromStatus === null ? null : stageOf(event.fromStatus, columns),
        toStatus: stageOf(event.toStatus, columns),
      };
    }),
  };
}

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

// segunda a domingo, a semana de trabalho começa na segunda
export const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const WEEKDAY_NAMES = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

// ---------------------------------------------------------------------------
// linha do tempo de cada task
// ---------------------------------------------------------------------------

export interface Timeline {
  task: StatsTask;
  // colunas por onde passou, em ordem (a primeira é a da criação)
  steps: { status: Status; at: Date }[];
  createdAt: Date;
  // primeira vez que foi pra "Em Andamento" (antes de ser concluída)
  startedAt: Date | null;
  // última vez que entrou em "Concluído", se ainda está lá. Tasks concluídas
  // antes de existir o histórico não têm essa data e ficam fora da "saída".
  completedAt: Date | null;
  // quando entrou na coluna em que está agora
  enteredCurrentAt: Date;
}

export function buildTimelines(tasks: StatsTask[], events: TaskEvent[]): Timeline[] {
  const byTask = new Map<number, TaskEvent[]>();
  for (const event of events) {
    const list = byTask.get(event.taskId);
    if (list) list.push(event);
    else byTask.set(event.taskId, [event]);
  }

  return tasks.map((task) => {
    const createdAt = new Date(task.createdAt);
    const events = (byTask.get(task.id) ?? [])
      .slice()
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id);

    const steps = events.length
      ? events.map((e) => ({ status: e.toStatus, at: new Date(e.createdAt) }))
      : [{ status: task.status, at: createdAt }];

    // só mudanças de coluna de verdade (a criação não conta como "concluiu")
    const moves = events.filter((e) => e.fromStatus !== null);

    let completedAt: Date | null = null;
    if (task.status === 'done') {
      for (const move of moves) {
        if (move.toStatus === 'done') completedAt = new Date(move.createdAt);
      }
    }

    const firstStart = moves.find((e) => e.toStatus === 'in-progress');
    const startedAt =
      firstStart && (!completedAt || Date.parse(firstStart.createdAt) <= completedAt.getTime())
        ? new Date(firstStart.createdAt)
        : null;

    const last = steps[steps.length - 1];
    const enteredCurrentAt = last.status === task.status ? last.at : createdAt;

    return { task, steps, createdAt, startedAt, completedAt, enteredCurrentAt };
  });
}

// coluna da task num instante (null = ainda não existia)
export function statusAt(timeline: Timeline, time: Date): Status | null {
  let status: Status | null = null;
  for (const step of timeline.steps) {
    if (step.at > time) break;
    status = step.status;
  }
  return status;
}

// ---------------------------------------------------------------------------
// períodos (semanas ou meses)
// ---------------------------------------------------------------------------

export interface Bucket {
  start: Date;
  end: Date; // exclusivo
  label: string; // curto, no eixo
  title: string; // completo, no tooltip e na tabela
  partial: boolean; // o período ainda não acabou
}

export function startOfBucket(date: Date, granularity: Granularity): Date {
  if (granularity === 'month') return new Date(date.getFullYear(), date.getMonth(), 1);
  const fromMonday = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - fromMonday);
}

export function nextBucket(start: Date, granularity: Granularity): Date {
  return granularity === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
}

const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const longMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const dayShortMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

// o Intl escreve os meses em minúsculo ("jun.", "junho"); na tela eles
// aparecem com a primeira letra maiúscula e sem o ponto da abreviação
export function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function cleanMonth(text: string) {
  return capitalize(text.replace('.', ''));
}

// "8 de Jun": só o pedaço do mês é corrigido, o "de" continua minúsculo
export function formatDayMonth(date: Date) {
  return dayShortMonth
    .formatToParts(date)
    .map((part) => (part.type === 'month' ? cleanMonth(part.value) : part.value))
    .join('');
}

export function formatShortDate(date: Date) {
  return dayMonth.format(date);
}

// começo do período escolhido no filtro; nunca antes da primeira task (senão
// os meses vazios antes de começar a usar o quadro puxam a média pra baixo)
export function buildBuckets(
  now: Date,
  months: RangeMonths,
  granularity: Granularity,
  earliest: Date | null,
): Bucket[] {
  let from = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  if (earliest && earliest > from) from = earliest;
  if (from > now) from = now;

  const starts: Date[] = [];
  for (let start = startOfBucket(from, granularity); start <= now;) {
    starts.push(start);
    start = nextBucket(start, granularity);
  }

  const crossesYear =
    starts.length > 0 && starts[0].getFullYear() !== starts[starts.length - 1].getFullYear();

  return starts.map((start) => {
    const end = nextBucket(start, granularity);
    const lastDay = new Date(end.getTime() - DAY);

    let label: string;
    let title: string;
    if (granularity === 'month') {
      const month = cleanMonth(shortMonth.format(start));
      label = crossesYear ? `${month}/${String(start.getFullYear()).slice(2)}` : month;
      title = capitalize(longMonth.format(start));
    } else {
      label = formatShortDate(start);
      title = `Semana de ${formatDayMonth(start)} a ${formatDayMonth(lastDay)}`;
    }

    return { start, end, label, title, partial: end > now };
  });
}

// quantas datas caem em cada período
export function countPerBucket(dates: (Date | null)[], buckets: Bucket[]): number[] {
  const counts = buckets.map(() => 0);
  for (const date of dates) {
    if (!date) continue;
    const index = buckets.findIndex((b) => date >= b.start && date < b.end);
    if (index !== -1) counts[index]++;
  }
  return counts;
}

// média por período: o período atual (ainda pela metade) só entra se for o único
export function averagePerBucket(values: number[], buckets: Bucket[]): number {
  const complete = values.filter((_, i) => !buckets[i]?.partial);
  const pool = complete.length ? complete : values;
  return pool.length ? sum(pool) / pool.length : 0;
}

// ---------------------------------------------------------------------------
// estatísticas da página
// ---------------------------------------------------------------------------

export interface DurationSummary {
  median: number | null; // ms
  p85: number | null; // ms: 85% ficaram prontas em até isso
  count: number;
}

export interface AgingItem {
  task: StatsTask;
  status: Status;
  since: Date;
  ageMs: number;
}

export interface ProjectCount {
  projectId: number;
  created: number;
  completed: number;
}

export interface Stats {
  buckets: Bucket[];
  periodStart: Date;

  // entrada × saída por período
  created: number[];
  completed: number[];
  createdTotal: number;
  completedTotal: number;
  avgCreated: number;
  avgCompleted: number;

  // mesmo tamanho de janela, logo antes do período (pra comparar)
  previousCreated: number;
  previousCompleted: number;

  // situação agora
  total: number;
  inProgress: number;
  open: number;
  statusNow: Record<Status, number>;
  priorityOpen: Record<Priority, number>;

  // quanto tempo leva
  leadTime: DurationSummary; // criada -> concluída
  cycleTime: DurationSummary; // começou -> concluída
  leadTimeBins: { label: string; title: string; count: number }[];

  weekday: number[]; // conclusões por dia da semana (seg..dom)
  flow: { dates: Date[]; series: Record<Status, number[]> };
  aging: AgingItem[]; // do mais antigo pro mais novo
  perProject: ProjectCount[];
}

export interface StatsInput {
  tasks: StatsTask[];
  events: TaskEvent[];
  now: Date;
  months: RangeMonths;
  granularity: Granularity;
  projectId: number | null; // null = todos
}

const LEAD_TIME_BINS: { label: string; title: string; maxDays: number }[] = [
  { label: '< 1 dia', title: 'Menos de 1 dia', maxDays: 1 },
  { label: '1–3 dias', title: 'De 1 a 3 dias', maxDays: 3 },
  { label: '3–7 dias', title: 'De 3 a 7 dias', maxDays: 7 },
  { label: '1–2 sem.', title: 'De 1 a 2 semanas', maxDays: 14 },
  { label: '2–4 sem.', title: 'De 2 a 4 semanas', maxDays: 30 },
  { label: '+ 1 mês', title: 'Mais de 1 mês', maxDays: Infinity },
];

export function computeStats(input: StatsInput): Stats {
  const { now, months, granularity, projectId } = input;

  const tasks =
    projectId === null ? input.tasks : input.tasks.filter((t) => t.projectId === projectId);
  const timelines = buildTimelines(tasks, input.events);

  const earliest = timelines.reduce<Date | null>(
    (min, t) => (!min || t.createdAt < min ? t.createdAt : min),
    null,
  );
  const buckets = buildBuckets(now, months, granularity, earliest);
  const periodStart = buckets[0]?.start ?? now;
  const inPeriod = (date: Date | null): date is Date =>
    !!date && date >= periodStart && date <= now;

  const created = countPerBucket(
    timelines.map((t) => t.createdAt),
    buckets,
  );
  const completed = countPerBucket(
    timelines.map((t) => t.completedAt),
    buckets,
  );

  const previousStart = new Date(periodStart.getTime() - (now.getTime() - periodStart.getTime()));
  const inPrevious = (date: Date | null) => !!date && date >= previousStart && date < periodStart;

  const done = timelines.filter((t) => inPeriod(t.completedAt));

  const statusNow = { backlog: 0, todo: 0, 'in-progress': 0, done: 0 } as Record<Status, number>;
  const priorityOpen = { high: 0, medium: 0, low: 0 } as Record<Priority, number>;
  for (const { task } of timelines) {
    statusNow[task.status]++;
    if (task.status !== 'done') priorityOpen[task.priority]++;
  }

  const leadTimes = done.map((t) => t.completedAt!.getTime() - t.createdAt.getTime());
  const cycleTimes = done
    .filter((t) => t.startedAt)
    .map((t) => t.completedAt!.getTime() - t.startedAt!.getTime());

  const leadTimeBins = LEAD_TIME_BINS.map((bin) => ({ ...bin, count: 0 }));
  for (const ms of leadTimes) {
    const days = ms / DAY;
    const bin = leadTimeBins.find((b) => days < b.maxDays) ?? leadTimeBins[leadTimeBins.length - 1];
    bin.count++;
  }

  const weekday = [0, 0, 0, 0, 0, 0, 0];
  for (const t of done) weekday[(t.completedAt!.getDay() + 6) % 7]++;

  const aging = timelines
    .filter((t) => t.task.status === 'todo' || t.task.status === 'in-progress')
    .map((t) => ({
      task: t.task,
      status: t.task.status,
      since: t.enteredCurrentAt,
      ageMs: Math.max(0, now.getTime() - t.enteredCurrentAt.getTime()),
    }))
    .sort((a, b) => b.ageMs - a.ageMs);

  const projects = new Map<number, ProjectCount>();
  for (const t of timelines) {
    const id = t.task.projectId;
    const entry = projects.get(id) ?? { projectId: id, created: 0, completed: 0 };
    if (inPeriod(t.createdAt)) entry.created++;
    if (inPeriod(t.completedAt)) entry.completed++;
    projects.set(id, entry);
  }

  return {
    buckets,
    periodStart,
    created,
    completed,
    createdTotal: sum(created),
    completedTotal: sum(completed),
    avgCreated: averagePerBucket(created, buckets),
    avgCompleted: averagePerBucket(completed, buckets),
    previousCreated: timelines.filter((t) => inPrevious(t.createdAt)).length,
    previousCompleted: timelines.filter((t) => inPrevious(t.completedAt)).length,
    total: timelines.length,
    inProgress: statusNow['in-progress'],
    open: timelines.length - statusNow['done'],
    statusNow,
    priorityOpen,
    leadTime: summarize(leadTimes),
    cycleTime: summarize(cycleTimes),
    leadTimeBins: leadTimeBins.map(({ label, title, count }) => ({ label, title, count })),
    weekday,
    flow: buildFlow(timelines, periodStart, now),
    aging,
    perProject: [...projects.values()]
      .filter((p) => p.created || p.completed)
      .sort((a, b) => b.completed - a.completed || b.created - a.created),
  };
}

// fluxo acumulado: quantas tasks havia em cada coluna, dia a dia
// (semana a semana em períodos longos, pra não desenhar pontos demais)
export function buildFlow(timelines: Timeline[], from: Date, now: Date) {
  const span = now.getTime() - from.getTime();
  const step = span <= 120 * DAY ? DAY : 7 * DAY;

  const dates: Date[] = [];
  for (let t = from.getTime() + step; t < now.getTime(); t += step) dates.push(new Date(t));
  dates.push(now);

  const series = { backlog: [], todo: [], 'in-progress': [], done: [] } as Record<Status, number[]>;
  for (const date of dates) {
    const counts = { backlog: 0, todo: 0, 'in-progress': 0, done: 0 } as Record<Status, number>;
    for (const timeline of timelines) {
      const status = statusAt(timeline, date);
      if (status) counts[status]++;
    }
    for (const status of STATUSES) series[status].push(counts[status]);
  }

  return { dates, series };
}

export function summarize(values: number[]): DurationSummary {
  if (!values.length) return { median: null, p85: null, count: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: percentile(sorted, 0.5),
    p85: percentile(sorted, 0.85),
    count: sorted.length,
  };
}

// percentil por interpolação linear (lista já ordenada)
export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

function sum(values: number[]) {
  return values.reduce((total, v) => total + v, 0);
}

// ---------------------------------------------------------------------------
// formatação
// ---------------------------------------------------------------------------

const numberFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const integerFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

export function formatNumber(value: number) {
  return numberFormat.format(value);
}

export function formatInteger(value: number) {
  return integerFormat.format(value);
}

export function formatDuration(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < HOUR) return 'Menos de 1 h';
  if (ms < DAY) return `${integerFormat.format(ms / HOUR)} h`;
  const days = ms / DAY;
  const text = days < 10 ? numberFormat.format(days) : integerFormat.format(days);
  return `${text} ${text === '1' ? 'dia' : 'dias'}`;
}

// "há 12 dias", pras tasks paradas
export function formatAge(ms: number): string {
  const days = Math.floor(ms / DAY);
  if (days < 1) return 'Hoje';
  return days === 1 ? '1 dia' : `${days} dias`;
}
