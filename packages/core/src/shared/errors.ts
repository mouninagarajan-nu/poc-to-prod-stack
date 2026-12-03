// Domain errors carry a stable code from the shared catalog and can point at form fields.
// Use cases RETURN them in a Result; adapters may THROW them (e.g. Conflict on an optimistic-lock miss).
import type { ErrorCode, ErrorKind, MessageParams } from '@nulogic/contracts';

export type FieldIssue = { field: string; code: ErrorCode; params?: MessageParams };

// A global symbol, not `instanceof`: bundlers (e.g. Next's server/action layers) can load this module twice,
// and an error created by one copy fails `instanceof` against the other.
const DOMAIN_ERROR = Symbol.for('nulogic.DomainError');

export const isDomainError = (value: unknown): value is DomainError =>
  typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[DOMAIN_ERROR] === true;

export abstract class DomainError extends Error {
  readonly [DOMAIN_ERROR] = true;
  abstract readonly kind: ErrorKind;
  constructor(
    readonly code: ErrorCode,
    readonly params: MessageParams = {},
    /** Ties the error to one form field, e.g. 'email' or 'items.2.quantity'. */
    readonly field?: string,
    /** Several field-level problems at once (e.g. stock shortages on multiple rows). */
    readonly issues: readonly FieldIssue[] = [],
  ) {
    super(code);
    this.name = 'DomainError'; // class names don't survive minification
  }
}

export class BusinessRuleViolation extends DomainError {
  readonly kind = 'business_rule' as const;
}
export class NotFound extends DomainError {
  readonly kind = 'not_found' as const;
  constructor(resource: string) {
    super('resource.not_found', { resource });
  }
}
export class Conflict extends DomainError {
  readonly kind = 'conflict' as const;
  constructor(resource: string) {
    super('resource.conflict', { resource });
  }
}
export class Forbidden extends DomainError {
  readonly kind = 'forbidden' as const;
  constructor() {
    super('auth.forbidden');
  }
}
export class Unauthenticated extends DomainError {
  readonly kind = 'unauthenticated' as const;
  constructor(expired = false) {
    super(expired ? 'auth.session_expired' : 'auth.unauthenticated');
  }
}
