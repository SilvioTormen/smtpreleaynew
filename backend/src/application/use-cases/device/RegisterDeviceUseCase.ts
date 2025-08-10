import { Device, DeviceType, DeviceStatus, DeviceRepository } from '../../../domain';
import { CreateDeviceRequestDto, DeviceResponseDto } from '../../dto';

export class RegisterDeviceUseCase {
  constructor(private readonly deviceRepository: DeviceRepository) {}

  async execute(request: CreateDeviceRequestDto): Promise<DeviceResponseDto> {
    const { name, ipAddress, macAddress, type, manufacturer, model, firmwareVersion, notes } = request;

    // Check if device already exists
    const existingDevice = await this.deviceRepository.findByIpAddress(ipAddress);
    if (existingDevice) {
      throw new Error(`Device with IP address ${ipAddress} already exists`);
    }

    // Create device entity
    const device = Device.create({
      name,
      ipAddress,
      macAddress,
      type: this.parseDeviceType(type),
      manufacturer,
      model,
      firmwareVersion,
      status: DeviceStatus.OFFLINE,
      isWhitelisted: false,
      lastSeenAt: new Date(),
      emailsSent: 0,
      emailsBlocked: 0,
      notes,
    });

    // Save device
    await this.deviceRepository.save(device);

    return this.toDto(device);
  }

  private parseDeviceType(type: string): DeviceType {
    const typeMap: Record<string, DeviceType> = {
      printer: DeviceType.PRINTER,
      scanner: DeviceType.SCANNER,
      multifunction: DeviceType.MULTIFUNCTION,
      fax: DeviceType.FAX,
      copier: DeviceType.COPIER,
      server: DeviceType.SERVER,
      workstation: DeviceType.WORKSTATION,
    };

    return typeMap[type.toLowerCase()] || DeviceType.UNKNOWN;
  }

  private toDto(device: Device): DeviceResponseDto {
    return {
      id: device.id,
      name: device.name,
      ipAddress: device.ipAddress,
      macAddress: device.macAddress,
      type: device.type,
      manufacturer: device.manufacturer,
      model: device.model,
      firmwareVersion: device.firmwareVersion,
      status: device.status,
      isWhitelisted: device.isWhitelisted,
      lastSeenAt: device.lastSeenAt.toISOString(),
      firstSeenAt: device.firstSeenAt?.toISOString(),
      emailsSent: device.emailsSent,
      emailsBlocked: device.emailsBlocked,
      authenticationMethod: device.authenticationMethod,
      notes: device.notes,
      uptimePercentage: device.getUptimePercentage(),
      createdAt: device.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt: device.updatedAt?.toISOString() ?? new Date().toISOString(),
    };
  }
}