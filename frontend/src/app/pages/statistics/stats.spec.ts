import { Task } from '../../shared/models/task';
import { TaskEvent } from '../../shared/models/task-event';
import {
  DAY,
  averagePerBucket,
  buildBuckets,
  buildTimelines,
  computeStats,
  countPerBucket,
  formatDayMonth,
  formatDuration,
  percentile,
  statusAt,
} from './stats';

const task = (id: number, status: Task['status'], createdAt: Date, projectId = 1): Task => ({
  id,
  projectId,
  title: `Task ${id}`,
  description: '',
  priority: 'medium',
  status,
  createdAt,
  position: 0,
});

let nextEventId = 1;
const event = (
  taskId: number,
  from: Task['status'] | null,
  to: Task['status'],
  at: Date,
  projectId = 1,
): TaskEvent => ({
  id: nextEventId++,
  taskId,
  projectId,
  fromStatus: from,
  toStatus: to,
  createdAt: at.toISOString(),
});

// quarta-feira, 18/11/2026 ao meio-dia
const now = new Date(2026, 10, 18, 12);
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);

describe('statistics', () => {
  it('monta semanas começando na segunda e marca a atual como parcial', () => {
    const buckets = buildBuckets(now, 1, 'week', null);

    expect(buckets[0].start.getDay()).toBe(1);
    expect(buckets.at(-1)!.start).toEqual(new Date(2026, 10, 16));
    expect(buckets.at(-1)!.partial).toBe(true);
    expect(buckets.slice(0, -1).every((b) => !b.partial)).toBe(true);
  });

  it('não começa o período antes da primeira task', () => {
    const buckets = buildBuckets(now, 12, 'month', new Date(2026, 8, 10));

    expect(buckets.map((b) => b.label)).toEqual(['Set', 'Out', 'Nov']);
    expect(buckets[0].title).toBe('Setembro de 2026');
  });

  it('conta datas por período e tira o período atual da média', () => {
    const buckets = buildBuckets(now, 12, 'month', new Date(2026, 8, 1));
    const counts = countPerBucket(
      [
        new Date(2026, 8, 3),
        new Date(2026, 9, 2),
        new Date(2026, 9, 30),
        new Date(2026, 10, 5),
        null,
      ],
      buckets,
    );

    expect(counts).toEqual([1, 2, 1]);
    expect(averagePerBucket(counts, buckets)).toBe(1.5);
  });

  it('usa a última entrada em Concluído e ignora tasks que já nasceram concluídas', () => {
    const tasks = [
      task(1, 'done', daysAgo(10)),
      task(2, 'done', daysAgo(10)),
      task(3, 'todo', daysAgo(5)),
    ];
    const events = [
      event(1, null, 'backlog', daysAgo(10)),
      event(1, 'backlog', 'in-progress', daysAgo(8)),
      event(1, 'in-progress', 'done', daysAgo(6)),
      event(1, 'done', 'in-progress', daysAgo(5)),
      event(1, 'in-progress', 'done', daysAgo(2)),
      // registro criado pela migration pra uma task que já estava concluída
      event(2, null, 'done', daysAgo(10)),
      event(3, null, 'backlog', daysAgo(5)),
      event(3, 'backlog', 'todo', daysAgo(3)),
    ];

    const [first, legacy, open] = buildTimelines(tasks, events);

    expect(first.completedAt).toEqual(daysAgo(2));
    expect(first.startedAt).toEqual(daysAgo(8));
    expect(legacy.completedAt).toBeNull();
    expect(open.enteredCurrentAt).toEqual(daysAgo(3));
    expect(statusAt(open, daysAgo(4))).toBe('backlog');
    expect(statusAt(open, daysAgo(6))).toBeNull();
  });

  it('calcula entrada, saída, tempos e tarefas paradas do período', () => {
    const tasks = [
      task(1, 'done', daysAgo(20)),
      task(2, 'done', daysAgo(15)),
      task(3, 'in-progress', daysAgo(12)),
      task(4, 'backlog', daysAgo(1), 2),
    ];
    const events = [
      event(1, null, 'backlog', daysAgo(20)),
      event(1, 'backlog', 'in-progress', daysAgo(18)),
      event(1, 'in-progress', 'done', daysAgo(16)),
      event(2, null, 'backlog', daysAgo(15)),
      event(2, 'backlog', 'done', daysAgo(9)),
      event(3, null, 'backlog', daysAgo(12)),
      event(3, 'backlog', 'in-progress', daysAgo(11)),
      event(4, null, 'backlog', daysAgo(1), 2),
    ];

    const stats = computeStats({
      tasks,
      events,
      now,
      months: 1,
      granularity: 'week',
      projectId: null,
    });

    expect(stats.createdTotal).toBe(4);
    expect(stats.completedTotal).toBe(2);
    expect(stats.leadTime.median).toBe(5 * DAY);
    expect(stats.cycleTime.count).toBe(1);
    expect(stats.cycleTime.median).toBe(2 * DAY);
    expect(stats.inProgress).toBe(1);
    expect(stats.open).toBe(2);
    expect(stats.aging[0].task.id).toBe(3);
    expect(stats.aging[0].ageMs).toBe(11 * DAY);
    expect(stats.flow.series['done'].at(-1)).toBe(2);
    expect(stats.perProject.map((p) => p.projectId)).toEqual([1, 2]);

    const onlySecond = computeStats({
      tasks,
      events,
      now,
      months: 1,
      granularity: 'week',
      projectId: 2,
    });
    expect(onlySecond.createdTotal).toBe(1);
    expect(onlySecond.completedTotal).toBe(0);
  });

  it('interpola percentis e formata durações', () => {
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(5 * 3_600_000)).toBe('5 h');
    expect(formatDuration(DAY)).toBe('1 dia');
    expect(formatDayMonth(new Date(2026, 5, 8))).toBe('8 de Jun');
    expect(formatDuration(2.5 * DAY)).toBe('2,5 dias');
  });
});
