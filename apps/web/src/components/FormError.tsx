import { Notice } from './Notice';

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Notice tone="error">
      {error instanceof Error ? error.message : 'Das hat leider nicht geklappt.'}
    </Notice>
  );
}
