import type { AppErrorDTO } from '@nulogic/contracts';
import { Alert } from '@nulogic/ui/components/feedback';

/** Form-level error (not tied to one field). Shows the support reference for unexpected errors. */
export function FormAlert({ error }: { error: AppErrorDTO | null }) {
  if (!error) return null;
  const details = error.formErrors?.filter((e) => e.message !== error.message) ?? [];
  return (
    <Alert tone="danger" title={error.message}>
      {details.map((e) => (
        <p key={e.code}>{e.message}</p>
      ))}
      {error.kind === 'unexpected' ? (
        <p className="text-xs opacity-80">Reference: {error.requestId}</p>
      ) : null}
    </Alert>
  );
}
