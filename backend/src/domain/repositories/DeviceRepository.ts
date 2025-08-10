import { Device, DeviceType, DeviceStatus } from '../entities/Device';

export interface DeviceRepository {
  findById(id: string): Promise<Device | null>;
  findByIpAddress(ipAddress: string): Promise<Device | null>;
  findByMacAddress(macAddress: string): Promise<Device | null>;
  findAll(): Promise<Device[]>;
  findByStatus(status: DeviceStatus): Promise<Device[]>;
  findWhitelisted(): Promise<Device[]>;
  save(device: Device): Promise<void>;
  delete(id: string): Promise<void>;
  exists(ipAddress: string): Promise<boolean>;
}

export interface DeviceQueryOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'name' | 'ipAddress' | 'type' | 'status' | 'lastSeenAt' | 'emailsSent';
  sortOrder?: 'asc' | 'desc';
  status?: DeviceStatus;
  type?: DeviceType;
  isWhitelisted?: boolean;
  manufacturer?: string;
  lastSeenAfter?: Date;
  lastSeenBefore?: Date;
}

export interface DeviceRepositoryExtended extends DeviceRepository {
  findWithOptions(options: DeviceQueryOptions): Promise<{
    devices: Device[];
    total: number;
  }>;
  findOnlineDevices(): Promise<Device[]>;
  findOfflineDevices(): Promise<Device[]>;
  findRecentlyActive(hours: number): Promise<Device[]>;
  countByType(): Promise<Record<DeviceType, number>>;
  countByStatus(): Promise<Record<DeviceStatus, number>>;
  countByManufacturer(): Promise<Record<string, number>>;
  getTopEmailSenders(limit?: number): Promise<Device[]>;
  updateLastSeen(ipAddress: string): Promise<void>;
}