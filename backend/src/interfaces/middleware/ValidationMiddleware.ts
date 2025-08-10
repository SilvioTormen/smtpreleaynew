import { Request, Response, NextFunction } from 'express';
import { validationResult, ValidationError } from 'express-validator';

export class ValidationMiddleware {
  // Validate request and format errors
  static validateRequest = (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      const validationErrors = errors.array().map((error: ValidationError) => ({
        field: 'param' in error ? error.param : 'unknown',
        message: error.msg,
        value: 'param' in error ? (req.body?.[error.param] || req.params?.[error.param] || req.query?.[error.param]) : undefined,
      }));

      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Validation failed',
        instance: req.path,
        errors: validationErrors,
      });
      return;
    }

    next();
  };

  // Sanitize input data
  static sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = ValidationMiddleware.sanitizeObject(req.body);
    }

    // Sanitize query parameters
    if (req.query && typeof req.query === 'object') {
      req.query = ValidationMiddleware.sanitizeObject(req.query);
    }

    next();
  };

  private static sanitizeObject(obj: any): any {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (typeof obj === 'string') {
      return ValidationMiddleware.sanitizeString(obj);
    }

    if (Array.isArray(obj)) {
      return obj.map(item => ValidationMiddleware.sanitizeObject(item));
    }

    if (typeof obj === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = ValidationMiddleware.sanitizeObject(value);
      }
      return sanitized;
    }

    return obj;
  }

  private static sanitizeString(str: string): string {
    return str
      .trim()
      .replace(/\x00/g, '') // Remove null bytes
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '') // Remove iframe tags
      .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '') // Remove object tags
      .replace(/<embed\b[^>]*>/gi, '') // Remove embed tags
      .replace(/<link\b[^>]*>/gi, '') // Remove link tags
      .replace(/<meta\b[^>]*>/gi, '') // Remove meta tags
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '') // Remove style tags
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/data:text\/html/gi, '') // Remove data:text/html
      .replace(/vbscript:/gi, '') // Remove vbscript: protocol
      .replace(/on\w+\s*=/gi, '') // Remove event handlers
      .replace(/expression\s*\(/gi, '') // Remove CSS expressions
      .replace(/url\s*\(\s*javascript:/gi, '') // Remove javascript in CSS url()
      .replace(/&lt;script/gi, '') // Remove encoded script tags
      .replace(/&gt;/gi, '') // Remove encoded closing brackets after script removal
      .replace(/\{\{.*?\}\}/g, '') // Remove template expressions
      .replace(/<%.*?%>/g, ''); // Remove server-side includes
  }

  // Content-Type validation
  static requireContentType = (expectedTypes: string | string[]) => {
    const types = Array.isArray(expectedTypes) ? expectedTypes : [expectedTypes];
    
    return (req: Request, res: Response, next: NextFunction): void => {
      const contentType = req.get('content-type');
      
      if (!contentType) {
        res.status(400).json({
          type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
          title: 'Bad Request',
          status: 400,
          detail: 'Content-Type header required',
          instance: req.path,
        });
        return;
      }

      const isValidType = types.some(type => contentType.includes(type));
      
      if (!isValidType) {
        res.status(415).json({
          type: 'https://tools.ietf.org/html/rfc7231#section-6.5.13',
          title: 'Unsupported Media Type',
          status: 415,
          detail: `Expected Content-Type: ${types.join(' or ')}, got: ${contentType}`,
          instance: req.path,
        });
        return;
      }

      next();
    };
  };

  // File upload validation
  static validateFileUpload = (options: {
    maxSize?: number;
    allowedTypes?: string[];
    required?: boolean;
  } = {}) => {
    const { maxSize = 10 * 1024 * 1024, allowedTypes = [], required = false } = options;

    return (req: Request, res: Response, next: NextFunction): void => {
      const file = req.file;
      const files = req.files as Express.Multer.File[];

      if (required && !file && (!files || files.length === 0)) {
        res.status(400).json({
          type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
          title: 'Bad Request',
          status: 400,
          detail: 'File upload required',
          instance: req.path,
        });
        return;
      }

      const filesToValidate = file ? [file] : (files || []);

      for (const uploadedFile of filesToValidate) {
        // Check file size
        if (uploadedFile.size > maxSize) {
          res.status(413).json({
            type: 'https://tools.ietf.org/html/rfc7231#section-6.5.11',
            title: 'Payload Too Large',
            status: 413,
            detail: `File too large. Maximum size: ${maxSize} bytes, got: ${uploadedFile.size} bytes`,
            instance: req.path,
          });
          return;
        }

        // Check file type
        if (allowedTypes.length > 0 && !allowedTypes.includes(uploadedFile.mimetype)) {
          res.status(400).json({
            type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
            title: 'Bad Request',
            status: 400,
            detail: `Invalid file type. Allowed types: ${allowedTypes.join(', ')}, got: ${uploadedFile.mimetype}`,
            instance: req.path,
          });
          return;
        }

        // Check filename
        if (!uploadedFile.originalname || uploadedFile.originalname.trim() === '') {
          res.status(400).json({
            type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
            title: 'Bad Request',
            status: 400,
            detail: 'Filename required',
            instance: req.path,
          });
          return;
        }
      }

      next();
    };
  };

  // Rate limit validation helper
  static validateRateLimit = (windowMs: number, maxRequests: number) => {
    const requests = new Map<string, { count: number; resetTime: number }>();

    return (req: Request, res: Response, next: NextFunction): void => {
      const identifier = req.ip || 'unknown';
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean up old entries
      for (const [key, data] of requests.entries()) {
        if (data.resetTime <= now) {
          requests.delete(key);
        }
      }

      let requestData = requests.get(identifier);
      
      if (!requestData || requestData.resetTime <= now) {
        requestData = {
          count: 0,
          resetTime: now + windowMs,
        };
        requests.set(identifier, requestData);
      }

      requestData.count++;

      // Set rate limit headers
      res.set({
        'X-RateLimit-Limit': maxRequests.toString(),
        'X-RateLimit-Remaining': Math.max(0, maxRequests - requestData.count).toString(),
        'X-RateLimit-Reset': requestData.resetTime.toString(),
      });

      if (requestData.count > maxRequests) {
        res.status(429).json({
          type: 'https://tools.ietf.org/html/rfc6585#section-4',
          title: 'Too Many Requests',
          status: 429,
          detail: `Rate limit exceeded. Try again in ${Math.ceil((requestData.resetTime - now) / 1000)} seconds`,
          instance: req.path,
          retryAfter: Math.ceil((requestData.resetTime - now) / 1000),
        });
        return;
      }

      next();
    };
  };

  // IP whitelist validation
  static validateIpWhitelist = (whitelist: string[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (whitelist.length === 0) {
        // No whitelist configured, allow all
        next();
        return;
      }

      const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
      
      if (!whitelist.includes(clientIp)) {
        res.status(403).json({
          type: 'https://tools.ietf.org/html/rfc7231#section-6.5.3',
          title: 'Forbidden',
          status: 403,
          detail: `IP address ${clientIp} not in whitelist`,
          instance: req.path,
        });
        return;
      }

      next();
    };
  };
}