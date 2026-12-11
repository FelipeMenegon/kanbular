import { formatCode, normalizeCode, qrPath } from './collaboration';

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
