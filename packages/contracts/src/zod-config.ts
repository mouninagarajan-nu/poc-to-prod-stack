// Makes Zod speak our error catalog, on the client AND the server, so both show identical messages.
import { z } from 'zod';
import { formatMessage, type ErrorCode, type MessageParams } from './errors';

type Issue = z.core.$ZodRawIssue;

/** Map a Zod issue to one of our error codes + message params. */
export function codeForIssue(issue: Issue): { code: ErrorCode; params: MessageParams } {
  switch (issue.code) {
    case 'invalid_type':
      return {
        code: issue.input === undefined || issue.input === null ? 'field.required' : 'field.invalid',
        params: {},
      };
    case 'too_small': {
      const min = Number(issue.minimum);
      if (issue.origin === 'string')
        return min <= 1
          ? { code: 'field.required', params: {} }
          : { code: 'field.too_short', params: { min } };
      if (issue.origin === 'array' || issue.origin === 'set')
        return { code: 'field.too_few_items', params: { min } };
      return { code: 'field.too_small', params: { min } };
    }
    case 'too_big': {
      const max = Number(issue.maximum);
      if (issue.origin === 'string') return { code: 'field.too_long', params: { max } };
      if (issue.origin === 'array' || issue.origin === 'set')
        return { code: 'field.too_many_items', params: { max } };
      return { code: 'field.too_large', params: { max } };
    }
    case 'invalid_format':
      return { code: issue.format === 'email' ? 'field.invalid_email' : 'field.invalid_format', params: {} };
    default:
      return { code: 'field.invalid', params: {} };
  }
}

z.config({
  customError: (issue) => {
    const { code, params } = codeForIssue(issue);
    return formatMessage(code, params);
  },
});
