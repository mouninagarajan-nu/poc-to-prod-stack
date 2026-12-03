// Who is calling. Every use case receives it first, so authorization can't be forgotten.
import { permissionsFor, type Permission, type Role } from '@nulogic/contracts';

export type Actor = {
  readonly userId: string;
  readonly sessionId: string;
  readonly name: string;
  readonly email: string;
  readonly roles: readonly Role[];
  readonly permissions: ReadonlySet<Permission>;
  /** Reserved for multi-tenancy later. */
  readonly orgId?: string;
  can(permission: Permission): boolean;
};

export function createActor(input: {
  userId: string;
  sessionId: string;
  name: string;
  email: string;
  roles: readonly Role[];
  orgId?: string;
}): Actor {
  const permissions = permissionsFor(input.roles);
  return { ...input, permissions, can: (p) => permissions.has(p) };
}
