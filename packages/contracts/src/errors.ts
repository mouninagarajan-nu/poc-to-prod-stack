// The ONE error contract shared by backend and frontend (section 5C of the standards).

/** Every user-facing message lives here. Swap this object per language for i18n. */
export const ERROR_MESSAGES = {
  // General
  'common.unexpected': 'Something went wrong. Please try again.',
  'common.validation': 'Please fix the highlighted fields.',
  'auth.unauthenticated': 'Please sign in to continue.',
  'auth.session_expired': 'Your session expired. Sign in again; your changes are kept.',
  'auth.forbidden': "You don't have permission to do this.",
  'resource.not_found': "We couldn't find that {resource}.",
  'resource.conflict': 'Someone else updated this {resource}. Reload to see the latest version.',
  rate_limited: 'Too many attempts. Try again in {seconds} seconds.',
  'external.unavailable': '{service} is not responding. Please try again shortly.',
  // Field-level (generic, produced by Zod)
  'field.required': 'This field is required.',
  'field.too_short': 'Must be at least {min} characters.',
  'field.too_long': 'Must be at most {max} characters.',
  'field.too_small': 'Must be at least {min}.',
  'field.too_large': 'Must be at most {max}.',
  'field.invalid_email': 'Enter a valid email address.',
  'field.invalid_format': 'This value is not in the right format.',
  'field.invalid': 'This value is not valid.',
  'field.too_few_items': 'Add at least {min}.',
  'field.too_many_items': 'You can add at most {max}.',
  // Business rules (each feature adds its own)
  'order.insufficient_stock': 'Only {available} left in stock.',
  'order.product_not_found': 'This product is no longer available.',
  'order.already_shipped': 'This order has already shipped and can no longer be cancelled.',
  'order.already_cancelled': 'This order is already cancelled.',
  'order.duplicate_product': 'This product is already in the order. Change the quantity instead.',
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;
export type MessageParams = Readonly<Record<string, string | number>>;

export type ErrorKind =
  | 'validation'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'business_rule'
  | 'rate_limited'
  | 'external'
  | 'unexpected';

export type FieldError = { code: ErrorCode; message: string };

export type AppErrorDTO = {
  kind: ErrorKind;
  code: ErrorCode;
  /** Already resolved, safe to show. */
  message: string;
  /** Key = field path as used by the form: 'email', 'items.2.quantity'. */
  fieldErrors?: Record<string, FieldError[]>;
  /** Errors not tied to one field. */
  formErrors?: FieldError[];
  retryAfterSeconds?: number;
  /** Shown to users as "Reference: …" so support can find the log line. */
  requestId: string;
};

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: AppErrorDTO };

/** Resolve a code + params into the user-facing message. */
export function formatMessage(code: ErrorCode, params: MessageParams = {}): string {
  return ERROR_MESSAGES[code].replace(/\{(\w+)\}/g, (_, key: string) => String(params[key] ?? `{${key}}`));
}

export const isErrorCode = (value: unknown): value is ErrorCode =>
  typeof value === 'string' && Object.hasOwn(ERROR_MESSAGES, value);
