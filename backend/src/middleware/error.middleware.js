import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'The provided request is invalid',
      err.errors.map((e) => ({ path: e.path.join('.'), message: e.message }))
    );
  }

  if (err.code === 11000) {
    return sendError(res, 409, 'DUPLICATE_RESOURCE', 'A conflicting record already exists');
  }

  if (err.name === 'CastError') {
    return sendError(res, 400, 'INVALID_ID', 'Invalid resource identifier format');
  }

  if (err.isOperational) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  logger.error(
    {
      reqId: req.id,
      err: err.message,
      path: req.originalUrl,
    },
    'Unhandled application error'
  );

  return sendError(
    res,
    500,
    'INTERNAL_ERROR',
    'An unexpected server error occurred. Your existing data remains safe.'
  );
}
