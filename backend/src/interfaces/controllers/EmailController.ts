import { Request, Response } from 'express';
import { body, query, param } from 'express-validator';
import { SendEmailUseCase, GetEmailQueueStatsUseCase } from '../../application/use-cases/email';
import { EmailRepositoryExtended } from '../../domain';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { ErrorMiddleware } from '../middleware/ErrorMiddleware';

export class EmailController {
  constructor(
    private readonly sendEmailUseCase: SendEmailUseCase,
    private readonly getEmailQueueStatsUseCase: GetEmailQueueStatsUseCase,
    private readonly emailRepository: EmailRepositoryExtended
  ) {}

  // POST /api/emails
  sendEmail = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const sourceIp = req.ip || req.connection.remoteAddress || 'unknown';
    
    const result = await this.sendEmailUseCase.execute(req.body, sourceIp);
    
    res.status(201).json(result);
  });

  // GET /api/emails
  getEmails = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const queryOptions = {
      limit: parseInt(req.query.limit as string) || 50,
      offset: parseInt(req.query.offset as string) || 0,
      sortBy: (req.query.sortBy as string) || 'createdAt',
      sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc',
      status: req.query.status as string,
      priority: req.query.priority ? parseInt(req.query.priority as string) : undefined,
      from: req.query.from as string,
      to: req.query.to as string,
      sourceDevice: req.query.sourceDevice as string,
      sourceIp: req.query.sourceIp as string,
      createdAfter: req.query.createdAfter as string,
      createdBefore: req.query.createdBefore as string,
      hasAttachments: req.query.hasAttachments ? req.query.hasAttachments === 'true' : undefined,
    };

    const result = await this.emailRepository.findWithOptions(queryOptions);
    
    const emails = result.emails.map(email => ({
      id: email.id,
      messageId: email.messageId,
      from: email.from,
      to: email.to,
      cc: email.cc,
      bcc: email.bcc,
      subject: email.subject,
      body: email.body,
      htmlBody: email.htmlBody,
      attachments: email.attachments.map(att => ({
        filename: att.filename,
        contentType: att.contentType,
        size: att.size,
        contentId: att.contentId,
        disposition: att.disposition,
      })),
      headers: email.headers,
      status: email.status,
      priority: email.priority,
      attempts: email.attempts,
      maxAttempts: email.maxAttempts,
      lastAttemptAt: email.lastAttemptAt?.toISOString(),
      nextAttemptAt: email.nextAttemptAt?.toISOString(),
      deliveredAt: email.deliveredAt?.toISOString(),
      errorMessage: email.errorMessage,
      sourceDevice: email.sourceDevice,
      sourceIp: email.sourceIp,
      size: email.size,
      createdAt: email.createdAt?.toISOString(),
      updatedAt: email.updatedAt?.toISOString(),
    }));

    res.json({
      emails,
      total: result.total,
      limit: queryOptions.limit,
      offset: queryOptions.offset,
    });
  });

  // GET /api/emails/:id
  getEmailById = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const email = await this.emailRepository.findById(req.params.id);
    
    if (!email) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'Email not found',
        instance: req.path,
      });
      return;
    }

    res.json({
      id: email.id,
      messageId: email.messageId,
      from: email.from,
      to: email.to,
      cc: email.cc,
      bcc: email.bcc,
      subject: email.subject,
      body: email.body,
      htmlBody: email.htmlBody,
      attachments: email.attachments.map(att => ({
        filename: att.filename,
        contentType: att.contentType,
        size: att.size,
        data: att.data.toString('base64'),
        contentId: att.contentId,
        disposition: att.disposition,
      })),
      headers: email.headers,
      status: email.status,
      priority: email.priority,
      attempts: email.attempts,
      maxAttempts: email.maxAttempts,
      lastAttemptAt: email.lastAttemptAt?.toISOString(),
      nextAttemptAt: email.nextAttemptAt?.toISOString(),
      deliveredAt: email.deliveredAt?.toISOString(),
      errorMessage: email.errorMessage,
      sourceDevice: email.sourceDevice,
      sourceIp: email.sourceIp,
      size: email.size,
      createdAt: email.createdAt?.toISOString(),
      updatedAt: email.updatedAt?.toISOString(),
    });
  });

  // POST /api/emails/:id/resend
  resendEmail = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const email = await this.emailRepository.findById(req.params.id);
    
    if (!email) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'Email not found',
        instance: req.path,
      });
      return;
    }

    // Reset email status and attempts
    const emailData = email.toJSON();
    emailData.status = 'queued' as any;
    emailData.attempts = 0;
    emailData.lastAttemptAt = undefined;
    emailData.nextAttemptAt = new Date();
    emailData.errorMessage = undefined;

    const resetEmail = email.constructor.fromPersistence(emailData);
    await this.emailRepository.save(resetEmail);

    res.json({
      success: true,
      message: 'Email queued for resending',
      emailId: email.id,
    });
  });

  // DELETE /api/emails/:id
  deleteEmail = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const email = await this.emailRepository.findById(req.params.id);
    
    if (!email) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'Email not found',
        instance: req.path,
      });
      return;
    }

    await this.emailRepository.delete(req.params.id);

    res.json({
      success: true,
      message: 'Email deleted successfully',
    });
  });

  // GET /api/emails/queue/stats
  getQueueStats = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const stats = await this.getEmailQueueStatsUseCase.execute();
    res.json(stats);
  });

  // GET /api/emails/delivery/stats
  getDeliveryStats = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const hours = parseInt(req.query.hours as string) || 24;
    const stats = await this.emailRepository.getDeliveryStats(hours);
    res.json(stats);
  });

  // POST /api/emails/retry-failed
  retryFailedEmails = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const maxAge = parseInt(req.body.maxAge as string) || 24;
    const status = req.body.status as string;

    let emailsToRetry = [];
    if (status) {
      emailsToRetry = await this.emailRepository.findByStatus(status as any);
    } else {
      emailsToRetry = await this.emailRepository.findByStatus('failed' as any);
    }

    const cutoffTime = new Date(Date.now() - maxAge * 60 * 60 * 1000);
    let retriedCount = 0;

    for (const email of emailsToRetry) {
      if (email.createdAt && email.createdAt >= cutoffTime) {
        const emailData = email.toJSON();
        emailData.status = 'queued' as any;
        emailData.attempts = 0;
        emailData.lastAttemptAt = undefined;
        emailData.nextAttemptAt = new Date();
        emailData.errorMessage = undefined;

        const resetEmail = email.constructor.fromPersistence(emailData);
        await this.emailRepository.save(resetEmail);
        retriedCount++;
      }
    }

    res.json({
      success: true,
      message: `${retriedCount} emails queued for retry`,
      retriedCount,
    });
  });

  // DELETE /api/emails/cleanup
  cleanupOldEmails = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const days = parseInt(req.query.days as string) || 30;
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    const deletedCount = await this.emailRepository.deleteOlderThan(cutoffDate);

    res.json({
      success: true,
      message: `Deleted ${deletedCount} old emails`,
      deletedCount,
      olderThanDays: days,
    });
  });

  // GET /api/emails/attachments/:id/:filename
  getAttachment = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const email = await this.emailRepository.findById(req.params.id);
    
    if (!email) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'Email not found',
        instance: req.path,
      });
      return;
    }

    const attachment = email.attachments.find(att => att.filename === req.params.filename);
    
    if (!attachment) {
      res.status(404).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.4',
        title: 'Not Found',
        status: 404,
        detail: 'Attachment not found',
        instance: req.path,
      });
      return;
    }

    res.set({
      'Content-Type': attachment.contentType,
      'Content-Disposition': `attachment; filename="${attachment.filename}"`,
      'Content-Length': attachment.size.toString(),
    });

    res.send(attachment.data);
  });

  // Validation rules
  static getValidationRules() {
    return {
      sendEmail: [
        body('from').isObject().withMessage('From address is required'),
        body('from.address').isEmail().withMessage('Valid from email address is required'),
        body('to').isArray({ min: 1 }).withMessage('At least one recipient is required'),
        body('to.*.address').isEmail().withMessage('Valid recipient email address is required'),
        body('cc').optional().isArray(),
        body('cc.*.address').optional().isEmail().withMessage('Valid CC email address is required'),
        body('bcc').optional().isArray(),
        body('bcc.*.address').optional().isEmail().withMessage('Valid BCC email address is required'),
        body('subject').trim().notEmpty().withMessage('Subject is required'),
        body('body').trim().notEmpty().withMessage('Email body is required'),
        body('htmlBody').optional().isString(),
        body('attachments').optional().isArray(),
        body('headers').optional().isArray(),
        body('priority').optional().isInt({ min: 1, max: 5 }).withMessage('Priority must be between 1 and 5'),
        body('sourceDevice').optional().isString(),
      ],
      getEmails: [
        query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
        query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
        query('sortBy').optional().isIn(['createdAt', 'updatedAt', 'priority', 'status', 'attempts']),
        query('sortOrder').optional().isIn(['asc', 'desc']),
        query('priority').optional().isInt({ min: 1, max: 5 }),
        query('hasAttachments').optional().isBoolean(),
      ],
      emailId: [
        param('id').isUUID().withMessage('Invalid email ID format'),
      ],
      retryFailed: [
        body('maxAge').optional().isInt({ min: 1 }).withMessage('Max age must be positive'),
        body('status').optional().isIn(['failed', 'deferred']),
      ],
      cleanup: [
        query('days').optional().isInt({ min: 1 }).withMessage('Days must be positive'),
      ],
    };
  }
}