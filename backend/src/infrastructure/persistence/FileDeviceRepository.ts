import * as fs from 'fs-extra';
import * as path from 'path';
import { Device, DeviceProps, DeviceType, DeviceStatus, DeviceRepository, DeviceRepositoryExtended, DeviceQueryOptions } from '../../domain';

export class FileDeviceRepository implements DeviceRepositoryExtended {
  private readonly filePath: string;
  private devices: Map<string, DeviceProps> = new Map();
  private ipIndex: Map<string, string> = new Map();
  private macIndex: Map<string, string> = new Map();
  private statusIndex: Map<DeviceStatus, Set<string>> = new Map();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'devices.json');
    this.initializeIndices();
    this.loadData();
  }

  async findById(id: string): Promise<Device | null> {
    const deviceData = this.devices.get(id);
    return deviceData ? Device.fromPersistence(deviceData) : null;
  }

  async findByIpAddress(ipAddress: string): Promise<Device | null> {
    const deviceId = this.ipIndex.get(ipAddress);
    return deviceId ? this.findById(deviceId) : null;
  }

  async findByMacAddress(macAddress: string): Promise<Device | null> {
    const deviceId = this.macIndex.get(macAddress.toLowerCase());
    return deviceId ? this.findById(deviceId) : null;
  }

  async findAll(): Promise<Device[]> {
    const devices: Device[] = [];
    for (const deviceData of this.devices.values()) {
      devices.push(Device.fromPersistence(deviceData));
    }
    return devices;
  }

  async findByStatus(status: DeviceStatus): Promise<Device[]> {
    const deviceIds = this.statusIndex.get(status) || new Set();
    const devices: Device[] = [];
    
    for (const id of deviceIds) {
      const device = await this.findById(id);
      if (device) {
        devices.push(device);
      }
    }
    
    return devices;
  }

  async findWhitelisted(): Promise<Device[]> {
    const devices = await this.findAll();
    return devices.filter(device => device.isWhitelisted);
  }

  async findWithOptions(options: DeviceQueryOptions): Promise<{ devices: Device[]; total: number }> {
    let devices = await this.findAll();
    const total = devices.length;

    // Apply filters
    if (options.status) {
      const status = options.status as DeviceStatus;
      devices = devices.filter(device => device.status === status);
    }

    if (options.type) {
      const type = options.type as DeviceType;
      devices = devices.filter(device => device.type === type);
    }

    if (options.isWhitelisted !== undefined) {
      devices = devices.filter(device => device.isWhitelisted === options.isWhitelisted);
    }

    if (options.manufacturer) {
      devices = devices.filter(device => 
        device.manufacturer?.toLowerCase().includes(options.manufacturer!.toLowerCase())
      );
    }

    if (options.lastSeenAfter) {
      const afterDate = new Date(options.lastSeenAfter);
      devices = devices.filter(device => device.lastSeenAt >= afterDate);
    }

    if (options.lastSeenBefore) {
      const beforeDate = new Date(options.lastSeenBefore);
      devices = devices.filter(device => device.lastSeenAt <= beforeDate);
    }

    // Sort
    if (options.sortBy) {
      devices.sort((a, b) => {
        let aValue: any, bValue: any;

        switch (options.sortBy) {
          case 'name':
            aValue = a.name;
            bValue = b.name;
            break;
          case 'ipAddress':
            aValue = a.ipAddress;
            bValue = b.ipAddress;
            break;
          case 'type':
            aValue = a.type;
            bValue = b.type;
            break;
          case 'status':
            aValue = a.status;
            bValue = b.status;
            break;
          case 'lastSeenAt':
            aValue = a.lastSeenAt;
            bValue = b.lastSeenAt;
            break;
          case 'emailsSent':
            aValue = a.emailsSent;
            bValue = b.emailsSent;
            break;
          default:
            return 0;
        }

        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;

        if (aValue < bValue) return options.sortOrder === 'desc' ? 1 : -1;
        if (aValue > bValue) return options.sortOrder === 'desc' ? -1 : 1;
        return 0;
      });
    }

    // Paginate
    const offset = options.offset || 0;
    const limit = options.limit || devices.length;
    devices = devices.slice(offset, offset + limit);

    return { devices, total };
  }

  async findOnlineDevices(): Promise<Device[]> {
    const devices = await this.findAll();
    return devices.filter(device => device.isOnline());
  }

  async findOfflineDevices(): Promise<Device[]> {
    const devices = await this.findAll();
    return devices.filter(device => !device.isOnline());
  }

  async findRecentlyActive(hours: number): Promise<Device[]> {
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    const devices = await this.findAll();
    return devices.filter(device => device.lastSeenAt >= cutoffTime);
  }

  async countByType(): Promise<Record<DeviceType, number>> {
    const devices = await this.findAll();
    const counts = {} as Record<DeviceType, number>;
    
    for (const type of Object.values(DeviceType)) {
      counts[type] = 0;
    }
    
    for (const device of devices) {
      counts[device.type]++;
    }
    
    return counts;
  }

  async countByStatus(): Promise<Record<DeviceStatus, number>> {
    const counts = {} as Record<DeviceStatus, number>;
    
    for (const [status, ids] of this.statusIndex.entries()) {
      counts[status] = ids.size;
    }
    
    return counts;
  }

  async countByManufacturer(): Promise<Record<string, number>> {
    const devices = await this.findAll();
    const counts: Record<string, number> = {};
    
    for (const device of devices) {
      if (device.manufacturer) {
        const manufacturer = device.manufacturer;
        counts[manufacturer] = (counts[manufacturer] || 0) + 1;
      }
    }
    
    return counts;
  }

  async getTopEmailSenders(limit = 10): Promise<Device[]> {
    const devices = await this.findAll();
    
    devices.sort((a, b) => b.emailsSent - a.emailsSent);
    
    return devices.slice(0, limit);
  }

  async updateLastSeen(ipAddress: string): Promise<void> {
    const device = await this.findByIpAddress(ipAddress);
    if (device) {
      device.recordActivity();
      await this.save(device);
    }
  }

  async save(device: Device): Promise<void> {
    const deviceData = device.toJSON();
    const existingData = this.devices.get(device.id);

    // Update IP index
    if (existingData && existingData.ipAddress !== device.ipAddress) {
      this.ipIndex.delete(existingData.ipAddress);
    }
    this.ipIndex.set(device.ipAddress, device.id);

    // Update MAC index
    if (device.macAddress) {
      if (existingData?.macAddress && existingData.macAddress !== device.macAddress) {
        this.macIndex.delete(existingData.macAddress.toLowerCase());
      }
      this.macIndex.set(device.macAddress.toLowerCase(), device.id);
    }

    // Update status index
    if (existingData) {
      const oldStatus = existingData.status as DeviceStatus;
      this.statusIndex.get(oldStatus)?.delete(device.id);
    }

    if (!this.statusIndex.has(device.status)) {
      this.statusIndex.set(device.status, new Set());
    }
    this.statusIndex.get(device.status)!.add(device.id);

    this.devices.set(device.id, deviceData);
    await this.saveData();
  }

  async delete(id: string): Promise<void> {
    const deviceData = this.devices.get(id);
    if (deviceData) {
      // Remove from indices
      this.ipIndex.delete(deviceData.ipAddress);
      if (deviceData.macAddress) {
        this.macIndex.delete(deviceData.macAddress.toLowerCase());
      }
      
      const status = deviceData.status as DeviceStatus;
      this.statusIndex.get(status)?.delete(id);

      this.devices.delete(id);
      await this.saveData();
    }
  }

  async exists(ipAddress: string): Promise<boolean> {
    return this.ipIndex.has(ipAddress);
  }

  private initializeIndices(): void {
    for (const status of Object.values(DeviceStatus)) {
      this.statusIndex.set(status, new Set());
    }
  }

  private async loadData(): Promise<void> {
    try {
      if (await fs.pathExists(this.filePath)) {
        const data = await fs.readJSON(this.filePath);
        this.devices.clear();
        this.ipIndex.clear();
        this.macIndex.clear();
        this.initializeIndices();

        for (const deviceData of data) {
          this.devices.set(deviceData.id, deviceData);
          this.ipIndex.set(deviceData.ipAddress, deviceData.id);
          
          if (deviceData.macAddress) {
            this.macIndex.set(deviceData.macAddress.toLowerCase(), deviceData.id);
          }
          
          const status = deviceData.status as DeviceStatus;
          if (!this.statusIndex.has(status)) {
            this.statusIndex.set(status, new Set());
          }
          this.statusIndex.get(status)!.add(deviceData.id);
        }
      }
    } catch (error) {
      console.error('Error loading device data:', error);
      this.devices.clear();
      this.ipIndex.clear();
      this.macIndex.clear();
      this.initializeIndices();
    }
  }

  private async saveData(): Promise<void> {
    try {
      await fs.ensureDir(path.dirname(this.filePath));
      const data = Array.from(this.devices.values());
      await fs.writeJSON(this.filePath, data, { spaces: 2 });
    } catch (error) {
      console.error('Error saving device data:', error);
      throw new Error('Failed to save device data');
    }
  }
}