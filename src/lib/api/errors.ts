/** Base class for all errors raised by the upstream API client. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly url: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The upstream answered 404 for the requested resource. */
export class NotFoundError extends ApiError {}

/** Network failure, timeout or a non-2xx status other than 404. */
export class UpstreamError extends ApiError {
  constructor(
    message: string,
    url: string,
    readonly status?: number,
    options?: ErrorOptions,
  ) {
    super(message, url, options);
  }

  /** Whether repeating the same idempotent request may succeed. */
  get isRetryable(): boolean {
    return this.status === undefined || this.status >= 500;
  }
}

/** The upstream answered 2xx but the payload does not match the expected schema. */
export class InvalidResponseError extends ApiError {}
