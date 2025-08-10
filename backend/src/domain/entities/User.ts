import { v4 as uuidv4 } from 'uuid';

export interface UserProps {
  id?: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  mfaEnabled: boolean;
  totpSecret?: string;
  webAuthnCredentials: WebAuthnCredential[];
  apiKeys: ApiKey[];
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  lockedUntil?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
  READONLY = 'readonly',
}

export interface WebAuthnCredential {
  id: string;
  publicKey: string;
  counter: number;
  name: string;
  createdAt: Date;
}

export interface ApiKey {
  id: string;
  name: string;
  key: string;
  lastUsedAt?: Date;
  expiresAt?: Date;
  permissions: string[];
  createdAt: Date;
}

export class User {
  private constructor(private readonly props: UserProps) {}

  static create(props: Omit<UserProps, 'id' | 'createdAt' | 'updatedAt'>): User {
    return new User({
      ...props,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static fromPersistence(props: UserProps): User {
    return new User(props);
  }

  get id(): string {
    return this.props.id!;
  }

  get username(): string {
    return this.props.username;
  }

  get email(): string {
    return this.props.email;
  }

  get passwordHash(): string {
    return this.props.passwordHash;
  }

  get role(): UserRole {
    return this.props.role;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get mfaEnabled(): boolean {
    return this.props.mfaEnabled;
  }

  get totpSecret(): string | undefined {
    return this.props.totpSecret;
  }

  get webAuthnCredentials(): WebAuthnCredential[] {
    return [...this.props.webAuthnCredentials];
  }

  get apiKeys(): ApiKey[] {
    return [...this.props.apiKeys];
  }

  get lastLoginAt(): Date | undefined {
    return this.props.lastLoginAt;
  }

  get failedLoginAttempts(): number {
    return this.props.failedLoginAttempts;
  }

  get lockedUntil(): Date | undefined {
    return this.props.lockedUntil;
  }

  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }

  updatePassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
    this.props.updatedAt = new Date();
  }

  enableMfa(totpSecret: string): void {
    this.props.mfaEnabled = true;
    this.props.totpSecret = totpSecret;
    this.props.updatedAt = new Date();
  }

  disableMfa(): void {
    this.props.mfaEnabled = false;
    this.props.totpSecret = undefined;
    this.props.updatedAt = new Date();
  }

  addWebAuthnCredential(credential: Omit<WebAuthnCredential, 'createdAt'>): void {
    this.props.webAuthnCredentials.push({
      ...credential,
      createdAt: new Date(),
    });
    this.props.updatedAt = new Date();
  }

  removeWebAuthnCredential(credentialId: string): void {
    this.props.webAuthnCredentials = this.props.webAuthnCredentials.filter(
      cred => cred.id !== credentialId
    );
    this.props.updatedAt = new Date();
  }

  addApiKey(apiKey: Omit<ApiKey, 'createdAt'>): void {
    this.props.apiKeys.push({
      ...apiKey,
      createdAt: new Date(),
    });
    this.props.updatedAt = new Date();
  }

  removeApiKey(apiKeyId: string): void {
    this.props.apiKeys = this.props.apiKeys.filter(key => key.id !== apiKeyId);
    this.props.updatedAt = new Date();
  }

  recordSuccessfulLogin(): void {
    this.props.lastLoginAt = new Date();
    this.props.failedLoginAttempts = 0;
    this.props.lockedUntil = undefined;
    this.props.updatedAt = new Date();
  }

  recordFailedLogin(): void {
    this.props.failedLoginAttempts += 1;
    this.props.updatedAt = new Date();

    // Lock account after 5 failed attempts
    if (this.props.failedLoginAttempts >= 5) {
      this.props.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    }
  }

  isLocked(): boolean {
    return this.props.lockedUntil ? this.props.lockedUntil > new Date() : false;
  }

  activate(): void {
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  deactivate(): void {
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  updateRole(role: UserRole): void {
    this.props.role = role;
    this.props.updatedAt = new Date();
  }

  toJSON(): UserProps {
    return { ...this.props };
  }
}