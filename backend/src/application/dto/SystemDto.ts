export interface SystemConfigurationResponseDto {
  id: string;
  smtpSettings: SmtpSettingsDto;
  exchangeSettings: ExchangeSettingsDto;
  securitySettings: SecuritySettingsDto;
  queueSettings: QueueSettingsDto;
  monitoringSettings: MonitoringSettingsDto;
  certificateSettings: CertificateSettingsDto;
  version: string;
  createdAt: string;
  updatedAt: string;
}

export interface SmtpSettingsDto {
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

export interface ExchangeSettingsDto {
  enabled: boolean;
  clientId?: string; // Masked in response
  tenantId: string;
  fromAddress: string;
  smtpHost: string;
  smtpPort: number;
  useOAuth: boolean;
  tokenRefreshInterval: number;
  maxRetries: number;
}

export interface SecuritySettingsDto {
  ipWhitelist: string[];
  rateLimitEnabled: boolean;
  rateLimitWindow: number;
  rateLimitMax: number;
  csrfEnabled: boolean;
  sessionTimeout: number;
  passwordPolicy: PasswordPolicyDto;
  auditLogEnabled: boolean;
  encryptionEnabled: boolean;
}

export interface PasswordPolicyDto {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  maxAge: number;
  historyLength: number;
}

export interface QueueSettingsDto {
  enabled: boolean;
  maxRetries: number;
  retryDelay: number;
  processInterval: number;
  maxConcurrent: number;
  deadLetterEnabled: boolean;
  archiveEnabled: boolean;
  archiveAfterDays: number;
}

export interface MonitoringSettingsDto {
  metricsEnabled: boolean;
  healthCheckEnabled: boolean;
  healthCheckInterval: number;
  alertingEnabled: boolean;
  alertThresholds: AlertThresholdsDto;
  retentionDays: number;
}

export interface AlertThresholdsDto {
  emailQueueSize: number;
  errorRate: number;
  responseTime: number;
  diskUsage: number;
  memoryUsage: number;
}

export interface CertificateSettingsDto {
  tlsEnabled: boolean;
  keyPath?: string;
  certPath?: string;
  caPath?: string;
  autoRenewal: boolean;
  expirationWarningDays: number;
  certificateExpiry?: string;
  certificateIssuer?: string;
}

export interface UpdateSystemConfigurationRequestDto {
  smtpSettings?: Partial<SmtpSettingsDto>;
  exchangeSettings?: Partial<ExchangeSettingsUpdateDto>;
  securitySettings?: Partial<SecuritySettingsDto>;
  queueSettings?: Partial<QueueSettingsDto>;
  monitoringSettings?: Partial<MonitoringSettingsDto>;
  certificateSettings?: Partial<CertificateSettingsDto>;
}

export interface ExchangeSettingsUpdateDto {
  enabled?: boolean;
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
  fromAddress?: string;
  smtpHost?: string;
  smtpPort?: number;
  useOAuth?: boolean;
  tokenRefreshInterval?: number;
  maxRetries?: number;
}

export interface SystemHealthDto {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  version: string;
  services: ServiceHealthDto[];
  metrics: SystemMetricsDto;
  issues: HealthIssueDto[];
}

export interface ServiceHealthDto {
  name: string;
  status: 'healthy' | 'unhealthy' | 'unknown';
  lastCheck: string;
  responseTime?: number;
  message?: string;
}

export interface SystemMetricsDto {
  cpu: {
    usage: number;
    loadAverage: number[];
  };
  memory: {
    total: number;
    used: number;
    available: number;
    usage: number;
  };
  disk: {
    total: number;
    used: number;
    available: number;
    usage: number;
  };
  network: {
    bytesIn: number;
    bytesOut: number;
    packetsIn: number;
    packetsOut: number;
  };
}

export interface HealthIssueDto {
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  service?: string;
  timestamp: string;
}

export interface SystemStatsDto {
  totalEmails: number;
  deliveredEmails: number;
  failedEmails: number;
  queuedEmails: number;
  totalDevices: number;
  activeDevices: number;
  whitelistedDevices: number;
  deliveryRate: number;
  averageDeliveryTime: number;
  uptime: number;
  lastBackup?: string;
}

export interface BackupDto {
  id: string;
  version: string;
  createdAt: string;
  description?: string;
  size: number;
}

export interface CreateBackupRequestDto {
  description?: string;
}

export interface RestoreBackupRequestDto {
  backupId: string;
  confirm: boolean;
}

export interface CertificateInfoDto {
  subject: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  serialNumber: string;
  fingerprint: string;
  isValid: boolean;
  daysUntilExpiry: number;
}

export interface UploadCertificateRequestDto {
  type: 'key' | 'cert' | 'ca';
  file: Express.Multer.File;
  passphrase?: string;
}