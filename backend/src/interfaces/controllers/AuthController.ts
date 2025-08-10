import { Request, Response } from 'express';
import { body } from 'express-validator';
import { LoginUseCase, EnableMfaUseCase } from '../../application/use-cases/auth';
import { UserRepository } from '../../domain';
import { CryptoService } from '../../infrastructure/services/CryptoService';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { ErrorMiddleware } from '../middleware/ErrorMiddleware';

export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly enableMfaUseCase: EnableMfaUseCase,
    private readonly userRepository: UserRepository,
    private readonly cryptoService: CryptoService
  ) {}

  // POST /api/auth/login
  login = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.loginUseCase.execute(req.body);

    if (result.success && result.accessToken) {
      // Set secure cookies
      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict' as const,
        maxAge: this.cryptoService.getTokenExpiration(),
      };

      res.cookie('accessToken', result.accessToken, cookieOptions);
      
      if (result.refreshToken) {
        res.cookie('refreshToken', result.refreshToken, {
          ...cookieOptions,
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
      }
    }

    res.json({
      success: result.success,
      requiresMfa: result.requiresMfa,
      mfaChallenge: result.mfaChallenge,
      user: result.user,
      expiresIn: result.expiresIn,
    });
  });

  // POST /api/auth/logout
  logout = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // Clear cookies
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    
    // Destroy session
    if (req.session) {
      req.session.destroy((err) => {
        if (err) {
          console.error('Session destruction error:', err);
        }
      });
    }

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  });

  // POST /api/auth/refresh
  refreshToken = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;
    
    if (!refreshToken) {
      res.status(401).json({
        type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
        title: 'Unauthorized',
        status: 401,
        detail: 'Refresh token required',
        instance: req.path,
      });
      return;
    }

    try {
      const payload = this.cryptoService.verifyRefreshToken(refreshToken);
      const user = await this.userRepository.findById(payload.userId);
      
      if (!user || !user.isActive) {
        res.status(401).json({
          type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
          title: 'Unauthorized',
          status: 401,
          detail: 'Invalid refresh token',
          instance: req.path,
        });
        return;
      }

      // Generate new access token
      const accessToken = this.cryptoService.generateAccessToken(user.id, user.role);
      const expiresIn = this.cryptoService.getTokenExpiration();

      // Set new cookie
      res.cookie('accessToken', accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: expiresIn,
      });

      res.json({
        accessToken,
        expiresIn,
      });
    } catch (error) {
      res.status(401).json({
        type: 'https://tools.ietf.org/html/rfc7235#section-3.1',
        title: 'Unauthorized',
        status: 401,
        detail: 'Invalid refresh token',
        instance: req.path,
      });
    }
  });

  // GET /api/auth/me
  getCurrentUser = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

    const user = await this.userRepository.findById(req.user.id);
    
    if (!user) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'User not found',
        instance: req.path,
      });
      return;
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      mfaEnabled: user.mfaEnabled,
      lastLoginAt: user.lastLoginAt?.toISOString(),
      createdAt: user.createdAt?.toISOString(),
    });
  });

  // POST /api/auth/change-password
  changePassword = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

    const { currentPassword, newPassword } = req.body;
    
    const user = await this.userRepository.findById(req.user.id);
    
    if (!user) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'User not found',
        instance: req.path,
      });
      return;
    }

    // Verify current password
    const isCurrentPasswordValid = await this.cryptoService.comparePassword(currentPassword, user.passwordHash);
    
    if (!isCurrentPasswordValid) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Current password is incorrect',
        instance: req.path,
      });
      return;
    }

    // Validate new password strength
    const passwordValidation = this.cryptoService.validatePasswordStrength(newPassword);
    
    if (!passwordValidation.isValid) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Password does not meet requirements',
        instance: req.path,
        errors: passwordValidation.feedback,
      });
      return;
    }

    // Hash and save new password
    const hashedPassword = await this.cryptoService.hashPassword(newPassword);
    user.updatePassword(hashedPassword);
    await this.userRepository.save(user);

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  });

  // POST /api/auth/mfa/enable
  enableMfa = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

    const result = await this.enableMfaUseCase.execute(req.user.id, req.body);
    res.json(result);
  });

  // POST /api/auth/mfa/confirm
  confirmMfa = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

    const { totpCode, secret } = req.body;
    
    if (!totpCode || !secret) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'TOTP code and secret are required',
        instance: req.path,
      });
      return;
    }

    // Verify TOTP code
    const isValid = this.cryptoService.verifyTotp(secret, totpCode);
    
    if (!isValid) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid TOTP code',
        instance: req.path,
      });
      return;
    }

    // Enable MFA for user
    const user = await this.userRepository.findById(req.user.id);
    
    if (!user) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'User not found',
        instance: req.path,
      });
      return;
    }

    user.enableMfa(secret);
    await this.userRepository.save(user);

    res.json({
      success: true,
      message: 'MFA enabled successfully',
    });
  });

  // POST /api/auth/mfa/disable
  disableMfa = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

    const { password, totpCode } = req.body;
    
    const user = await this.userRepository.findById(req.user.id);
    
    if (!user) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'User not found',
        instance: req.path,
      });
      return;
    }

    if (!user.mfaEnabled) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'MFA is not enabled',
        instance: req.path,
      });
      return;
    }

    // Verify password
    const isPasswordValid = await this.cryptoService.comparePassword(password, user.passwordHash);
    
    if (!isPasswordValid) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid password',
        instance: req.path,
      });
      return;
    }

    // Verify TOTP code
    if (!user.totpSecret || !this.cryptoService.verifyTotp(user.totpSecret, totpCode)) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Invalid TOTP code',
        instance: req.path,
      });
      return;
    }

    // Disable MFA
    user.disableMfa();
    await this.userRepository.save(user);

    res.json({
      success: true,
      message: 'MFA disabled successfully',
    });
  });

  // GET /api/auth/csrf
  getCsrfToken = (req: AuthenticatedRequest, res: Response): void => {
    res.json({
      csrfToken: req.csrfToken,
    });
  };

  // Validation rules
  static getValidationRules() {
    return {
      login: [
        body('username').trim().notEmpty().withMessage('Username is required'),
        body('password').trim().notEmpty().withMessage('Password is required'),
        body('totpCode').optional().isLength({ min: 6, max: 6 }).withMessage('TOTP code must be 6 digits'),
        body('rememberMe').optional().isBoolean().withMessage('Remember me must be a boolean'),
      ],
      changePassword: [
        body('currentPassword').trim().notEmpty().withMessage('Current password is required'),
        body('newPassword').trim().isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
      ],
      enableMfa: [
        body('password').trim().notEmpty().withMessage('Password is required'),
      ],
      confirmMfa: [
        body('totpCode').trim().isLength({ min: 6, max: 6 }).withMessage('TOTP code must be 6 digits'),
        body('secret').trim().notEmpty().withMessage('Secret is required'),
      ],
      disableMfa: [
        body('password').trim().notEmpty().withMessage('Password is required'),
        body('totpCode').trim().isLength({ min: 6, max: 6 }).withMessage('TOTP code must be 6 digits'),
      ],
    };
  }
}