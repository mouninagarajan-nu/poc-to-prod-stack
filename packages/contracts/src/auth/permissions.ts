// Permission catalog shared by server (real checks) and UI (show/hide only).
// Format: resource:action[:scope]. Code checks permissions, never role names.

export const PERMISSIONS = [
  'order:read:own',
  'order:read:any',
  'order:create',
  'order:cancel:own',
  'order:cancel:any',
  'user:read',
  'user:manage',
  'settings:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['admin', 'manager', 'member', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

/** The ONE place roles map to permissions. Can move to the DB later behind a PermissionResolver port. */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  admin: PERMISSIONS,
  manager: ['order:read:any', 'order:create', 'order:cancel:any', 'user:read'],
  member: ['order:read:own', 'order:create', 'order:cancel:own'],
  viewer: ['order:read:any'],
};

export function permissionsFor(roles: readonly Role[]): ReadonlySet<Permission> {
  return new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role]));
}
