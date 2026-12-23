import {
  defaultColumns,
  fromDraft,
  moveColumn,
  newColumn,
  newTask,
  placeTask,
  removeTask,
  validateDraft,
} from './template-draft';

const names = (columns: ReturnType<typeof defaultColumns>) =>
  columns.map((c) => `${c.name}:${c.tasks.map((t) => t.title).join()}`);

function board() {
  const [a, b, c] = [newTask('a'), newTask('b'), newTask('c')];
  const one = { ...newColumn('Um'), tasks: [a, b, c] };
  const two = newColumn('Dois');
  return { a, b, c, one, two, columns: [one, two] };
}

describe('template draft', () => {
  it('moves a task inside the column and to another one', () => {
    const { a, one, two, columns } = board();

    expect(names(placeTask(columns, a, one.id, 1))).toEqual(['Um:b,a,c', 'Dois:']);
    expect(names(placeTask(columns, a, one.id, 2))).toEqual(['Um:b,c,a', 'Dois:']);
    expect(names(placeTask(columns, a, two.id, 0))).toEqual(['Um:b,c', 'Dois:a']);
    expect(names(columns)).toEqual(['Um:a,b,c', 'Dois:']); // o original não muda
  });

  it('adds a new task at the end and removes it', () => {
    const { one, columns } = board();
    const task = newTask('d');
    const added = placeTask(columns, task, one.id);
    expect(names(added)).toEqual(['Um:a,b,c,d', 'Dois:']);
    expect(names(removeTask(added, task.id))).toEqual(['Um:a,b,c', 'Dois:']);
  });

  it('moves columns without passing the ends', () => {
    const { one, two, columns } = board();
    expect(moveColumn(columns, one.id, 1).map((c) => c.name)).toEqual(['Dois', 'Um']);
    expect(moveColumn(columns, one.id, -1)).toBe(columns);
    expect(moveColumn(columns, two.id, 1)).toBe(columns);
  });

  it('sends clean text and no local ids', () => {
    const column = { ...newColumn(' Hoje ', 'todo'), tasks: [{ ...newTask(' Ler '), description: ' x ' }] };
    expect(fromDraft([column])).toEqual([
      { key: 'todo', name: 'Hoje', tasks: [{ title: 'Ler', description: 'x', priority: 'medium' }] },
    ]);
  });

  it('says what is missing to publish', () => {
    const empty = {
      title: ' ',
      summary: '',
      category: '' as const,
      color: 'purple' as const,
      style: 'solid' as const,
      allowNewTasks: true,
    };
    expect(Object.keys(validateDraft(empty, []))).toEqual(['title', 'summary', 'category', 'columns']);

    const filled = { ...empty, title: 'A', summary: 'B', category: 'work' as const };
    expect(validateDraft(filled, defaultColumns()).columns).toBe('Adicione pelo menos uma tarefa');
    expect(validateDraft(filled, [...board().columns, newColumn(' ')]).columns).toBe(
      'Dê um nome a todas as colunas',
    );
    expect(validateDraft(filled, board().columns)).toEqual({});
  });
});
