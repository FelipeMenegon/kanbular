import { Project, canEditColumns } from './project';

const project = (change: Partial<Project>) =>
  ({ isMain: false, tasksLocked: false, role: 'owner', ...change }) as Project;

describe('canEditColumns', () => {
  it('is for the owner and admins of a common project', () => {
    expect(canEditColumns(project({}))).toBe(true);
    expect(canEditColumns(project({ role: 'admin' }))).toBe(true);
    expect(canEditColumns(project({ role: 'member' }))).toBe(false);
  });

  it('is for nobody in the main project or in a locked copy of a template', () => {
    expect(canEditColumns(project({ isMain: true }))).toBe(false);
    expect(canEditColumns(project({ tasksLocked: true }))).toBe(false);
  });
});
