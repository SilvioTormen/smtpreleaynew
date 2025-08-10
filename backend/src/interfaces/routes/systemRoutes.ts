import { Router } from 'express';
import { SystemController } from '../controllers/SystemController';
import { AuthMiddleware } from '../middleware/AuthMiddleware';
import { ValidationMiddleware } from '../middleware/ValidationMiddleware';

export function createSystemRoutes(
  systemController: SystemController,
  authMiddleware: AuthMiddleware
): Router {
  const router = Router();

  // Public health endpoint (no auth required)
  router.get('/health', systemController.getHealth);

  // Public system info (basic info only)
  router.get('/info', systemController.getSystemInfo);

  // Public metrics endpoint (for monitoring systems)
  router.get(
    '/metrics',
    SystemController.getValidationRules().getMetrics,
    ValidationMiddleware.validateRequest,
    systemController.getMetrics
  );

  // Protected endpoints - require authentication
  router.use(authMiddleware.authenticateToken);

  // Configuration management (admin only)
  router.get(
    '/configuration',
    authMiddleware.requireAdmin,
    systemController.getConfiguration
  );

  router.put(
    '/configuration',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    ValidationMiddleware.requireContentType('application/json'),
    SystemController.getValidationRules().updateConfiguration,
    ValidationMiddleware.validateRequest,
    systemController.updateConfiguration
  );

  // Backup management (admin only)
  router.post(
    '/configuration/backup',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    systemController.createBackup
  );

  router.get(
    '/configuration/backups',
    authMiddleware.requireAdmin,
    systemController.listBackups
  );

  router.post(
    '/configuration/restore',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    ValidationMiddleware.requireContentType('application/json'),
    SystemController.getValidationRules().restoreBackup,
    ValidationMiddleware.validateRequest,
    systemController.restoreBackup
  );

  router.delete(
    '/configuration/backups/:backupId',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    systemController.deleteBackup
  );

  // System statistics
  router.get(
    '/stats',
    authMiddleware.requireRole(['admin', 'readonly']),
    systemController.getSystemStats
  );

  // System management (admin only)
  router.post(
    '/restart',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    ValidationMiddleware.requireContentType('application/json'),
    SystemController.getValidationRules().restart,
    ValidationMiddleware.validateRequest,
    systemController.restartSystem
  );

  // Logs (admin and readonly)
  router.get(
    '/logs',
    authMiddleware.requireRole(['admin', 'readonly']),
    SystemController.getValidationRules().getLogs,
    ValidationMiddleware.validateRequest,
    systemController.getLogs
  );

  // Testing
  router.post(
    '/test/email',
    authMiddleware.requireRole(['admin', 'user']),
    authMiddleware.csrfProtection,
    ValidationMiddleware.requireContentType('application/json'),
    SystemController.getValidationRules().sendTestEmail,
    ValidationMiddleware.validateRequest,
    systemController.sendTestEmail
  );

  return router;
}