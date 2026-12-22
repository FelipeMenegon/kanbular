import { CollabPerson, formatCode, membersByProject, normalizeCode, qrPath } from './collaboration';

describe('collaboration code', () => {
  it('ignores spaces, dashes and casing', () => {
    expect(normalizeCode(' 7x3q-9mka ')).toBe('7X3Q9MKA');
  });

  it('never keeps more than 8 characters', () => {
    expect(normalizeCode('7X3Q9MKA/../extra')).toBe('7X3Q9MKA');
  });

  it('shows the code split in two halves', () => {
    expect(formatCode('7X3Q9MKA')).toBe('7X3Q-9MKA');
  });

  it('draws a square QR code with dark modules', () => {
    const { path, size } = qrPath('https://kanbular.dev/invite/7X3Q9MKA');

    expect(size).toBeGreaterThan(20);
    expect(path).toMatch(/^M\d+ \d+h1v1h-1z/);
  });
});

describe('membersByProject', () => {
  const project = (id: number, mine: boolean) => ({
    id,
    name: `Projeto ${id}`,
    color: 'blue',
    style: 'solid',
    mine,
    owner: 'Ana',
    memberSince: null,
    isAdmin: false,
    blockedColumnIds: [],
  });
  const person = (requestId: number, projects: CollabPerson['projects']): CollabPerson => ({
    requestId,
    userId: requestId,
    name: `Pessoa ${requestId}`,
    since: '2026-12-01T00:00:00Z',
    projects,
  });

  it('groups people by my projects and skips projects of others', () => {
    const members = membersByProject([
      person(1, [project(10, true), project(20, false)]),
      person(2, [project(10, true)]),
      person(3, []),
    ]);

    expect([...members.keys()]).toEqual([10]);
    expect(members.get(10)!.map((p) => p.name)).toEqual(['Pessoa 1', 'Pessoa 2']);
  });
});
