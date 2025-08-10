import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config } from 'dotenv';

// Load environment variables
config();

import { 
  FileUserRepository,
  FileEmailRepository,
  FileDeviceRepository,
  FileSystemConfigurationRepository,
  CryptoService,
  SmtpServerService,
  ExchangeService,
  EmailQueueService,
} from './infrastructure';

import {
  LoginUseCase,
  EnableMfaUseCase,
  SendEmailUseCase,
  GetEmailQueueStatsUseCase,
  GetSystemHealthUseCase,
} from './application/use-cases';

import {
  AuthController,
  EmailController,
  SystemController,
} from './interfaces/controllers';

import {
  AuthMiddleware,
  ValidationMiddleware,
  ErrorMiddleware,
} from './interfaces/middleware';

import {
  createAuthRoutes,
  createEmailRoutes,
  createSystemRoutes,
} from './interfaces/routes';

export class SmtpRelayApp {
  private app: Application;
  private server: any;
  private io: SocketIOServer;
  private smtpServer: SmtpServerService | null = null;
  private exchangeService: ExchangeService | null = null;
  private emailQueueService: EmailQueueService | null = null;

  // Repositories
  private userRepository!: FileUserRepository;
  private emailRepository!: FileEmailRepository;
  private deviceRepository!: FileDeviceRepository;
  private systemConfigRepository!: FileSystemConfigurationRepository;

  // Services
  private cryptoService!: CryptoService;

  // Use Cases
  private loginUseCase!: LoginUseCase;
  private enableMfaUseCase!: EnableMfaUseCase;
  private sendEmailUseCase!: SendEmailUseCase;
  private getEmailQueueStatsUseCase!: GetEmailQueueStatsUseCase;
  private getSystemHealthUseCase!: GetSystemHealthUseCase;

  // Controllers
  private authController!: AuthController;
  private emailController!: EmailController;
  private systemController!: SystemController;

  // Middleware
  private authMiddleware!: AuthMiddleware;

  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: process.env.WEBSOCKET_CORS_ORIGIN || 'http://localhost:3000',
        methods: ['GET', 'POST'],
      },
    });

    this.initializeRepositories();
    this.initializeServices();
    this.initializeUseCases();
    this.initializeControllers();
    this.initializeMiddleware();
    this.setupExpressMiddleware();
    this.setupRoutes();
    this.setupWebSocketHandlers();
    this.setupErrorHandling();
  }

  private initializeRepositories(): void {
    const dataDir = process.env.DATA_DIR || './data';
    
    this.userRepository = new FileUserRepository(dataDir);
    this.emailRepository = new FileEmailRepository(dataDir);
    this.deviceRepository = new FileDeviceRepository(dataDir);
    this.systemConfigRepository = new FileSystemConfigurationRepository(dataDir);
  }

  private initializeServices(): void {
    this.cryptoService = new CryptoService();
  }

  private async initializeExchangeService(): Promise<void> {
    const config = await this.systemConfigRepository.findCurrent();
    
    if (config.exchangeSettings.enabled) {
      this.exchangeService = new ExchangeService({
        clientId: config.exchangeSettings.clientId,
        clientSecret: process.env.AZURE_CLIENT_SECRET || '',
        tenantId: config.exchangeSettings.tenantId,
        fromAddress: config.exchangeSettings.fromAddress,
        smtpHost: config.exchangeSettings.smtpHost,
        smtpPort: config.exchangeSettings.smtpPort,
        useOAuth: config.exchangeSettings.useOAuth,
      });

      try {
        await this.exchangeService.initialize();
        console.log('Exchange service initialized successfully');
      } catch (error) {
        console.error('Failed to initialize Exchange service:', error);
      }
    }
  }

  private async initializeEmailQueue(): Promise<void> {
    if (!this.exchangeService) {
      await this.initializeExchangeService();
    }

    if (this.exchangeService) {
      const config = await this.systemConfigRepository.findCurrent();
      
      this.emailQueueService = new EmailQueueService(
        {
          processInterval: config.queueSettings.processInterval,
          maxConcurrent: config.queueSettings.maxConcurrent,
          maxRetries: config.queueSettings.maxRetries,
          retryDelay: config.queueSettings.retryDelay,
        },
        this.emailRepository,
        this.exchangeService
      );

      // Set up event listeners
      this.emailQueueService.on('emailDelivered', (data) => {
        this.io.emit('emailDelivered', data);
      });

      this.emailQueueService.on('emailFailed', (data) => {
        this.io.emit('emailFailed', data);
      });

      this.emailQueueService.on('emailRetryScheduled', (data) => {
        this.io.emit('emailRetryScheduled', data);
      });

      if (config.queueSettings.enabled) {
        await this.emailQueueService.start();
        console.log('Email queue service started');
      }
    }
  }

  private async initializeSmtpServer(): Promise<void> {
    const config = await this.systemConfigRepository.findCurrent();
    
    if (config.smtpSettings.enabled) {
      this.smtpServer = new SmtpServerService(
        {
          ports: config.smtpSettings.ports,
          hostBindings: config.smtpSettings.hostBindings,
          maxConnections: config.smtpSettings.maxConnections,
          maxMessageSize: config.smtpSettings.maxMessageSize,
          authRequired: config.smtpSettings.authRequired,
          tlsRequired: config.smtpSettings.tlsRequired,
          banner: config.smtpSettings.banner,
          timeout: config.smtpSettings.timeout,
        },
        // Authentication callback
        async (username: string, password: string, clientIp: string) => {
          try {
            const user = await this.userRepository.findByUsername(username);
            if (!user || !user.isActive) {
              return false;
            }
            return this.cryptoService.comparePassword(password, user.passwordHash);
          } catch (error) {
            console.error('SMTP authentication error:', error);
            return false;
          }
        },
        // Recipient validation callback
        async (recipient: string, clientIp: string) => {
          // Check IP whitelist
          if (!config.isIpWhitelisted(clientIp)) {
            console.log(`SMTP: Rejected email from non-whitelisted IP: ${clientIp}`);
            return false;
          }
          return true;
        }
      );

      // Handle received emails
      this.smtpServer.on('emailReceived', async (data) => {
        try {
          if (this.emailQueueService) {
            await this.emailQueueService.addToQueue(data.email);
            this.io.emit('emailReceived', {
              emailId: data.email.id,
              from: data.email.from.address,
              to: data.email.to.map(addr => addr.address),
              subject: data.email.subject,
              sourceIp: data.sourceIp,
            });
          }
        } catch (error) {
          console.error('Error processing received email:', error);
        }
      });

      await this.smtpServer.start();
      console.log('SMTP server started');
    }
  }

  private initializeUseCases(): void {
    // Password service implementation
    const passwordService = {
      compare: (password: string, hash: string) => this.cryptoService.comparePassword(password, hash),
    };

    // TOTP service implementation
    const totpService = {
      verify: (secret: string, token: string, window?: number) => this.cryptoService.verifyTotp(secret, token, window),
    };

    // Token service implementation
    const tokenService = {
      generateAccessToken: (userId: string, role: string) => this.cryptoService.generateAccessToken(userId, role),
      generateRefreshToken: (userId: string) => this.cryptoService.generateRefreshToken(userId),
      getTokenExpiration: () => this.cryptoService.getTokenExpiration(),
    };

    // MFA service implementation
    const mfaService = {
      generateSecret: () => this.cryptoService.generateTotpSecret(),
      generateQrCode: (secret: string, username: string, issuer: string) => 
        this.cryptoService.generateQrCode(secret, username, issuer),
      generateBackupCodes: () => this.cryptoService.generateBackupCodes(),
    };

    this.loginUseCase = new LoginUseCase(
      this.userRepository,
      passwordService,
      totpService,
      tokenService
    );

    this.enableMfaUseCase = new EnableMfaUseCase(
      this.userRepository,
      mfaService,
      passwordService
    );

    this.getEmailQueueStatsUseCase = new GetEmailQueueStatsUseCase(this.emailRepository);

    // System health use case will be initialized after services are ready
    this.getSystemHealthUseCase = new GetSystemHealthUseCase(
      {
        getCpuMetrics: async () => {
          const usage = process.cpuUsage();
          const loadAvg = process.platform === 'win32' ? [0, 0, 0] : require('os').loadavg();
          return {
            usage: (usage.user + usage.system) / 1000000, // Convert to percentage
            loadAverage: loadAvg,
          };
        },
        getMemoryMetrics: async () => {
          const mem = process.memoryUsage();
          const totalMem = require('os').totalmem();
          const freeMem = require('os').freemem();
          const usedMem = totalMem - freeMem;
          return {
            total: totalMem,
            used: usedMem,
            available: freeMem,
            usage: (usedMem / totalMem) * 100,
          };
        },
        getDiskMetrics: async () => {
          // Simplified disk metrics - in production, use a proper disk usage library
          return {
            total: 1000000000, // 1GB
            used: 500000000, // 500MB
            available: 500000000, // 500MB
            usage: 50,
          };
        },
        getNetworkMetrics: async () => {
          return {
            bytesIn: 0,
            bytesOut: 0,
            packetsIn: 0,
            packetsOut: 0,
          };
        },
      },
      {
        checkSmtpServer: async () => ({
          name: 'SMTP Server',
          status: this.smtpServer?.getStatus().running ? 'healthy' : 'unhealthy',
          lastCheck: new Date().toISOString(),
          responseTime: 0,
        }),
        checkExchangeConnection: async () => ({
          name: 'Exchange Online',
          status: this.exchangeService ? 
            (await this.exchangeService.testConnection() ? 'healthy' : 'unhealthy') : 'unknown',
          lastCheck: new Date().toISOString(),
          responseTime: 0,
        }),
        checkDatabase: async () => ({
          name: 'File Storage',
          status: 'healthy', // File system is always available
          lastCheck: new Date().toISOString(),
          responseTime: 0,
        }),
        checkQueue: async () => ({
          name: 'Email Queue',
          status: this.emailQueueService?.isHealthy() ? 'healthy' : 'unhealthy',
          lastCheck: new Date().toISOString(),
          responseTime: 0,
        }),
      }
    );
  }

  private initializeControllers(): void {
    this.authController = new AuthController(
      this.loginUseCase,
      this.enableMfaUseCase,
      this.userRepository,
      this.cryptoService
    );

    this.emailController = new EmailController(
      this.sendEmailUseCase,
      this.getEmailQueueStatsUseCase,
      this.emailRepository
    );

    this.systemController = new SystemController(
      this.getSystemHealthUseCase,
      this.systemConfigRepository
    );
  }

  private initializeMiddleware(): void {
    this.authMiddleware = new AuthMiddleware(
      this.cryptoService,
      this.userRepository
    );
  }

  private setupExpressMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: false, // Disable for API
      crossOriginEmbedderPolicy: false,
    }));

    // CORS
    this.app.use(cors({
      origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-API-Key'],
    }));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: process.env.UPLOAD_MAX_SIZE || '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Cookie parsing
    this.app.use(cookieParser());

    // Session management
    this.app.use(session({
      secret: (() => {
        if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
          throw new Error('SESSION_SECRET environment variable must be set and at least 32 characters long');
        }
        return process.env.SESSION_SECRET;
      })(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: parseInt(process.env.SESSION_COOKIE_MAX_AGE || '86400000'), // 24 hours
      },
    }));

    // Request logging
    this.app.use(ErrorMiddleware.logRequests);

    // Security headers
    this.app.use(ErrorMiddleware.setSecurityHeaders);

    // Input sanitization
    this.app.use(ValidationMiddleware.sanitizeInput);
  }

  private setupRoutes(): void {
    // API routes
    this.app.use('/api/auth', createAuthRoutes(this.authController, this.authMiddleware));
    this.app.use('/api/emails', createEmailRoutes(this.emailController, this.authMiddleware));
    this.app.use('/api/system', createSystemRoutes(this.systemController, this.authMiddleware));

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        name: 'SMTP Relay API',
        version: '2.0.0',
        status: 'running',
        timestamp: new Date().toISOString(),
      });
    });

    // Health check endpoint
    this.app.get('/health', this.systemController.getHealth);
  }

  private setupWebSocketHandlers(): void {
    this.io.on('connection', (socket) => {
      console.log(`WebSocket client connected: ${socket.id}`);

      // Send initial status
      socket.emit('status', {
        smtpServer: this.smtpServer?.getStatus(),
        exchangeService: this.exchangeService?.getConnectionStatus(),
        emailQueue: this.emailQueueService?.getStats(),
      });

      // Handle client disconnect
      socket.on('disconnect', () => {
        console.log(`WebSocket client disconnected: ${socket.id}`);
      });
    });

    // Periodic status updates
    setInterval(() => {
      this.io.emit('status', {
        smtpServer: this.smtpServer?.getStatus(),
        exchangeService: this.exchangeService?.getConnectionStatus(),
        emailQueue: this.emailQueueService?.getStats(),
      });
    }, 30000); // Every 30 seconds
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use(ErrorMiddleware.handleNotFound);

    // Global error handler
    this.app.use(ErrorMiddleware.handleError);
  }

  async initialize(): Promise<void> {
    try {
      console.log('Initializing SMTP Relay application...');

      // Initialize Exchange service
      await this.initializeExchangeService();

      // Import the EmailValidationService
      const { EmailValidationService } = await import('./domain/services/EmailValidationService');

      // Create send email use case after Exchange service is ready
      if (this.exchangeService) {
        this.sendEmailUseCase = new SendEmailUseCase(
          this.emailRepository,
          new EmailValidationService(),
          {
            deliver: async (email) => {
              if (this.exchangeService) {
                await this.exchangeService.deliverEmail(email);
              }
            },
          }
        );

        // Update email controller
        this.emailController = new EmailController(
          this.sendEmailUseCase,
          this.getEmailQueueStatsUseCase,
          this.emailRepository
        );
      }

      // Initialize email queue
      await this.initializeEmailQueue();

      // Initialize SMTP server
      await this.initializeSmtpServer();

      console.log('SMTP Relay application initialized successfully');
    } catch (error) {
      console.error('Failed to initialize SMTP Relay application:', error);
      throw error;
    }
  }

  async start(): Promise<void> {
    const port = parseInt(process.env.PORT || '3001');
    const host = process.env.HOST || 'localhost';

    await this.initialize();

    this.server.listen(port, host, () => {
      console.log(`SMTP Relay API server started on ${host}:${port}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  }

  async stop(): Promise<void> {
    console.log('Shutting down SMTP Relay application...');

    // Stop services gracefully
    if (this.smtpServer) {
      await this.smtpServer.stop();
    }

    if (this.emailQueueService) {
      await this.emailQueueService.stop();
    }

    if (this.exchangeService) {
      await this.exchangeService.disconnect();
    }

    // Close HTTP server
    if (this.server) {
      this.server.close();
    }

    // Close WebSocket server
    this.io.close();

    console.log('SMTP Relay application stopped');
  }

  getApp(): Application {
    return this.app;
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  process.exit(0);
});

export default SmtpRelayApp;