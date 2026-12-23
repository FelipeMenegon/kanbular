import { Component, computed, effect, inject, isDevMode, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ProjectService } from '../../shared/services/project.service';
import { StatisticsService } from '../../shared/services/statistics.service';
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
} from './stats';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { language, t } from '../../shared/i18n/translate';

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
  { value: 1, label: t('1 mês') },
  { value: 3, label: t('3 meses') },
  { value: 6, label: t('6 meses') },
  { value: 12, label: t('12 meses') },
];

export const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: 'week', label: t('Semana') },
  { value: 'month', label: t('Mês') },
];

// o período que ainda não acabou avisa isso
const periodTitle = ({ title, partial }: { title: string; partial: boolean }) =>
  partial ? t('{period} (em andamento)', { period: title }) : title;

interface Kpi {
  label: string;
  value: string;
  caption: string;
  icon: string;
  help: string; // explicação no hover, pra não encher o card de texto
  delta: { text: string; tone: 'good' | 'bad' | 'neutral'; icon: string } | null;
}

// Página "Estatísticas": como as tarefas entram, saem e andam pelo quadro.
// É SÓ do projeto principal, de propósito: as colunas dele são fixas, então
// "concluída", "em andamento" etc. sempre querem dizer a mesma coisa. Não tem
// filtro de projeto, e o título da página diz isso.
@Component({
  imports: [ChartCard, ColumnChart, FlowChart, BarList, SegmentBar, TranslatePipe],
  selector: 'app-statistics',
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss',
})
export class Statistics {
  private api = inject(StatisticsService);
  private taskService = inject(TaskService);
  private router = inject(Router);
  private projects = inject(ProjectService);

  readonly rangeOptions = RANGE_OPTIONS;
  readonly granularityOptions = GRANULARITY_OPTIONS;

  // dados de exemplo: só em desenvolvimento
  readonly canUseDemo = isDevMode();
  readonly demo = signal(false);

  // ---- filtros (valem pra página toda) ----
  readonly months = signal<RangeMonths>(6);
  readonly granularity = signal<Granularity>('month');

  private readonly now = signal(new Date());

  readonly loading = this.api.loading;
  readonly loaded = this.api.loaded;

  private readonly demoData = computed(() => (this.demo() ? buildDemoData(this.now()) : null));

  // só o id: mudar o nome ou a cor do projeto não deve buscar tudo de novo
  private readonly mainId = computed(() => this.projects.main()?.id ?? null);

  readonly stats = computed(() => {
    const demo = this.demoData();
    return computeStats({
      tasks: demo?.tasks ?? this.api.tasks(),
      events: demo?.events ?? this.api.events(),
      now: this.now(),
      months: this.months(),
      granularity: this.granularity(),
    });
  });

  readonly hasTasks = computed(() => this.stats().total > 0);

  constructor() {
    // espera a lista de projetos: é ela que diz qual é o principal
    effect(() => {
      const mainId = this.mainId();
      if (mainId === null) return;
      untracked(() => {
        this.now.set(new Date());
        this.api.load(mainId);
      });
    });
  }

  // ---- textos ----

  readonly unit = computed(() => (this.granularity() === 'week' ? t('semana') : t('mês')));

  readonly scopeText = computed(() => {
    const name = this.projects.main()?.name ?? t('Principal');
    const date = formatDayMonth(this.stats().periodStart);
    const since = language === 'pt-BR' ? date.toLowerCase() : date;
    return t('{name} · desde {since} · os outros projetos não entram aqui', { name, since });
  });

  // ---- KPIs ----

  readonly kpis = computed<Kpi[]>(() => {
    const s = this.stats();
    const unit = this.unit();

    return [
      {
        label: t('Entraram'),
        icon: 'login',
        value: formatInteger(s.createdTotal),
        caption: t('≈ {value} por {unit}', { value: formatNumber(s.avgCreated), unit }),
        help: t('Tarefas criadas no período. Em média, {value} por {unit}.', { value: formatNumber(s.avgCreated), unit }),
        delta: this.delta(s.createdTotal, s.previousCreated, 'neutral'),
      },
      {
        label: t('Concluídas'),
        icon: 'task_alt',
        value: formatInteger(s.completedTotal),
        caption: t('≈ {value} por {unit}', { value: formatNumber(s.avgCompleted), unit }),
        help: t('Tarefas concluídas no período. Em média, {value} por {unit}.', { value: formatNumber(s.avgCompleted), unit }),
        delta: this.delta(s.completedTotal, s.previousCompleted, 'up-is-good'),
      },
      {
        label: t('Em andamento'),
        icon: 'pending',
        value: formatInteger(s.inProgress),
        caption: t('De {count} abertas', { count: formatInteger(s.open) }),
        help: t('Tarefas em andamento agora, entre todas as que ainda não foram concluídas.'),
        delta: null,
      },
      {
        label: t('Tempo pra concluir'),
        icon: 'timer',
        value: formatDuration(s.leadTime.median),
        caption: s.leadTime.count ? t('Tempo típico') : t('Sem dados ainda'),
        help: s.leadTime.count
          ? t('Metade das tarefas fica pronta em até {median}, e 85% em até {most} (da criação até a conclusão).', { median: formatDuration(s.leadTime.median), most: formatDuration(s.leadTime.p85) })
          : t('Aparece quando houver tarefas concluídas no período.'),
        delta: null,
      },
    ];
  });

  // comparação com o período anterior, do mesmo tamanho
  private delta(current: number, previous: number, mode: 'neutral' | 'up-is-good'): Kpi['delta'] {
    if (!previous) return null;
    const percent = Math.round(((current - previous) / previous) * 100);
    if (percent === 0) return { text: t('Igual'), tone: 'neutral', icon: 'trending_flat' };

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
    { key: 'in', name: t('Entraram'), color: 'var(--chart-in)', values: this.stats().created },
    { key: 'out', name: t('Concluídas'), color: 'var(--chart-done)', values: this.stats().completed },
  ]);

  readonly flowLegend: LegendItem[] = [
    { name: t('Entraram'), color: 'var(--chart-in)', kind: 'bar' },
    { name: t('Concluídas'), color: 'var(--chart-done)', kind: 'bar' },
  ];

  // o resumo do gráfico numa frase: o trabalho está acumulando ou diminuindo?
  readonly balance = computed(() => {
    const diff = this.stats().createdTotal - this.stats().completedTotal;
    const count = formatInteger(Math.abs(diff));
    if (diff > 0) {
      return { tone: 'up', icon: 'trending_up', text: t('Entraram {count} a mais do que saíram', { count }) };
    }
    if (diff < 0) {
      return {
        tone: 'down',
        icon: 'trending_down',
        text: t('Saíram {count} a mais do que entraram', { count }),
      };
    }
    return { tone: 'even', icon: 'balance', text: t('Entrou o mesmo tanto que saiu') };
  });

  readonly flowTable = computed<ChartTable>(() => {
    const s = this.stats();
    return {
      head: [t('Período'), t('Entraram'), t('Concluídas'), t('Saldo')],
      rows: s.buckets.map((b, i) => [
        periodTitle(b),
        formatInteger(s.created[i]),
        formatInteger(s.completed[i]),
        formatInteger(s.created[i] - s.completed[i]),
      ]),
    };
  });

  // ---- concluídas (vazão) ----

  readonly doneSeries = computed<ChartSeries[]>(() => [
    { key: 'done', name: t('Concluídas'), color: 'var(--chart-done)', values: this.stats().completed },
  ]);

  readonly doneAverage = computed(() => ({
    value: this.stats().avgCompleted,
    label: t('Média {value}', { value: formatNumber(this.stats().avgCompleted) }),
  }));

  readonly doneTable = computed<ChartTable>(() => ({
    head: [t('Período'), t('Concluídas')],
    rows: this.stats().buckets.map((b, i) => [
      periodTitle(b),
      formatInteger(this.stats().completed[i]),
    ]),
  }));

  // ---- tempo até concluir ----

  readonly leadSeries = computed<ChartSeries[]>(() => [
    {
      key: 'lead',
      name: t('Tarefas'),
      color: 'var(--chart-in)',
      values: this.stats().leadTimeBins.map((b) => b.count),
    },
  ]);
  readonly leadLabels = computed(() => this.stats().leadTimeBins.map((b) => b.label));
  readonly leadTitles = computed(() => this.stats().leadTimeBins.map((b) => b.title));

  readonly leadTable = computed<ChartTable>(() => ({
    head: [t('Tempo'), t('Tarefas')],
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
      head: [t('Dia'), ...statuses.map((s) => STATUS_LABELS[s]), t('Total')],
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
        detail: STATUS_LABELS[item.status],
      })),
  );

  readonly agingTable = computed<ChartTable>(() => ({
    head: [t('Tarefa'), t('Coluna'), t('Desde'), t('Parada há')],
    rows: this.stats().aging.map((item) => [
      item.task.title,
      STATUS_LABELS[item.status],
      formatDayMonth(item.since),
      formatAge(item.ageMs),
    ]),
  }));

  openTask(item: BarListItem) {
    if (this.demo()) return;
    const task = this.api.tasks().find((t) => t.id === item.id);
    if (!task) return;
    this.taskService.openTaskInProject(task);
    this.router.navigateByUrl('/');
  }

  // ---- dia da semana ----

  readonly weekdaySeries = computed<ChartSeries[]>(() => [
    {
      key: 'weekday',
      name: t('Concluídas'),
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
    head: [t('Dia'), t('Concluídas')],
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
      head: [t('Grupo'), t('Tarefas')],
      rows: [
        ...(['backlog', 'todo', 'in-progress', 'done'] as Status[]).map((status) => [
          t('Coluna {column}', { column: STATUS_LABELS[status] }),
          formatInteger(s.statusNow[status]),
        ]),
        ...(['high', 'medium', 'low'] as const).map((p) => [
          t('Prioridade {priority} (abertas)', { priority: PRIORITY_LABELS[p] }),
          formatInteger(s.priorityOpen[p]),
        ]),
      ],
    };
  });

  // ---- filtros ----

  toggleDemo() {
    this.demo.update((on) => !on);
    this.now.set(new Date());
  }

  goToBoard() {
    this.projects.setActive(this.mainId());
    this.router.navigateByUrl('/');
  }
}
