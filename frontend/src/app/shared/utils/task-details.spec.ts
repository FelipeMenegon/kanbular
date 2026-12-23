import { labelColor } from './task-details';

describe('task details', () => {
  it('a mesma etiqueta tem sempre a mesma cor', () => {
    expect(labelColor('Bug')).toBe(labelColor('bug'));
  });
});
