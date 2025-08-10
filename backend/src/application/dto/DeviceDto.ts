export interface DeviceResponseDto {
  id: string;
  name: string;
  ipAddress: string;
  macAddress?: string;
  type: string;
  manufacturer?: string;
  model?: string;
  firmwareVersion?: string;
  status: string;
  isWhitelisted: boolean;
  lastSeenAt: string;
  firstSeenAt?: string;
  emailsSent: number;
  emailsBlocked: number;
  authenticationMethod?: string;
  notes?: string;
  uptimePercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDeviceRequestDto {
  name: string;
  ipAddress: string;
  macAddress?: string;
  type: string;
  manufacturer?: string;
  model?: string;
  firmwareVersion?: string;
  notes?: string;
}

export interface UpdateDeviceRequestDto {
  name?: string;
  type?: string;
  manufacturer?: string;
  model?: string;
  firmwareVersion?: string;
  notes?: string;
}

export interface DeviceCredentialsDto {
  username?: string;
  password?: string;
  certificateThumbprint?: string;
  oauthTokens?: {
    accessToken: string;
    refreshToken?: string;
    expiresAt: string;
  };
}

export interface UpdateDeviceCredentialsRequestDto {
  authenticationMethod: string;
  credentials?: DeviceCredentialsDto;
}

export interface DeviceQueryDto {
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: string;
  type?: string;
  isWhitelisted?: boolean;
  manufacturer?: string;
  lastSeenAfter?: string;
  lastSeenBefore?: string;
}

export interface DeviceListResponseDto {
  devices: DeviceResponseDto[];
  total: number;
  limit: number;
  offset: number;
}

export interface DeviceStatsDto {
  total: number;
  online: number;
  offline: number;
  whitelisted: number;
  blocked: number;
  typeDistribution: Record<string, number>;
  manufacturerDistribution: Record<string, number>;
}

export interface DeviceDiscoveryRequestDto {
  ipRange?: string;
  ports?: number[];
  timeout?: number;
}

export interface DeviceDiscoveryResponseDto {
  devices: DiscoveredDeviceDto[];
  scanDuration: number;
  scannedHosts: number;
}

export interface DiscoveredDeviceDto {
  ipAddress: string;
  macAddress?: string;
  hostname?: string;
  manufacturer?: string;
  openPorts: number[];
  deviceType?: string;
  isKnown: boolean;
}