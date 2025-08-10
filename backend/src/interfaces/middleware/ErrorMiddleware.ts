import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';

export interface ErrorResponse {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: any[];
  timestamp?: string;
}

export class ErrorMiddleware {
  // Global error handler
  static handleError = (error: Error, req: Request, res: Response, next: NextFunction): void => {
    console.error('Error:', error);

    // Default error response
    let errorResponse: ErrorResponse = {
      type: 'https://tools.ietf.org/html/rfc7231#section-6.6.1',
      title: 'Internal Server Error',
      status: 500,
      detail: 'An unexpected error occurred',
      instance: req.path,
      timestamp: new Date().toISOString(),
    };

    // Handle specific error types
    if (error.name === 'ValidationError') {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: error.message,
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    } else if (error.name === 'UnauthorizedError' || error.message.includes('Unauthorized')) {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
        title: 'Unauthorized',
        status: 401,
        detail: error.message || 'Authentication required',
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    } else if (error.name === 'ForbiddenError' || error.message.includes('Forbidden')) {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.3',
        title: 'Forbidden',
        status: 403,
        detail: error.message || 'Access denied',
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    } else if (error.name === 'NotFoundError' || error.message.includes('not found')) {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: error.message || 'Resource not found',
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    } else if (error.name === 'ConflictError' || error.message.includes('already exists')) {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.8',
        title: 'Conflict',
        status: 409,
        detail: error.message || 'Resource already exists',
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    } else if (error instanceof MulterError) {
      errorResponse = ErrorMiddleware.handleMulterError(error, req);
    } else if (error.name === 'SyntaxError' && 'body' in error) {
      errorResponse = {
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid JSON syntax',
        instance: req.path,
        timestamp: new Date().toISOString(),
      };
    }

    // Log error details for debugging (but don't expose in production)
    if (process.env.NODE_ENV !== 'production') {
      errorResponse.errors = [
        {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
      ];
    }

    res.status(errorResponse.status).json(errorResponse);
  };

  // Handle 404 errors
  static handleNotFound = (req: Request, res: Response): void => {
    const errorResponse: ErrorResponse = {
      type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
      title: 'Not Found',
      status: 404,
      detail: `The requested resource ${req.method} ${req.path} was not found`,
      instance: req.path,
      timestamp: new Date().toISOString(),
    };

    res.status(404).json(errorResponse);
  };

  // Async error wrapper
  static asyncHandler = (fn: Function) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  };

  // Handle Multer errors
  private static handleMulterError(error: MulterError, req: Request): ErrorResponse {
    let detail = 'File upload error';
    let status = 400;

    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        detail = 'File too large';
        status = 413;
        break;
      case 'LIMIT_FILE_COUNT':
        detail = 'Too many files';
        break;
      case 'LIMIT_FIELD_KEY':
        detail = 'Field name too long';
        break;
      case 'LIMIT_FIELD_VALUE':
        detail = 'Field value too long';
        break;
      case 'LIMIT_FIELD_COUNT':
        detail = 'Too many fields';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        detail = 'Unexpected field';
        break;
      case 'MISSING_FIELD':
        detail = 'Missing required field';
        break;
      default:
        detail = error.message || 'File upload error';
    }

    return {
      type: status === 413 
        ? 'https://tools.ietf.org/html/rfc7231#section-6.5.11'
        : 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
      title: status === 413 ? 'Payload Too Large' : 'Bad Request',
      status,
      detail,
      instance: req.path,
      timestamp: new Date().toISOString(),
    };
  }

  // Request timeout handler
  static handleTimeout = (timeout: number) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const timer = setTimeout(() => {
        if (!res.headersSent) {
          const errorResponse: ErrorResponse = {
            type: 'https://tools.ietf.org/html/rfc7231#section-6.6.5',
            title: 'Request Timeout',
            status: 504,
            detail: `Request timed out after ${timeout}ms`,
            instance: req.path,
            timestamp: new Date().toISOString(),
          };
          
          res.status(504).json(errorResponse);
        }
      }, timeout);

      // Clear timeout when response is sent
      res.on('finish', () => {
        clearTimeout(timer);
      });

      next();
    };
  };

  // Security headers
  static setSecurityHeaders = (req: Request, res: Response, next: NextFunction): void => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': "default-src 'self'",
    });

    next();
  };

  // Request logging
  static logRequests = (req: Request, res: Response, next: NextFunction): void => {
    const start = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - start;
      const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
      
      console.log(`${req.method} ${req.path} ${res.statusCode} ${duration}ms - ${clientIp}`);
    });

    next();
  };
}