import { BoardColumn } from '../models/project';
import { doneKey, labelColor } from './task-details';

const columns = (...keys: string[]) => keys.map((key, i) => ({ id: i, key }) as BoardColumn);

describe('task details', () => {
  it('usa a Concluído como coluna final, ou a última do quadro sem ela', () => {
    expect(doneKey(columns('todo', 'done', 'archive'))).toBe('done');
    expect(doneKey(columns('todo', 'shipped'))).toBe('shipped');
    expect(doneKey(columns('todo'))).toBeNull();
  });

  it('a mesma etiqueta tem sempre a mesma cor', () => {
    expect(labelColor('Bug')).toBe(labelColor('bug'));
  });
});
