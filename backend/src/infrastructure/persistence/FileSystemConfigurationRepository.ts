import * as fs from 'fs-extra';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { SystemConfiguration, SystemConfigurationProps, SystemConfigurationRepository, ConfigBackup } from '../../domain';

export class FileSystemConfigurationRepository implements SystemConfigurationRepository {
  private readonly filePath: string;
  private readonly backupDir: string;
  private currentConfig: SystemConfiguration | null = null;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'system_config.json');
    this.backupDir = path.join(dataDir, 'config_backups');
    this.loadData();
  }

  async findCurrent(): Promise<SystemConfiguration> {
    if (!this.currentConfig) {
      // Create default configuration if none exists
      this.currentConfig = SystemConfiguration.createDefault();
      await this.save(this.currentConfig);
    }
    return this.currentConfig;
  }

  async save(config: SystemConfiguration): Promise<void> {
    try {
      // Create backup before saving
      if (this.currentConfig) {
        await this.backup();
      }

      const configData = config.toJSON();
      await fs.ensureDir(path.dirname(this.filePath));
      await fs.writeJSON(this.filePath, configData, { spaces: 2 });
      
      this.currentConfig = config;
    } catch (error) {
      console.error('Error saving system configuration:', error);
      throw new Error('Failed to save system configuration');
    }
  }

  async backup(): Promise<string> {
    if (!this.currentConfig) {
      throw new Error('No configuration to backup');
    }

    try {
      const backupId = uuidv4();
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFileName = `config_${timestamp}_${backupId}.json`;
      const backupFilePath = path.join(this.backupDir, backupFileName);

      await fs.ensureDir(this.backupDir);

      const configData = this.currentConfig.toJSON();
      const backupData = {
        id: backupId,
        timestamp: new Date().toISOString(),
        version: configData.version,
        config: configData,
      };

      await fs.writeJSON(backupFilePath, backupData, { spaces: 2 });

      // Clean up old backups (keep only last 10)
      await this.cleanupOldBackups();

      return backupId;
    } catch (error) {
      console.error('Error creating configuration backup:', error);
      throw new Error('Failed to create configuration backup');
    }
  }

  async restore(backupId: string): Promise<void> {
    try {
      const backups = await this.listBackups();
      const backup = backups.find(b => b.id === backupId);
      
      if (!backup) {
        throw new Error(`Backup ${backupId} not found`);
      }

      const backupFiles = await fs.readdir(this.backupDir);
      const backupFile = backupFiles.find(f => f.includes(backupId));
      
      if (!backupFile) {
        throw new Error(`Backup file for ${backupId} not found`);
      }

      const backupFilePath = path.join(this.backupDir, backupFile);
      const backupData = await fs.readJSON(backupFilePath);
      
      if (!backupData.config) {
        throw new Error('Invalid backup file format');
      }

      const restoredConfig = SystemConfiguration.fromPersistence(backupData.config);
      await this.save(restoredConfig);
    } catch (error) {
      console.error('Error restoring configuration backup:', error);
      throw new Error(`Failed to restore configuration backup: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async listBackups(): Promise<ConfigBackup[]> {
    try {
      await fs.ensureDir(this.backupDir);
      const backupFiles = await fs.readdir(this.backupDir);
      const backups: ConfigBackup[] = [];

      for (const file of backupFiles) {
        if (!file.endsWith('.json')) continue;

        try {
          const filePath = path.join(this.backupDir, file);
          const fileStats = await fs.stat(filePath);
          const backupData = await fs.readJSON(filePath);

          backups.push({
            id: backupData.id,
            version: backupData.version,
            createdAt: new Date(backupData.timestamp),
            description: backupData.description,
            size: fileStats.size,
          });
        } catch (error) {
          console.warn(`Error reading backup file ${file}:`, error);
        }
      }

      // Sort by creation date, newest first
      backups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      return backups;
    } catch (error) {
      console.error('Error listing configuration backups:', error);
      return [];
    }
  }

  async deleteBackup(backupId: string): Promise<void> {
    try {
      const backupFiles = await fs.readdir(this.backupDir);
      const backupFile = backupFiles.find(f => f.includes(backupId));
      
      if (!backupFile) {
        throw new Error(`Backup ${backupId} not found`);
      }

      const backupFilePath = path.join(this.backupDir, backupFile);
      await fs.remove(backupFilePath);
    } catch (error) {
      console.error('Error deleting configuration backup:', error);
      throw new Error(`Failed to delete configuration backup: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async loadData(): Promise<void> {
    try {
      if (await fs.pathExists(this.filePath)) {
        const configData = await fs.readJSON(this.filePath);
        this.currentConfig = SystemConfiguration.fromPersistence(configData);
      }
    } catch (error) {
      console.error('Error loading system configuration:', error);
      // Will use default configuration
      this.currentConfig = null;
    }
  }

  private async cleanupOldBackups(): Promise<void> {
    try {
      const backups = await this.listBackups();
      
      // Keep only the 10 most recent backups
      const maxBackups = 10;
      if (backups.length > maxBackups) {
        const backupsToDelete = backups.slice(maxBackups);
        
        for (const backup of backupsToDelete) {
          try {
            await this.deleteBackup(backup.id);
          } catch (error) {
            console.warn(`Failed to delete old backup ${backup.id}:`, error);
          }
        }
      }
    } catch (error) {
      console.warn('Error cleaning up old backups:', error);
    }
  }
}