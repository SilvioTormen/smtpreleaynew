import { Request, Response, NextFunction } from 'express';
import { CryptoService } from '../../infrastructure/services/CryptoService';
import { UserRepository } from '../../domain';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    role: string;
  };
  csrfToken?: string;
}

export class AuthMiddleware {
  constructor(
    private readonly cryptoService: CryptoService,
    private readonly userRepository: UserRepository
  ) {}

  // JWT token authentication middleware
  authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = this.extractToken(req);
      
      if (!token) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'Access token required',
          instance: req.path,
        });
        return;
      }

      const payload = this.cryptoService.verifyAccessToken(token);
      
      // Get user from database to ensure they still exist and are active
      const user = await this.userRepository.findById(payload.userId);
      
      if (!user || !user.isActive) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'Invalid or expired token',
          instance: req.path,
        });
        return;
      }

      req.user = {
        id: user.id,
        username: user.username,
        role: user.role,
      };

      next();
    } catch (error) {
      console.error('Token authentication error:', error);
      res.status(401).json({
        type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
        title: 'Unauthorized',
        status: 401,
        detail: 'Invalid token',
        instance: req.path,
      });
    }
  };

  // API Key authentication middleware
  authenticateApiKey = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const apiKey = req.headers['x-api-key'] as string;
      
      if (!apiKey) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'API key required',
          instance: req.path,
        });
        return;
      }

      const user = await this.userRepository.findByApiKey(apiKey);
      
      if (!user || !user.isActive) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'Invalid API key',
          instance: req.path,
        });
        return;
      }

      req.user = {
        id: user.id,
        username: user.username,
        role: user.role,
      };

      next();
    } catch (error) {
      console.error('API key authentication error:', error);
      res.status(401).json({
        type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
        title: 'Unauthorized',
        status: 401,
        detail: 'Authentication failed',
        instance: req.path,
      });
    }
  };

  // Optional authentication - doesn't fail if no token provided
  optionalAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = this.extractToken(req);
      
      if (token) {
        const payload = this.cryptoService.verifyAccessToken(token);
        const user = await this.userRepository.findById(payload.userId);
        
        if (user && user.isActive) {
          req.user = {
            id: user.id,
            username: user.username,
            role: user.role,
          };
        }
      }

      next();
    } catch (error) {
      // Ignore authentication errors for optional auth
      next();
    }
  };

  // Role-based authorization middleware
  requireRole = (requiredRoles: string | string[]) => {
    const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
    
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'Authentication required',
          instance: req.path,
        });
        return;
      }

      if (!roles.includes(req.user.role)) {
        res.status(403).json({
          type: 'https://tools.ietf.org/html/rfc7231#section-6.5.3',
          title: 'Forbidden',
          status: 403,
          detail: `Required role: ${roles.join(' or ')}, but user has role: ${req.user.role}`,
          instance: req.path,
        });
        return;
      }

      next();
    };
  };

  // Admin role shorthand
  requireAdmin = this.requireRole('admin');

  // CSRF protection middleware
  csrfProtection = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    // Skip CSRF for API keys and GET requests
    if (req.headers['x-api-key'] || req.method === 'GET') {
      next();
      return;
    }

    const token = req.headers['x-csrf-token'] as string || req.body._csrf;
    const expectedToken = req.session?.csrfToken;

    if (!token || !expectedToken || !this.cryptoService.verifyCsrfToken(token, expectedToken)) {
      res.status(403).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.3',
        title: 'Forbidden',
        status: 403,
        detail: 'Invalid CSRF token',
        instance: req.path,
      });
      return;
    }

    next();
  };

  // Generate CSRF token for session
  generateCsrfToken = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.session?.csrfToken) {
      req.session = req.session || {};
      req.session.csrfToken = this.cryptoService.generateCsrfToken();
    }
    
    req.csrfToken = req.session.csrfToken;
    next();
  };

  private extractToken(req: Request): string | null {
    // Check Authorization header (Bearer token)
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    // Check cookies
    const cookieToken = req.cookies?.accessToken;
    if (cookieToken) {
      return cookieToken;
    }

    return null;
  }
}