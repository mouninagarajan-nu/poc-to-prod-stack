// One mapping from anything thrown or returned into the AppErrorDTO the UI understands.
import 'server-only';
import { codeForIssue, formatMessage, type AppErrorDTO, type FieldError } from '@nulogic/contracts';
import { isDomainError } from '@nulogic/core';
import { ZodError } from 'zod';
import { logger } from './logger';

function addFieldError(target: Record<string, FieldError[]>, field: string, error: FieldError) {
  (target[field] ??= []).push(error);
}

export function toAppError(error: unknown, requestId: string): AppErrorDTO {
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, FieldError[]> = {};
    const formErrors: FieldError[] = [];
    for (const issue of error.issues) {
      const { code, params } = codeForIssue(issue as Parameters<typeof codeForIssue>[0]);
      const entry = { code, message: issue.message || formatMessage(code, params) }; // message already from our catalog (zod-config)
      if (issue.path.length) addFieldError(fieldErrors, issue.path.join('.'), entry);
      else formErrors.push(entry);
    }
    return {
      kind: 'validation',
      code: 'common.validation',
      message: formatMessage('common.validation'),
      fieldErrors,
      formErrors,
      requestId,
    };
  }

  if (isDomainError(error)) {
    const message = formatMessage(error.code, error.params);
    const fieldErrors: Record<string, FieldError[]> = {};
    if (error.field) addFieldError(fieldErrors, error.field, { code: error.code, message });
    for (const issue of error.issues)
      addFieldError(fieldErrors, issue.field, {
        code: issue.code,
        message: formatMessage(issue.code, issue.params),
      });
    const hasFields = Object.keys(fieldErrors).length > 0;
    return { kind: error.kind, code: error.code, message, ...(hasFields ? { fieldErrors } : {}), requestId };
  }

  // Unknown = bug or outage. Log everything, show nothing internal.
  logger.error({ err: error, requestId }, 'unexpected error');
  return {
    kind: 'unexpected',
    code: 'common.unexpected',
    message: formatMessage('common.unexpected'),
    requestId,
  };
}

const STATUS: Record<AppErrorDTO['kind'], number> = {
  validation: 422,
  business_rule: 422,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  external: 503,
  unexpected: 500,
};

/** RFC 9457 problem+json for Route Handlers (public/partner APIs). */
export function problemResponse(error: AppErrorDTO): Response {
  return Response.json(
    {
      type: `https://errors.nulogic.dev/${error.code}`,
      title: error.message,
      status: STATUS[error.kind],
      ...error,
    },
    {
      status: STATUS[error.kind],
      headers: { 'content-type': 'application/problem+json', 'x-request-id': error.requestId },
    },
  );
}
