import { describe, expect, it } from 'vitest';
import { todoUpdateSchema } from './todos';

describe('todoUpdateSchema', () => {
  it('setzt bei Teiländerungen keine Standardwerte', () => {
    expect(todoUpdateSchema.parse({ done: true })).toEqual({ done: true });
  });
});
