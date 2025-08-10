import { v4 as uuidv4 } from 'uuid';

export interface SystemConfigurationProps {
  id?: string;
  smtpSettings: SmtpSettings;
  exchangeSettings: ExchangeSettings;
  securitySettings: SecuritySettings;
  queueSettings: QueueSettings;
  monitoringSettings: MonitoringSettings;
  certificateSettings: CertificateSettings;
  version: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface SmtpSettings {
  enabled: boolean;
  ports: number[];
  hostBindings: string[];
  maxConnections: number;
  maxMessageSize: number;
  authRequired: boolean;
  tlsRequired: boolean;
  banner: string;
  timeout: number;
}

export interface ExchangeSettings {
  enabled: boolean;
  clientId: string;
  tenantId: string;
  fromAddress: string;
  smtpHost: string;
  smtpPort: number;
  useOAuth: boolean;
  tokenRefreshInterval: number;
  maxRetries: number;
}

export interface SecuritySettings {
  ipWhitelist: string[];
  rateLimitEnabled: boolean;
  rateLimitWindow: number;
  rateLimitMax: number;
  csrfEnabled: boolean;
  sessionTimeout: number;
  passwordPolicy: PasswordPolicy;
  auditLogEnabled: boolean;
  encryptionEnabled: boolean;
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  maxAge: number;
  historyLength: number;
}

export interface QueueSettings {
  enabled: boolean;
  maxRetries: number;
  retryDelay: number;
  processInterval: number;
  maxConcurrent: number;
  deadLetterEnabled: boolean;
  archiveEnabled: boolean;
  archiveAfterDays: number;
}

export interface MonitoringSettings {
  metricsEnabled: boolean;
  healthCheckEnabled: boolean;
  healthCheckInterval: number;
  alertingEnabled: boolean;
  alertThresholds: AlertThresholds;
  retentionDays: number;
}

export interface AlertThresholds {
  emailQueueSize: number;
  errorRate: number;
  responseTime: number;
  diskUsage: number;
  memoryUsage: number;
}

export interface CertificateSettings {
  tlsEnabled: boolean;
  keyPath?: string;
  certPath?: string;
  caPath?: string;
  passphrase?: string;
  autoRenewal: boolean;
  expirationWarningDays: number;
}

export class SystemConfiguration {
  private constructor(private readonly props: SystemConfigurationProps) {}

  static create(
    props: Omit<SystemConfigurationProps, 'id' | 'createdAt' | 'updatedAt'>
  ): SystemConfiguration {
    return new SystemConfiguration({
      ...props,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static fromPersistence(props: SystemConfigurationProps): SystemConfiguration {
    return new SystemConfiguration(props);
  }

  static createDefault(): SystemConfiguration {
    return SystemConfiguration.create({
      version: '2.0.0',
      smtpSettings: {
        enabled: true,
        ports: [25, 587, 465],
        hostBindings: ['0.0.0.0'],
        maxConnections: 100,
        maxMessageSize: 25 * 1024 * 1024, // 25MB
        authRequired: false,
        tlsRequired: false,
        banner: 'SMTP Relay Server Ready',
        timeout: 30000,
      },
      exchangeSettings: {
        enabled: false,
        clientId: '',
        tenantId: '',
        fromAddress: '',
        smtpHost: 'smtp.office365.com',
        smtpPort: 587,
        useOAuth: true,
        tokenRefreshInterval: 3600,
        maxRetries: 3,
      },
      securitySettings: {
        ipWhitelist: [],
        rateLimitEnabled: true,
        rateLimitWindow: 900000, // 15 minutes
        rateLimitMax: 100,
        csrfEnabled: true,
        sessionTimeout: 86400000, // 24 hours
        passwordPolicy: {
          minLength: 8,
          requireUppercase: true,
          requireLowercase: true,
          requireNumbers: true,
          requireSymbols: false,
          maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days
          historyLength: 5,
        },
        auditLogEnabled: true,
        encryptionEnabled: true,
      },
      queueSettings: {
        enabled: true,
        maxRetries: 3,
        retryDelay: 60000, // 1 minute
        processInterval: 5000, // 5 seconds
        maxConcurrent: 10,
        deadLetterEnabled: true,
        archiveEnabled: true,
        archiveAfterDays: 30,
      },
      monitoringSettings: {
        metricsEnabled: true,
        healthCheckEnabled: true,
        healthCheckInterval: 30000, // 30 seconds
        alertingEnabled: true,
        alertThresholds: {
          emailQueueSize: 1000,
          errorRate: 5, // 5%
          responseTime: 5000, // 5 seconds
          diskUsage: 80, // 80%
          memoryUsage: 80, // 80%
        },
        retentionDays: 30,
      },
      certificateSettings: {
        tlsEnabled: false,
        autoRenewal: false,
        expirationWarningDays: 30,
      },
    });
  }

  get id(): string {
    return this.props.id!;
  }

  get smtpSettings(): SmtpSettings {
    return { ...this.props.smtpSettings };
  }

  get exchangeSettings(): ExchangeSettings {
    return { ...this.props.exchangeSettings };
  }

  get securitySettings(): SecuritySettings {
    return { ...this.props.securitySettings };
  }

  get queueSettings(): QueueSettings {
    return { ...this.props.queueSettings };
  }

  get monitoringSettings(): MonitoringSettings {
    return { ...this.props.monitoringSettings };
  }

  get certificateSettings(): CertificateSettings {
    return { ...this.props.certificateSettings };
  }

  get version(): string {
    return this.props.version;
  }

  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }

  updateSmtpSettings(settings: Partial<SmtpSettings>): void {
    this.props.smtpSettings = { ...this.props.smtpSettings, ...settings };
    this.props.updatedAt = new Date();
  }

  updateExchangeSettings(settings: Partial<ExchangeSettings>): void {
    this.props.exchangeSettings = { ...this.props.exchangeSettings, ...settings };
    this.props.updatedAt = new Date();
  }

  updateSecuritySettings(settings: Partial<SecuritySettings>): void {
    this.props.securitySettings = { ...this.props.securitySettings, ...settings };
    this.props.updatedAt = new Date();
  }

  updateQueueSettings(settings: Partial<QueueSettings>): void {
    this.props.queueSettings = { ...this.props.queueSettings, ...settings };
    this.props.updatedAt = new Date();
  }

  updateMonitoringSettings(settings: Partial<MonitoringSettings>): void {
    this.props.monitoringSettings = { ...this.props.monitoringSettings, ...settings };
    this.props.updatedAt = new Date();
  }

  updateCertificateSettings(settings: Partial<CertificateSettings>): void {
    this.props.certificateSettings = { ...this.props.certificateSettings, ...settings };
    this.props.updatedAt = new Date();
  }

  addToIpWhitelist(ipAddress: string): void {
    if (!this.props.securitySettings.ipWhitelist.includes(ipAddress)) {
      this.props.securitySettings.ipWhitelist.push(ipAddress);
      this.props.updatedAt = new Date();
    }
  }

  removeFromIpWhitelist(ipAddress: string): void {
    const index = this.props.securitySettings.ipWhitelist.indexOf(ipAddress);
    if (index > -1) {
      this.props.securitySettings.ipWhitelist.splice(index, 1);
      this.props.updatedAt = new Date();
    }
  }

  isIpWhitelisted(ipAddress: string): boolean {
    return (
      this.props.securitySettings.ipWhitelist.length === 0 ||
      this.props.securitySettings.ipWhitelist.includes(ipAddress)
    );
  }

  enableSmtp(): void {
    this.props.smtpSettings.enabled = true;
    this.props.updatedAt = new Date();
  }

  disableSmtp(): void {
    this.props.smtpSettings.enabled = false;
    this.props.updatedAt = new Date();
  }

  enableExchange(): void {
    this.props.exchangeSettings.enabled = true;
    this.props.updatedAt = new Date();
  }

  disableExchange(): void {
    this.props.exchangeSettings.enabled = false;
    this.props.updatedAt = new Date();
  }

  enableTls(keyPath: string, certPath: string, passphrase?: string): void {
    this.props.certificateSettings.tlsEnabled = true;
    this.props.certificateSettings.keyPath = keyPath;
    this.props.certificateSettings.certPath = certPath;
    this.props.certificateSettings.passphrase = passphrase;
    this.props.updatedAt = new Date();
  }

  disableTls(): void {
    this.props.certificateSettings.tlsEnabled = false;
    this.props.updatedAt = new Date();
  }

  validate(): string[] {
    const errors: string[] = [];

    if (this.props.smtpSettings.enabled) {
      if (this.props.smtpSettings.ports.length === 0) {
        errors.push('At least one SMTP port must be configured');
      }
      if (this.props.smtpSettings.maxConnections <= 0) {
        errors.push('Max connections must be greater than 0');
      }
      if (this.props.smtpSettings.maxMessageSize <= 0) {
        errors.push('Max message size must be greater than 0');
      }
    }

    if (this.props.exchangeSettings.enabled) {
      if (!this.props.exchangeSettings.clientId.trim()) {
        errors.push('Exchange client ID is required');
      }
      if (!this.props.exchangeSettings.tenantId.trim()) {
        errors.push('Exchange tenant ID is required');
      }
      if (!this.props.exchangeSettings.fromAddress.trim()) {
        errors.push('Exchange from address is required');
      }
    }

    if (this.props.certificateSettings.tlsEnabled) {
      if (!this.props.certificateSettings.keyPath?.trim()) {
        errors.push('TLS key path is required when TLS is enabled');
      }
      if (!this.props.certificateSettings.certPath?.trim()) {
        errors.push('TLS certificate path is required when TLS is enabled');
      }
    }

    return errors;
  }

  toJSON(): SystemConfigurationProps {
    return { ...this.props };
  }
}