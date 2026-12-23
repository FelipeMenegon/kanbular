import { Component, computed, effect, inject, isDevMode, linkedSignal, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Project } from '../../shared/models/project';
import { ProjectService } from '../../shared/services/project.service';
import { StatisticsService, StatsTask } from '../../shared/services/statistics.service';
import { TaskService } from '../../shared/services/task.service';
import { BarList, BarListItem } from './components/bar-list/bar-list';
import { ChartCard, ChartTable } from './components/chart-card/chart-card';
import { ChartSeries, LegendItem } from './components/chart-utils';
import { ColumnChart } from './components/column-chart/column-chart';
import { FlowChart } from './components/flow-chart/flow-chart';
import { Segment, SegmentBar } from './components/segment-bar/segment-bar';
import { buildDemoData } from './demo-data';
import {
  Granularity,
  PRIORITY_LABELS,
  RangeMonths,
  STATUS_LABELS,
  Status,
  WEEKDAY_LABELS,
  WEEKDAY_NAMES,
  computeStats,
  formatAge,
  formatDayMonth,
  formatDuration,
  formatInteger,
  formatNumber,
  hasOnlyDefaultColumns,
  toStandardColumns,
} from './stats';

// cor de cada coluna nos gráficos (as mesmas em todos)
const STATUS_COLORS: Record<Status, string> = {
  backlog: 'var(--chart-backlog)',
  todo: 'var(--chart-todo)',
  'in-progress': 'var(--chart-doing)',
  done: 'var(--chart-done)',
};

// texto em cima de cada cor, nos blocos da barra segmentada
const STATUS_INKS: Record<Status, string> = {
  backlog: 'var(--chart-on-backlog)',
  todo: '#ffffff',
  'in-progress': '#1a1a1a',
  done: '#ffffff',
};

const AGING_LIMIT = 6;

export const RANGE_OPTIONS: { value: RangeMonths; label: string }[] = [
  { value: 1, label: '1 mês' },
  { value: 3, label: '3 meses' },
  { value: 6, label: '6 meses' },
  { value: 12, label: '12 meses' },
];

export const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
];

interface Kpi {
  label: string;
  value: string;
  caption: string;
  icon: string;
  help: string; // explicação no hover, pra não encher o card de texto
  delta: { text: string; tone: 'good' | 'bad' | 'neutral'; icon: string } | null;
}

// Página "Estatísticas": como as tarefas entram, saem e andam pelo quadro.
@Component({
  imports: [ChartCard, ColumnChart, FlowChart, BarList, SegmentBar],
  selector: 'app-statistics',
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss',
})
export class Statistics {
  private api = inject(StatisticsService);
  private taskService = inject(TaskService);
  private router = inject(Router);
  readonly projects = inject(ProjectService);

  readonly rangeOptions = RANGE_OPTIONS;
  readonly granularityOptions = GRANULARITY_OPTIONS;

  // dados de exemplo: só em desenvolvimento
  readonly canUseDemo = isDevMode();
  readonly demo = signal(false);

  // ---- filtros (valem pra página toda) ----

  // null = todos os projetos. Começa no projeto aberto no quadro
  readonly projectId = linkedSignal<number | null>(() =>
    this.demo() ? null : untracked(() => this.projects.activeProjectId()),
  );
  readonly months = signal<RangeMonths>(6);
  readonly granularity = signal<Granularity>('month');

  private readonly now = signal(new Date());

  readonly loading = this.api.loading;
  readonly loaded = this.api.loaded;

  private readonly demoData = computed(() => (this.demo() ? buildDemoData(this.now()) : null));

  // o projeto dos números na tela: logo depois de trocar o filtro, ainda é o anterior
  readonly scopeProjectId = computed(() => {
    if (this.demo()) return this.projectId();
    const data = this.api.data();
    return data ? data.projectId : this.projectId();
  });

  readonly projectList = computed<Project[]>(
    () => this.demoData()?.projects ?? this.projects.sorted(),
  );

  private readonly tasks = computed(() => this.api.data()?.tasks ?? []);

  // as colunas próprias de cada projeto viram as quatro etapas dos gráficos
  private readonly standard = computed(() =>
    toStandardColumns({ tasks: this.tasks(), events: this.api.data()?.events ?? [] }, (id) =>
      this.projects.columnsOf(id),
    ),
  );

  readonly customColumns = computed(() => {
    if (this.demo()) return false;
    const id = this.scopeProjectId();
    return this.projects
      .projects()
      .some((project) => (id === null || project.id === id) && !hasOnlyDefaultColumns(project.columns));
  });

  readonly stats = computed(() => {
    const demo = this.demoData();
    return computeStats({
      tasks: demo?.tasks ?? this.standard().tasks,
      events: demo?.events ?? this.standard().events,
      now: this.now(),
      months: this.months(),
      granularity: this.granularity(),
      projectId: this.scopeProjectId(),
    });
  });

  readonly hasTasks = computed(() => this.stats().total > 0);

  constructor() {
    // espera a lista de projetos: é ela que diz qual está aberto
    effect(() => {
      if (!this.projects.loaded() || this.demo()) return;
      const projectId = this.projectId();
      untracked(() => {
        this.now.set(new Date());
        this.api.load(projectId);
      });
    });
  }

  // ---- textos ----

  readonly unit = computed(() => (this.granularity() === 'week' ? 'semana' : 'mês'));

  readonly scopeText = computed(() => {
    const since = `Desde ${formatDayMonth(this.stats().periodStart)}`;
    const id = this.scopeProjectId();
    if (this.demo()) return since;
    return `${id === null ? 'Todos os projetos' : this.projectName(id)} · ${since.toLowerCase()}`;
  });

  // ---- KPIs ----

  readonly kpis = computed<Kpi[]>(() => {
    const s = this.stats();
    const unit = this.unit();

    return [
      {
        label: 'Entraram',
        icon: 'login',
        value: formatInteger(s.createdTotal),
        caption: `≈ ${formatNumber(s.avgCreated)} por ${unit}`,
        help: `Tarefas criadas no período. Em média, ${formatNumber(s.avgCreated)} por ${unit}.`,
        delta: this.delta(s.createdTotal, s.previousCreated, 'neutral'),
      },
      {
        label: 'Concluídas',
        icon: 'task_alt',
        value: formatInteger(s.completedTotal),
        caption: `≈ ${formatNumber(s.avgCompleted)} por ${unit}`,
        help: `Tarefas concluídas no período. Em média, ${formatNumber(s.avgCompleted)} por ${unit}.`,
        delta: this.delta(s.completedTotal, s.previousCompleted, 'up-is-good'),
      },
      {
        label: 'Em andamento',
        icon: 'pending',
        value: formatInteger(s.inProgress),
        caption: `De ${formatInteger(s.open)} abertas`,
        help: 'Tarefas em andamento agora, entre todas as que ainda não foram concluídas.',
        delta: null,
      },
      {
        label: 'Tempo pra concluir',
        icon: 'timer',
        value: formatDuration(s.leadTime.median),
        caption: s.leadTime.count ? 'Tempo típico' : 'Sem dados ainda',
        help: s.leadTime.count
          ? `Metade das tarefas fica pronta em até ${formatDuration(s.leadTime.median)}, e 85% em até ${formatDuration(s.leadTime.p85)} (da criação até a conclusão).`
          : 'Aparece quando houver tarefas concluídas no período.',
        delta: null,
      },
    ];
  });

  // comparação com o período anterior, do mesmo tamanho
  private delta(current: number, previous: number, mode: 'neutral' | 'up-is-good'): Kpi['delta'] {
    if (!previous) return null;
    const percent = Math.round(((current - previous) / previous) * 100);
    if (percent === 0) return { text: 'Igual', tone: 'neutral', icon: 'trending_flat' };

    const up = percent > 0;
    return {
      text: `${up ? '+' : ''}${percent}%`,
      tone: mode === 'neutral' ? 'neutral' : up ? 'good' : 'bad',
      icon: up ? 'trending_up' : 'trending_down',
    };
  }

  // ---- entrada × saída ----

  readonly bucketLabels = computed(() => this.stats().buckets.map((b) => b.label));
  readonly bucketTitles = computed(() => this.stats().buckets.map((b) => b.title));
  readonly bucketPartial = computed(() => this.stats().buckets.map((b) => b.partial));

  readonly flowSeries = computed<ChartSeries[]>(() => [
    { key: 'in', name: 'Entraram', color: 'var(--chart-in)', values: this.stats().created },
    { key: 'out', name: 'Concluídas', color: 'var(--chart-done)', values: this.stats().completed },
  ]);

  readonly flowLegend: LegendItem[] = [
    { name: 'Entraram', color: 'var(--chart-in)', kind: 'bar' },
    { name: 'Concluídas', color: 'var(--chart-done)', kind: 'bar' },
  ];

  // o resumo do gráfico numa frase: o trabalho está acumulando ou diminuindo?
  readonly balance = computed(() => {
    const diff = this.stats().createdTotal - this.stats().completedTotal;
    const count = formatInteger(Math.abs(diff));
    if (diff > 0) {
      return { tone: 'up', icon: 'trending_up', text: `Entraram ${count} a mais do que saíram` };
    }
    if (diff < 0) {
      return {
        tone: 'down',
        icon: 'trending_down',
        text: `Saíram ${count} a mais do que entraram`,
      };
    }
    return { tone: 'even', icon: 'balance', text: 'Entrou o mesmo tanto que saiu' };
  });

  readonly flowTable = computed<ChartTable>(() => {
    const s = this.stats();
    return {
      head: ['Período', 'Entraram', 'Concluídas', 'Saldo'],
      rows: s.buckets.map((b, i) => [
        b.title + (b.partial ? ' (em andamento)' : ''),
        formatInteger(s.created[i]),
        formatInteger(s.completed[i]),
        formatInteger(s.created[i] - s.completed[i]),
      ]),
    };
  });

  // ---- concluídas (vazão) ----

  readonly doneSeries = computed<ChartSeries[]>(() => [
    { key: 'done', name: 'Concluídas', color: 'var(--chart-done)', values: this.stats().completed },
  ]);

  readonly doneAverage = computed(() => ({
    value: this.stats().avgCompleted,
    label: `Média ${formatNumber(this.stats().avgCompleted)}`,
  }));

  readonly doneTable = computed<ChartTable>(() => ({
    head: ['Período', 'Concluídas'],
    rows: this.stats().buckets.map((b, i) => [
      b.title + (b.partial ? ' (em andamento)' : ''),
      formatInteger(this.stats().completed[i]),
    ]),
  }));

  // ---- tempo até concluir ----

  readonly leadSeries = computed<ChartSeries[]>(() => [
    {
      key: 'lead',
      name: 'Tarefas',
      color: 'var(--chart-in)',
      values: this.stats().leadTimeBins.map((b) => b.count),
    },
  ]);
  readonly leadLabels = computed(() => this.stats().leadTimeBins.map((b) => b.label));
  readonly leadTitles = computed(() => this.stats().leadTimeBins.map((b) => b.title));

  readonly leadTable = computed<ChartTable>(() => ({
    head: ['Tempo', 'Tarefas'],
    rows: this.stats().leadTimeBins.map((b) => [b.title, formatInteger(b.count)]),
  }));

  // ---- trabalho em aberto (fluxo acumulado sem as concluídas) ----
  // As concluídas só crescem e achatariam as outras faixas; a vazão já tem
  // gráficos próprios. Aqui importa onde o trabalho em aberto se acumula.

  // de baixo pra cima: o que está andando fica apoiado no eixo
  readonly openSeries = computed<ChartSeries[]>(() => {
    const flow = this.stats().flow;
    return (['in-progress', 'todo', 'backlog'] as Status[]).map((status) => ({
      key: status,
      name: STATUS_LABELS[status],
      color: STATUS_COLORS[status],
      values: flow.series[status],
    }));
  });

  // a legenda segue a ordem em que as camadas aparecem (de cima pra baixo)
  readonly openLegend: LegendItem[] = (['backlog', 'todo', 'in-progress'] as Status[]).map(
    (status) => ({
      name: STATUS_LABELS[status],
      color: STATUS_COLORS[status],
      kind: 'area',
    }),
  );

  readonly hasOpenHistory = computed(() =>
    this.openSeries().some((s) => s.values.some((v) => v > 0)),
  );

  readonly openTable = computed<ChartTable>(() => {
    const flow = this.stats().flow;
    const statuses: Status[] = ['backlog', 'todo', 'in-progress'];
    return {
      head: ['Dia', ...statuses.map((s) => STATUS_LABELS[s]), 'Total'],
      rows: flow.dates
        .map((date, i) => {
          const values = statuses.map((s) => flow.series[s][i]);
          return [
            formatDayMonth(date),
            ...values.map(formatInteger),
            formatInteger(values.reduce((a, b) => a + b, 0)),
          ];
        })
        .reverse(),
    };
  });

  // ---- tarefas paradas ----

  readonly agingItems = computed<BarListItem[]>(() =>
    this.stats()
      .aging.slice(0, AGING_LIMIT)
      .map((item) => ({
        id: item.task.id,
        label: item.task.title,
        value: item.ageMs,
        valueLabel: formatAge(item.ageMs),
        color: STATUS_COLORS[item.status],
        detail: `${this.columnName(item.task)}${this.scopeProjectId() === null ? ' · ' + this.projectName(item.task.projectId) : ''}`,
      })),
  );

  readonly agingTable = computed<ChartTable>(() => ({
    head: ['Tarefa', 'Coluna', 'Desde', 'Parada há'],
    rows: this.stats().aging.map((item) => [
      item.task.title,
      this.columnName(item.task),
      formatDayMonth(item.since),
      formatAge(item.ageMs),
    ]),
  }));

  // o nome que a pessoa deu pra coluna, e não a etapa dos gráficos
  private columnName(task: StatsTask) {
    const original = this.demo() ? null : this.tasks().find((t) => t.id === task.id);
    return original ? this.projects.columnName(original.projectId, original.status) : STATUS_LABELS[task.status];
  }

  openTask(item: BarListItem) {
    if (this.demo()) return;
    const task = this.tasks().find((t) => t.id === item.id);
    if (!task) return;
    this.taskService.openTaskInProject(task);
    this.router.navigateByUrl('/');
  }

  // ---- dia da semana ----

  readonly weekdaySeries = computed<ChartSeries[]>(() => [
    {
      key: 'weekday',
      name: 'Concluídas',
      color: 'var(--chart-done)',
      values: this.stats().weekday,
    },
  ]);

  readonly weekdayLabels = WEEKDAY_LABELS;
  readonly weekdayTitles = WEEKDAY_NAMES;

  readonly bestWeekday = computed(() => {
    const values = this.stats().weekday;
    const max = Math.max(...values);
    return max > 0 ? WEEKDAY_NAMES[values.indexOf(max)] : null;
  });

  readonly weekdayTable = computed<ChartTable>(() => ({
    head: ['Dia', 'Concluídas'],
    rows: WEEKDAY_NAMES.map((name, i) => [name, formatInteger(this.stats().weekday[i])]),
  }));

  // ---- situação atual ----

  readonly statusSegments = computed<Segment[]>(() =>
    (['backlog', 'todo', 'in-progress', 'done'] as Status[]).map((status) => ({
      key: status,
      name: STATUS_LABELS[status],
      value: this.stats().statusNow[status],
      color: STATUS_COLORS[status],
      ink: STATUS_INKS[status],
    })),
  );

  readonly prioritySegments = computed<Segment[]>(() => {
    const open = this.stats().priorityOpen;
    return [
      {
        key: 'high',
        name: PRIORITY_LABELS.high,
        value: open.high,
        color: 'var(--high)',
        ink: 'var(--chart-on-high)',
      },
      {
        key: 'medium',
        name: PRIORITY_LABELS.medium,
        value: open.medium,
        color: 'var(--medium)',
        ink: '#1a1a1a',
      },
      {
        key: 'low',
        name: PRIORITY_LABELS.low,
        value: open.low,
        color: 'var(--low)',
        ink: 'var(--chart-on-low)',
      },
    ];
  });

  readonly nowTable = computed<ChartTable>(() => {
    const s = this.stats();
    return {
      head: ['Grupo', 'Tarefas'],
      rows: [
        ...(['backlog', 'todo', 'in-progress', 'done'] as Status[]).map((status) => [
          `Coluna ${STATUS_LABELS[status]}`,
          formatInteger(s.statusNow[status]),
        ]),
        ...(['high', 'medium', 'low'] as const).map((p) => [
          `Prioridade ${PRIORITY_LABELS[p]} (abertas)`,
          formatInteger(s.priorityOpen[p]),
        ]),
      ],
    };
  });

  // ---- por projeto (só com "Todos os projetos") ----

  readonly showPerProject = computed(
    () => this.scopeProjectId() === null && this.stats().perProject.length > 1,
  );

  readonly projectItems = computed<BarListItem[]>(() =>
    this.stats().perProject.map((p) => {
      const project = this.projectList().find((item) => item.id === p.projectId);
      return {
        id: p.projectId,
        label: project?.name ?? 'Projeto',
        value: p.completed,
        valueLabel: formatInteger(p.completed),
        color: 'var(--chart-done)',
        swatch: project ? { color: project.color, style: project.style } : undefined,
      };
    }),
  );

  readonly projectTable = computed<ChartTable>(() => ({
    head: ['Projeto', 'Entraram', 'Concluídas'],
    rows: this.stats().perProject.map((p) => [
      this.projectName(p.projectId),
      formatInteger(p.created),
      formatInteger(p.completed),
    ]),
  }));

  private projectName(id: number) {
    return this.projectList().find((p) => p.id === id)?.name ?? 'Projeto';
  }

  // ---- filtros ----

  onProjectChange(value: string) {
    this.projectId.set(value === '' ? null : Number(value));
  }

  toggleDemo() {
    this.demo.update((on) => !on);
    this.now.set(new Date());
  }

  goToBoard() {
    const id = this.projectId();
    if (id !== null) this.projects.setActive(id);
    this.router.navigateByUrl('/');
  }
}
