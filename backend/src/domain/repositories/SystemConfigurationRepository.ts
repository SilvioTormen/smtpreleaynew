import { SystemConfiguration } from '../entities/SystemConfiguration';

export interface SystemConfigurationRepository {
  findCurrent(): Promise<SystemConfiguration>;
  save(config: SystemConfiguration): Promise<void>;
  backup(): Promise<string>; // Returns backup ID
  restore(backupId: string): Promise<void>;
  listBackups(): Promise<ConfigBackup[]>;
  deleteBackup(backupId: string): Promise<void>;
}

export interface ConfigBackup {
  id: string;
  version: string;
  createdAt: Date;
  description?: string;
  size: number;
}