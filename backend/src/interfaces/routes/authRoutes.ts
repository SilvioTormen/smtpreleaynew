import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { AuthMiddleware } from '../middleware/AuthMiddleware';
import { ValidationMiddleware } from '../middleware/ValidationMiddleware';

export function createAuthRoutes(
  authController: AuthController,
  authMiddleware: AuthMiddleware
): Router {
  const router = Router();

  // Public routes
  router.post(
    '/login',
    AuthController.getValidationRules().login,
    ValidationMiddleware.validateRequest,
    authController.login
  );

  router.post('/logout', authController.logout);

  router.post(
    '/refresh',
    authController.refreshToken
  );

  // Protected routes
  router.get(
    '/me',
    authMiddleware.authenticateToken,
    authController.getCurrentUser
  );

  router.post(
    '/change-password',
    authMiddleware.authenticateToken,
    authMiddleware.csrfProtection,
    AuthController.getValidationRules().changePassword,
    ValidationMiddleware.validateRequest,
    authController.changePassword
  );

  // MFA routes
  router.post(
    '/mfa/enable',
    authMiddleware.authenticateToken,
    authMiddleware.csrfProtection,
    AuthController.getValidationRules().enableMfa,
    ValidationMiddleware.validateRequest,
    authController.enableMfa
  );

  router.post(
    '/mfa/confirm',
    authMiddleware.authenticateToken,
    authMiddleware.csrfProtection,
    AuthController.getValidationRules().confirmMfa,
    ValidationMiddleware.validateRequest,
    authController.confirmMfa
  );

  router.post(
    '/mfa/disable',
    authMiddleware.authenticateToken,
    authMiddleware.csrfProtection,
    AuthController.getValidationRules().disableMfa,
    ValidationMiddleware.validateRequest,
    authController.disableMfa
  );

  // CSRF token
  router.get(
    '/csrf',
    authMiddleware.generateCsrfToken,
    authController.getCsrfToken
  );

  return router;
}