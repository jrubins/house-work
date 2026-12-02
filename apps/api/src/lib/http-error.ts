/** An error with an HTTP status. Thrown from handlers and turned into a JSON response. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (message = 'Not found') => new HttpError(404, 'not_found', message);

/** The user can see the thing but their role doesn't allow this change. */
export const forbidden = (message: string) => new HttpError(403, 'forbidden', message);

/** The request clashes with current data (a duplicate name, removing the last owner). */
export const conflict = (message: string) => new HttpError(409, 'conflict', message);

/** The thing existed but can no longer be used (a revoked or expired invite). */
export const gone = (message: string) => new HttpError(410, 'gone', message);

/** The input refers to something that doesn't exist in this home. */
export const invalidReference = (message: string) =>
  new HttpError(400, 'invalid_reference', message);
