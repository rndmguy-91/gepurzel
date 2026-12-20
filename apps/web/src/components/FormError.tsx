import { WarningCircleIcon } from '@phosphor-icons/react';

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : 'Das hat leider nicht geklappt.';
  return (
    <p className="form-error" role="alert">
      <WarningCircleIcon weight="bold" aria-hidden />
      {message}
    </p>
  );
}
