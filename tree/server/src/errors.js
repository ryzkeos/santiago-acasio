import { MESSAGES, TreeError } from './tree/messages.js';

export class AppError extends Error {
  constructor(code, message = MESSAGES[code], extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

export const STATUS = Object.freeze({
  NAME_REQUIRED: 400,
  INVALID_NAME: 400,
  PARENT_REQUIRED: 400,
  INVALID_PROFILE: 400,
  GROUP_NAME_REQUIRED: 400,
  GROUP_TOO_SMALL: 400,
  GROUP_TOO_LARGE: 400,
  PARENT_NOT_EARLIER: 400,
  CREDENTIALS_REQUIRED: 400,
  INVALID_USERNAME: 400,
  WEAK_PASSWORD: 400,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  PROPOSAL_NOT_FOUND: 404,
  INVALID_CREDENTIALS: 401,
  NOT_FOUND: 404,
  GROUP_NOT_FOUND: 404,
  ROUTE_NOT_FOUND: 404,
  DUPLICATE_NAME: 409,
  ROOT_PROTECTED: 409,
  HAS_CHILDREN: 409,
  MIN_NODES: 409,
  GROUP_NAME_TAKEN: 409,
  USERNAME_TAKEN: 409,
  INTERNAL: 500,
  TREE_UNAVAILABLE: 503,
  INVALID_TREE: 503,
});

const BODY_REQUEST_ERRORS = new Set([
  'entity.parse.failed',
  'entity.too.large',
  'request.aborted',
  'request.size.invalid',
  'charset.unsupported',
  'encoding.unsupported',
]);

function sendError(res, { code, message, row, field }) {
  res.status(STATUS[code] ?? 500).json({ error: { code, message, ...(row && { row }), ...(field && { field }) } });
}

export function notFoundApi(req, res) {
  sendError(res, new AppError('ROUTE_NOT_FOUND', 'Route not found.'));
}

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof TreeError || error instanceof AppError) return sendError(res, error);
  if (BODY_REQUEST_ERRORS.has(error.type) || (error instanceof URIError && error.status === 400)) {
    return sendError(res, new AppError('BAD_REQUEST'));
  }

  console.error(error);
  return sendError(res, new AppError('INTERNAL'));
}
