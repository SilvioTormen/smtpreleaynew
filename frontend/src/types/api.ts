// Base API types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface ErrorResponse {
  error: string;
  code: string;
  details?: Array<{
    field: string;
    message: string;
    value: string;
  }>;
}

// Authentication types
export interface LoginRequest {
  username: string;
  password: string;
  totpToken?: string;
  fido2Response?: object;
}

export interface LoginSuccess {
  success: true;
  user: UserProfile;
}

export interface MFARequired {
  requiresTwoFactor: true;
  mfaMethods: Array<'totp' | 'fido2'>;
  hasFIDO2: boolean;
  hasTOTP: boolean;
  message: string;
}

export type LoginResponse = LoginSuccess | MFARequired;

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  permissions: string[];
  twoFactorEnabled: boolean;
}

// MFA types
export interface MFAStatus {
  totp: {
    enabled: boolean;
    configured: boolean;
  };
  fido2: {
    enabled: boolean;
    devices: FIDO2Device[];
  };
  backup: {
    enabled: boolean;
    remaining: number;
  };
  enforced: boolean;
  lastVerified: string | null;
}

export interface TOTPSetup {
  secret: string;
  qrCode: string;
  manualEntryKey: string;
  uri: string;
  instructions: {
    microsoft: string[];
    google: string[];
  };
}

export interface FIDO2Device {
  id: string;
  name: string;
  createdAt: string;
  lastUsed: string | null;
}

// Device types
export interface Device {
  id: string;
  name: string;
  ip: string;
  type: 'printer' | 'scanner' | 'nas' | 'camera' | 'application' | 'other';
  status: 'active' | 'inactive' | 'error';
  lastSeen: string | null;
  emailsSent: number;
  auth: 'none' | 'basic' | 'ntlm';
  port: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceCreate {
  name: string;
  ip: string;
  type: Device['type'];
  auth?: Device['auth'];
  port?: number;
  description?: string;
}

export interface DeviceStats {
  deviceId: string;
  totalEmails: number;
  successRate: number;
  avgResponseTime: number;
  lastHour: number;
  lastDay: number;
  lastWeek: number;
}

// Queue types
export interface QueueItem {
  id: string;
  messageId: string;
  from: string;
  to: string;
  subject: string;
  size: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  attempts: number;
  queuedAt: string;
  processedAt: string | null;
  nextRetry: string | null;
  error: string | null;
}

export interface QueueStats {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  lastHour: number;
  lastDay: number;
  avgProcessingTime: number;
  successRate: number;
}

export interface QueueData {
  items: QueueItem[];
  stats: QueueStats;
  status: 'running' | 'paused';
}

// Dashboard types
export interface DashboardStats {
  overview: {
    status: 'operational' | 'degraded' | 'down';
    uptime: number;
    timestamp: string;
  };
  mail: {
    sent_today: number;
    sent_week: number;
    sent_month: number;
    success_rate: number;
    average_processing_time: number;
  };
  queue: {
    pending: number;
    processing: number;
    failed: number;
    retry_queue: number;
  };
  connections: {
    active: number;
    peak_today: number;
    total_today: number;
  };
  errors: {
    auth_failures: number;
    relay_failures: number;
    error_rate: number;
  };
  performance: {
    cpu_usage: number;
    memory_usage: number;
    disk_usage: number;
  };
}

export interface TimeSeriesData {
  period: string;
  metric: string;
  points: Array<{
    timestamp: string;
    value: number;
  }>;
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'critical';
  services: {
    smtp_server: 'healthy' | 'warning' | 'critical';
    exchange_connection: 'healthy' | 'warning' | 'critical';
    redis_connection: 'healthy' | 'warning' | 'critical';
    disk_space: 'healthy' | 'warning' | 'critical';
    memory: 'healthy' | 'warning' | 'critical';
    cpu: 'healthy' | 'warning' | 'critical';
  };
  timestamp: string;
}

export interface SystemAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  type: string;
  message: string;
  device: string | null;
  metric: string | null;
  value: number | null;
  threshold: number | null;
  timestamp: string;
  read: boolean;
}

// User types
export interface User {
  id: string;
  username: string;
  role: 'admin' | 'operator' | 'viewer';
  permissions: string[];
  twoFactorEnabled: boolean;
  createdAt: string;
  lastLogin: string | null;
  failedAttempts: number;
  isLocked: boolean;
}

export interface UserCreate {
  username: string;
  password: string;
  role: User['role'];
  permissions?: string[];
}

export interface UserUpdate {
  role?: User['role'];
  permissions?: string[];
  resetPassword?: boolean;
  newPassword?: string;
  unlockAccount?: boolean;
}

// Analytics types
export interface EmailFlowData {
  nodes: Array<{
    id: string;
    name: string;
    type: 'device' | 'relay' | 'exchange' | 'destination';
    value: number;
  }>;
  links: Array<{
    source: string;
    target: string;
    value: number;
  }>;
}

export interface GeoDistributionData {
  country: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
  subnet: string | null;
  vlan: string | null;
  ip: string;
  count: number;
  successRate: number;
  avgSize: string;
  avgDeliveryTime: string;
  topRecipients: string[] | null;
  deviceCount: number | null;
}

export interface TimeSeriesAnalytics {
  emailVolume: Array<{ timestamp: string; value: number }>;
  deliveryRate: Array<{ timestamp: string; value: number }>;
  errorRate: Array<{ timestamp: string; value: number }>;
  avgProcessingTime: Array<{ timestamp: string; value: number }>;
  queueDepth: Array<{ timestamp: string; value: number }>;
}

export interface DeviceHealthData {
  devices: Array<{
    id: string;
    name: string;
    type: string;
    status: 'online' | 'offline' | 'warning' | 'error';
    ip: string;
    port: number;
    lastSeen: string;
    emailsSent: number;
    responseTime: number | null;
    isActive: boolean;
    trend: 'up' | 'down';
    lastError: string | null;
    metrics: {
      cpu: number;
      memory: number;
      queueDepth: number;
      successRate: number;
    } | null;
  }>;
  summary: {
    total: number;
    online: number;
    offline: number;
    warning: number;
    error: number;
    totalEmails: number;
    avgResponseTime: number;
  };
}

// Security types
export interface IPWhitelist {
  enabled: boolean;
  addresses: Array<{
    ip: string;
    description: string;
    createdAt: string;
  }>;
}

export interface IPWhitelistUpdate {
  enabled: boolean;
  addresses: Array<{
    ip: string;
    description: string;
  }>;
}

// Exchange types
export interface ExchangeStatus {
  hasConfig: boolean;
  hasTokens: boolean;
  accounts: object[];
  defaultAccount: object | null;
  statistics: object;
  exchangeConfig: object | null;
  authMethod: string | null;
  apiMethod: string | null;
  isConfigured: boolean;
  applications: object[];
  tenantId: string | null;
  clientId: string | null;
}

export interface ExchangeConfig {
  exchange_online: {
    auth: {
      client_id: string;
      tenant_id: string;
      client_secret: string;
      method: string;
    };
    api_method: string;
    app_name: string;
  };
}