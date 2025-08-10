import { Router } from 'express';
import { EmailController } from '../controllers/EmailController';
import { AuthMiddleware } from '../middleware/AuthMiddleware';
import { ValidationMiddleware } from '../middleware/ValidationMiddleware';

export function createEmailRoutes(
  emailController: EmailController,
  authMiddleware: AuthMiddleware
): Router {
  const router = Router();

  // All email routes require authentication
  router.use(authMiddleware.authenticateToken);

  // Email CRUD operations
  router.post(
    '/',
    authMiddleware.csrfProtection,
    ValidationMiddleware.requireContentType('application/json'),
    EmailController.getValidationRules().sendEmail,
    ValidationMiddleware.validateRequest,
    emailController.sendEmail
  );

  router.get(
    '/',
    EmailController.getValidationRules().getEmails,
    ValidationMiddleware.validateRequest,
    emailController.getEmails
  );

  router.get(
    '/:id',
    EmailController.getValidationRules().emailId,
    ValidationMiddleware.validateRequest,
    emailController.getEmailById
  );

  router.post(
    '/:id/resend',
    authMiddleware.requireRole(['admin', 'user']),
    authMiddleware.csrfProtection,
    EmailController.getValidationRules().emailId,
    ValidationMiddleware.validateRequest,
    emailController.resendEmail
  );

  router.delete(
    '/:id',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    EmailController.getValidationRules().emailId,
    ValidationMiddleware.validateRequest,
    emailController.deleteEmail
  );

  // Queue management
  router.get(
    '/queue/stats',
    emailController.getQueueStats
  );

  router.get(
    '/delivery/stats',
    emailController.getDeliveryStats
  );

  router.post(
    '/retry-failed',
    authMiddleware.requireRole(['admin', 'user']),
    authMiddleware.csrfProtection,
    EmailController.getValidationRules().retryFailed,
    ValidationMiddleware.validateRequest,
    emailController.retryFailedEmails
  );

  // Maintenance operations
  router.delete(
    '/cleanup',
    authMiddleware.requireAdmin,
    authMiddleware.csrfProtection,
    EmailController.getValidationRules().cleanup,
    ValidationMiddleware.validateRequest,
    emailController.cleanupOldEmails
  );

  // Attachment download
  router.get(
    '/attachments/:id/:filename',
    EmailController.getValidationRules().emailId,
    ValidationMiddleware.validateRequest,
    emailController.getAttachment
  );

  return router;
}