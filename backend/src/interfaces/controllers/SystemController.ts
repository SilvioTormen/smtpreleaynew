import { Request, Response } from 'express';
import { body, query } from 'express-validator';
import { GetSystemHealthUseCase } from '../../application/use-cases/system';
import { SystemConfigurationRepository } from '../../domain';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { ErrorMiddleware } from '../middleware/ErrorMiddleware';

export class SystemController {
  constructor(
    private readonly getSystemHealthUseCase: GetSystemHealthUseCase,
    private readonly systemConfigRepository: SystemConfigurationRepository
  ) {}

  // GET /api/system/health
  getHealth = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const health = await this.getSystemHealthUseCase.execute();
    
    // Set appropriate HTTP status based on health
    let statusCode = 200;
    if (health.status === 'degraded') {
      statusCode = 200; // Still operational
    } else if (health.status === 'unhealthy') {
      statusCode = 503; // Service unavailable
    }

    res.status(statusCode).json(health);
  });

  // GET /api/system/info
  getSystemInfo = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const info = {
      version: process.env.APP_VERSION || '2.0.0',
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptime: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV || 'development',
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      loadAverage: process.platform === 'win32' ? [] : require('os').loadavg(),
    };

    res.json(info);
  });

  // GET /api/system/configuration
  getConfiguration = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const config = await this.systemConfigRepository.findCurrent();
    
    // Mask sensitive information
    const configData = config.toJSON();
    if (configData.exchangeSettings.clientId) {
      configData.exchangeSettings.clientId = '***masked***';
    }

    res.json({
      id: config.id,
      smtpSettings: config.smtpSettings,
      exchangeSettings: {
        ...config.exchangeSettings,
        clientId: configData.exchangeSettings.clientId,
      },
      securitySettings: config.securitySettings,
      queueSettings: config.queueSettings,
      monitoringSettings: config.monitoringSettings,
      certificateSettings: config.certificateSettings,
      version: config.version,
      createdAt: config.createdAt?.toISOString(),
      updatedAt: config.updatedAt?.toISOString(),
    });
  });

  // PUT /api/system/configuration
  updateConfiguration = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const config = await this.systemConfigRepository.findCurrent();
    
    const updateData = req.body;
    
    // Update configuration sections
    if (updateData.smtpSettings) {
      config.updateSmtpSettings(updateData.smtpSettings);
    }
    
    if (updateData.exchangeSettings) {
      config.updateExchangeSettings(updateData.exchangeSettings);
    }
    
    if (updateData.securitySettings) {
      config.updateSecuritySettings(updateData.securitySettings);
    }
    
    if (updateData.queueSettings) {
      config.updateQueueSettings(updateData.queueSettings);
    }
    
    if (updateData.monitoringSettings) {
      config.updateMonitoringSettings(updateData.monitoringSettings);
    }
    
    if (updateData.certificateSettings) {
      config.updateCertificateSettings(updateData.certificateSettings);
    }

    // Validate configuration
    const validationErrors = config.validate();
    if (validationErrors.length > 0) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Configuration validation failed',
        instance: req.path,
        errors: validationErrors,
      });
      return;
    }

    await this.systemConfigRepository.save(config);

    res.json({
      success: true,
      message: 'Configuration updated successfully',
    });
  });

  // POST /api/system/configuration/backup
  createBackup = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const backupId = await this.systemConfigRepository.backup();
    
    res.status(201).json({
      success: true,
      message: 'Configuration backup created',
      backupId,
    });
  });

  // GET /api/system/configuration/backups
  listBackups = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const backups = await this.systemConfigRepository.listBackups();
    res.json(backups);
  });

  // POST /api/system/configuration/restore
  restoreBackup = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { backupId, confirm } = req.body;
    
    if (!confirm) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Confirmation required for restore operation',
        instance: req.path,
      });
      return;
    }

    await this.systemConfigRepository.restore(backupId);
    
    res.json({
      success: true,
      message: 'Configuration restored successfully',
    });
  });

  // DELETE /api/system/configuration/backups/:backupId
  deleteBackup = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.systemConfigRepository.deleteBackup(req.params.backupId);
    
    res.json({
      success: true,
      message: 'Backup deleted successfully',
    });
  });

  // GET /api/system/stats
  getSystemStats = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    // This would typically aggregate data from various repositories
    const stats = {
      uptime: Math.floor(process.uptime()),
      totalEmails: 0, // Would come from email repository
      deliveredEmails: 0,
      failedEmails: 0,
      queuedEmails: 0,
      totalDevices: 0, // Would come from device repository
      activeDevices: 0,
      whitelistedDevices: 0,
      deliveryRate: 0,
      averageDeliveryTime: 0,
      lastBackup: undefined,
    };

    res.json(stats);
  });

  // POST /api/system/restart
  restartSystem = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { confirm } = req.body;
    
    if (!confirm) {
      res.status(400).json({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.5.1',
        title: 'Bad Request',
        status: 400,
        detail: 'Confirmation required for restart operation',
        instance: req.path,
      });
      return;
    }

    res.json({
      success: true,
      message: 'System restart initiated',
    });

    // Graceful shutdown and restart
    setTimeout(() => {
      process.exit(0);
    }, 1000);
  });

  // GET /api/system/logs
  getLogs = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { lines = 100, level = 'info', since } = req.query;
    
    // This is a simplified implementation
    // In production, you'd read from actual log files
    const logs = [
      {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'SMTP Relay service started',
        service: 'main',
      },
      {
        timestamp: new Date(Date.now() - 60000).toISOString(),
        level: 'info',
        message: 'Email delivered successfully',
        service: 'queue',
      },
    ];

    res.json({
      logs: logs.slice(0, Number(lines)),
      total: logs.length,
    });
  });

  // POST /api/system/test/email
  sendTestEmail = ErrorMiddleware.asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { to, subject = 'SMTP Relay Test Email' } = req.body;
    
    // This would use the ExchangeService to send a test email
    res.json({
      success: true,
      message: `Test email sent to ${to}`,
      to,
      subject,
    });
  });

  // GET /api/system/metrics
  getMetrics = ErrorMiddleware.asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const format = req.query.format as string || 'json';
    
    const metrics = {
      timestamp: new Date().toISOString(),
      system: {
        uptime: Math.floor(process.uptime()),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
      },
      application: {
        emailsProcessed: 0,
        emailsDelivered: 0,
        emailsFailed: 0,
        averageProcessingTime: 0,
        queueSize: 0,
      },
    };

    if (format === 'prometheus') {
      // Convert to Prometheus format
      let prometheusMetrics = '';
      prometheusMetrics += `# HELP smtp_relay_uptime_seconds Total uptime in seconds\n`;
      prometheusMetrics += `# TYPE smtp_relay_uptime_seconds counter\n`;
      prometheusMetrics += `smtp_relay_uptime_seconds ${metrics.system.uptime}\n\n`;
      
      prometheusMetrics += `# HELP smtp_relay_memory_bytes Memory usage in bytes\n`;
      prometheusMetrics += `# TYPE smtp_relay_memory_bytes gauge\n`;
      prometheusMetrics += `smtp_relay_memory_bytes{type="rss"} ${metrics.system.memory.rss}\n`;
      prometheusMetrics += `smtp_relay_memory_bytes{type="heapUsed"} ${metrics.system.memory.heapUsed}\n`;
      prometheusMetrics += `smtp_relay_memory_bytes{type="heapTotal"} ${metrics.system.memory.heapTotal}\n\n`;

      res.set('Content-Type', 'text/plain');
      res.send(prometheusMetrics);
    } else {
      res.json(metrics);
    }
  });

  // Validation rules
  static getValidationRules() {
    return {
      updateConfiguration: [
        body('smtpSettings').optional().isObject(),
        body('smtpSettings.enabled').optional().isBoolean(),
        body('smtpSettings.ports').optional().isArray(),
        body('smtpSettings.maxConnections').optional().isInt({ min: 1 }),
        body('smtpSettings.maxMessageSize').optional().isInt({ min: 1024 }),
        body('exchangeSettings').optional().isObject(),
        body('exchangeSettings.enabled').optional().isBoolean(),
        body('exchangeSettings.clientId').optional().isString(),
        body('exchangeSettings.tenantId').optional().isString(),
        body('exchangeSettings.fromAddress').optional().isEmail(),
        body('securitySettings').optional().isObject(),
        body('securitySettings.rateLimitEnabled').optional().isBoolean(),
        body('securitySettings.rateLimitMax').optional().isInt({ min: 1 }),
        body('queueSettings').optional().isObject(),
        body('queueSettings.maxRetries').optional().isInt({ min: 0 }),
        body('queueSettings.maxConcurrent').optional().isInt({ min: 1 }),
      ],
      restoreBackup: [
        body('backupId').isUUID().withMessage('Valid backup ID required'),
        body('confirm').isBoolean().withMessage('Confirmation required'),
      ],
      restart: [
        body('confirm').isBoolean().withMessage('Confirmation required'),
      ],
      sendTestEmail: [
        body('to').isEmail().withMessage('Valid email address required'),
        body('subject').optional().isString(),
      ],
      getLogs: [
        query('lines').optional().isInt({ min: 1, max: 10000 }),
        query('level').optional().isIn(['error', 'warn', 'info', 'debug']),
        query('since').optional().isISO8601(),
      ],
      getMetrics: [
        query('format').optional().isIn(['json', 'prometheus']),
      ],
    };
  }
}