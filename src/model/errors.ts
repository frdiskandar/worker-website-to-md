/** Base application error carrying HTTP status and machine-readable code. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidUrlError extends AppError {
  constructor(message = 'Invalid URL format') {
    super(message, 400, 'INVALID_URL');
  }
}

export class BlockedUrlError extends AppError {
  constructor(message = 'Target URL is not allowed') {
    super(message, 400, 'BLOCKED_URL');
  }
}

export class UnsupportedContentTypeError extends AppError {
  constructor(contentType: string) {
    super(`Unsupported content type: ${contentType}`, 422, 'UNSUPPORTED_CONTENT_TYPE');
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(maxBytes: number) {
    super(`Response body exceeds maximum size of ${maxBytes} bytes`, 413, 'PAYLOAD_TOO_LARGE');
  }
}

export class UpstreamFetchError extends AppError {
  constructor(message: string, statusCode = 502, code = 'UPSTREAM_FETCH_ERROR') {
    super(message, statusCode, code);
  }
}
