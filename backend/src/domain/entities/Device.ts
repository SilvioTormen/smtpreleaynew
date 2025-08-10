import { v4 as uuidv4 } from 'uuid';

export interface DeviceProps {
  id?: string;
  name: string;
  ipAddress: string;
  macAddress?: string;
  type: DeviceType;
  manufacturer?: string;
  model?: string;
  firmwareVersion?: string;
  status: DeviceStatus;
  isWhitelisted: boolean;
  lastSeenAt: Date;
  firstSeenAt?: Date;
  emailsSent: number;
  emailsBlocked: number;
  authenticationMethod?: AuthenticationMethod;
  credentials?: DeviceCredentials;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export enum DeviceType {
  PRINTER = 'printer',
  SCANNER = 'scanner',
  MULTIFUNCTION = 'multifunction',
  FAX = 'fax',
  COPIER = 'copier',
  SERVER = 'server',
  WORKSTATION = 'workstation',
  UNKNOWN = 'unknown',
}

export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  BLOCKED = 'blocked',
  WHITELISTED = 'whitelisted',
  UNKNOWN = 'unknown',
}

export enum AuthenticationMethod {
  NONE = 'none',
  BASIC = 'basic',
  DIGEST = 'digest',
  OAUTH = 'oauth',
  CERTIFICATE = 'certificate',
}

export interface DeviceCredentials {
  username?: string;
  passwordHash?: string;
  certificateThumbprint?: string;
  oauthTokens?: {
    accessToken: string;
    refreshToken?: string;
    expiresAt: Date;
  };
}

export class Device {
  private constructor(private readonly props: DeviceProps) {}

  static create(
    props: Omit<DeviceProps, 'id' | 'createdAt' | 'updatedAt' | 'firstSeenAt'>
  ): Device {
    return new Device({
      ...props,
      id: uuidv4(),
      firstSeenAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static fromPersistence(props: DeviceProps): Device {
    return new Device(props);
  }

  get id(): string {
    return this.props.id!;
  }

  get name(): string {
    return this.props.name;
  }

  get ipAddress(): string {
    return this.props.ipAddress;
  }

  get macAddress(): string | undefined {
    return this.props.macAddress;
  }

  get type(): DeviceType {
    return this.props.type;
  }

  get manufacturer(): string | undefined {
    return this.props.manufacturer;
  }

  get model(): string | undefined {
    return this.props.model;
  }

  get firmwareVersion(): string | undefined {
    return this.props.firmwareVersion;
  }

  get status(): DeviceStatus {
    return this.props.status;
  }

  get isWhitelisted(): boolean {
    return this.props.isWhitelisted;
  }

  get lastSeenAt(): Date {
    return this.props.lastSeenAt;
  }

  get firstSeenAt(): Date | undefined {
    return this.props.firstSeenAt;
  }

  get emailsSent(): number {
    return this.props.emailsSent;
  }

  get emailsBlocked(): number {
    return this.props.emailsBlocked;
  }

  get authenticationMethod(): AuthenticationMethod | undefined {
    return this.props.authenticationMethod;
  }

  get credentials(): DeviceCredentials | undefined {
    return this.props.credentials;
  }

  get notes(): string | undefined {
    return this.props.notes;
  }

  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }

  updateName(name: string): void {
    this.props.name = name;
    this.props.updatedAt = new Date();
  }

  updateIpAddress(ipAddress: string): void {
    this.props.ipAddress = ipAddress;
    this.props.updatedAt = new Date();
  }

  updateMacAddress(macAddress: string): void {
    this.props.macAddress = macAddress;
    this.props.updatedAt = new Date();
  }

  updateType(type: DeviceType): void {
    this.props.type = type;
    this.props.updatedAt = new Date();
  }

  updateManufacturer(manufacturer: string): void {
    this.props.manufacturer = manufacturer;
    this.props.updatedAt = new Date();
  }

  updateModel(model: string): void {
    this.props.model = model;
    this.props.updatedAt = new Date();
  }

  updateFirmwareVersion(version: string): void {
    this.props.firmwareVersion = version;
    this.props.updatedAt = new Date();
  }

  updateStatus(status: DeviceStatus): void {
    this.props.status = status;
    this.props.updatedAt = new Date();
  }

  whitelist(): void {
    this.props.isWhitelisted = true;
    this.props.status = DeviceStatus.WHITELISTED;
    this.props.updatedAt = new Date();
  }

  removeFromWhitelist(): void {
    this.props.isWhitelisted = false;
    this.props.status = DeviceStatus.OFFLINE;
    this.props.updatedAt = new Date();
  }

  block(): void {
    this.props.status = DeviceStatus.BLOCKED;
    this.props.updatedAt = new Date();
  }

  unblock(): void {
    this.props.status = DeviceStatus.OFFLINE;
    this.props.updatedAt = new Date();
  }

  recordActivity(): void {
    this.props.lastSeenAt = new Date();
    if (this.props.status === DeviceStatus.OFFLINE) {
      this.props.status = DeviceStatus.ONLINE;
    }
    this.props.updatedAt = new Date();
  }

  incrementEmailsSent(): void {
    this.props.emailsSent += 1;
    this.recordActivity();
  }

  incrementEmailsBlocked(): void {
    this.props.emailsBlocked += 1;
    this.recordActivity();
  }

  setAuthenticationMethod(
    method: AuthenticationMethod,
    credentials?: DeviceCredentials
  ): void {
    this.props.authenticationMethod = method;
    this.props.credentials = credentials;
    this.props.updatedAt = new Date();
  }

  updateCredentials(credentials: DeviceCredentials): void {
    this.props.credentials = credentials;
    this.props.updatedAt = new Date();
  }

  addNotes(notes: string): void {
    this.props.notes = notes;
    this.props.updatedAt = new Date();
  }

  isOnline(): boolean {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return this.props.lastSeenAt > fiveMinutesAgo;
  }

  isBlocked(): boolean {
    return this.props.status === DeviceStatus.BLOCKED;
  }

  canSendEmail(): boolean {
    return this.props.isWhitelisted && !this.isBlocked();
  }

  getUptimePercentage(days = 30): number {
    if (!this.props.firstSeenAt) {
      return 0;
    }

    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const actualStartDate = this.props.firstSeenAt > startDate ? this.props.firstSeenAt : startDate;
    
    const totalTime = now.getTime() - actualStartDate.getTime();
    
    // This is a simplified calculation - in real implementation,
    // you would track actual uptime periods
    const lastSeenTime = now.getTime() - this.props.lastSeenAt.getTime();
    const uptimeRatio = Math.max(0, 1 - (lastSeenTime / totalTime));
    
    return Math.round(uptimeRatio * 100);
  }

  toJSON(): DeviceProps {
    return { ...this.props };
  }
}