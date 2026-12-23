import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvatarStack } from './Avatar';

const members = ['Anna', 'Ben', 'Carla', 'David', 'Eva'].map((displayName, i) => ({
  id: String(i),
  displayName,
  emoji: i === 0 ? '🦊' : null,
}));
const html = (personIds: string[]) =>
  renderToStaticMarkup(<AvatarStack size="sm" personIds={personIds} members={members} />);

describe('AvatarStack', () => {
  it('zeigt bei „Alle“ drei Avatare und den Rest als Zahl', () => {
    const all = html([]);
    expect(all).toContain('+2');
    expect(all).toContain('🦊');
    expect(all).toContain('aria-label="Anna, Ben, Carla, David, Eva"');
  });
  it('zeigt sonst nur die gewählten Personen', () => {
    const two = html(['0', '3']);
    expect(two).toContain('aria-label="Anna, David"');
    expect(two).not.toContain('+');
  });
});
