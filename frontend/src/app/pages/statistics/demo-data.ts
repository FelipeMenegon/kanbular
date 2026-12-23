import { Project } from '../../shared/models/project';
import { Task } from '../../shared/models/task';
import { TaskEvent } from '../../shared/models/task-event';
import { DAY, HOUR, Status } from './stats';

// Dados de EXEMPLO pra ver os gráficos cheios enquanto o quadro ainda tem pouco
// histórico. Só aparecem em desenvolvimento, com o aviso de "dados de exemplo"
// na tela. Sempre os mesmos números (semente fixa) pra dar pra comparar visuais.

export interface DemoData {
  projects: Project[];
  tasks: Task[];
  events: TaskEvent[];
}

// gerador pseudoaleatório com semente (mulberry32)
function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TITLES = [
  'Revisar layout da home',
  'Corrigir bug no login',
  'Escrever testes do carrinho',
  'Atualizar dependências',
  'Ajustar textos do onboarding',
  'Criar tela de perfil',
  'Otimizar imagens',
  'Configurar deploy',
  'Documentar API',
  'Melhorar acessibilidade do menu',
  'Planejar campanha de lançamento',
  'Responder feedback dos usuários',
];

// o que os gráficos não usam
const EXAMPLE = {
  isMain: false,
  fromTemplate: false,
  tasksLocked: false,
  columns: [],
  role: 'owner',
  canInvite: true,
  blockedColumnIds: [],
  people: [],
  invites: [],
} satisfies Partial<Project>;

export function buildDemoData(now: Date): DemoData {
  const rand = random(20261206);
  const exp = (mean: number) => -Math.log(1 - rand()) * mean;

  const projects: Project[] = [
    {
      id: -1,
      name: 'Site novo',
      color: 'purple',
      style: 'gradient',
      favorite: true,
      createdAt: '',
      ...EXAMPLE,
    },
    { id: -2, name: 'App mobile', color: 'teal', style: 'solid', favorite: false, createdAt: '', ...EXAMPLE },
    { id: -3, name: 'Marketing', color: 'orange', style: 'dashed', favorite: false, createdAt: '', ...EXAMPLE },
  ];
  const projectWeights = [0.5, 0.32, 0.18];

  const tasks: Task[] = [];
  const events: TaskEvent[] = [];
  let taskId = 1;
  let eventId = 1;

  // quem mexe no quadro trabalha de segunda a sexta: o que cairia no fim de
  // semana quase sempre fica pra segunda
  const workday = (time: number) => {
    const date = new Date(time);
    const day = date.getDay();
    if ((day === 0 || day === 6) && rand() < 0.85) {
      const skip = day === 6 ? 2 : 1;
      return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + skip,
        9 + rand() * 8,
      ).getTime();
    }
    return time;
  };

  const start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()).getTime();
  const totalDays = Math.round((now.getTime() - start) / DAY);

  for (let d = 0; d <= totalDays; d++) {
    const day = new Date(start + d * DAY);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    // o time vai usando mais o quadro com o tempo
    const expected = (0.9 + 1.1 * (d / totalDays)) * (weekend ? 0.15 : 1);
    const count = Math.floor(expected + rand());

    for (let n = 0; n < count; n++) {
      const createdAt =
        new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0).getTime() +
        rand() * 9 * HOUR;
      if (createdAt > now.getTime()) continue;

      const pick = rand();
      const projectIndex =
        pick < projectWeights[0] ? 0 : pick < projectWeights[0] + projectWeights[1] ? 1 : 2;
      const projectId = projects[projectIndex].id;
      const id = taskId++;

      const path: { status: Status; at: number }[] = [{ status: 'backlog', at: createdAt }];
      const stuck = rand() < 0.08;
      // parte das ideias fica um bom tempo no backlog antes de alguém pegar
      const backlogWait = rand() < 0.35 ? exp(15 * DAY) : exp(2.5 * DAY);
      const waits: [Status, number][] = [
        ['todo', backlogWait],
        ['in-progress', exp(2 * DAY)],
        ['done', exp((stuck ? 18 : 2.2) * DAY) + 2 * HOUR],
      ];

      let at = createdAt;
      for (const [status, wait] of waits) {
        at = workday(at + wait);
        if (at > now.getTime()) break;
        path.push({ status, at });
      }

      // de vez em quando uma tarefa concluída volta e é concluída de novo
      if (path.at(-1)?.status === 'done' && rand() < 0.05) {
        const reopen = workday(at + exp(DAY));
        const redo = workday(reopen + exp(1.5 * DAY));
        if (redo < now.getTime()) {
          path.push({ status: 'in-progress', at: reopen }, { status: 'done', at: redo });
        }
      }

      path.forEach((step, i) =>
        events.push({
          id: eventId++,
          taskId: id,
          projectId,
          fromStatus: i === 0 ? null : path[i - 1].status,
          toStatus: step.status,
          createdAt: new Date(step.at).toISOString(),
        }),
      );

      const priorityRoll = rand();
      tasks.push({
        id,
        projectId,
        title: TITLES[Math.floor(rand() * TITLES.length)],
        description: '',
        priority: priorityRoll < 0.2 ? 'high' : priorityRoll < 0.65 ? 'medium' : 'low',
        status: path[path.length - 1].status,
        createdAt: new Date(createdAt),
        position: 0,
      });
    }
  }

  return { projects, tasks, events };
}
