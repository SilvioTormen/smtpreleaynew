import * as bcrypt from 'bcrypt';
import * as speakeasy from 'speakeasy';
import * as qrcode from 'qrcode';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

export interface TokenPayload {
  userId: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  userId: string;
  tokenId: string;
  iat?: number;
  exp?: number;
}

export class CryptoService {
  private readonly jwtSecret: string;
  private readonly jwtRefreshSecret: string;
  private readonly jwtExpiresIn: string;
  private readonly jwtRefreshExpiresIn: string;
  private readonly bcryptRounds: number;

  constructor() {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET environment variable must be set and at least 32 characters long');
    }
    if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 32) {
      throw new Error('JWT_REFRESH_SECRET environment variable must be set and at least 32 characters long');
    }
    
    this.jwtSecret = process.env.JWT_SECRET;
    this.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '15m';
    this.jwtRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
    this.bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS || '12', 10);
  }

  // Password hashing
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.bcryptRounds);
  }

  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // JWT tokens
  generateAccessToken(userId: string, role: string): string {
    const payload: TokenPayload = {
      userId,
      role,
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
      issuer: 'smtp-relay',
      audience: 'smtp-relay-client',
    } as jwt.SignOptions);
  }

  generateRefreshToken(userId: string): string {
    const payload: RefreshTokenPayload = {
      userId,
      tokenId: uuidv4(),
    };

    return jwt.sign(payload, this.jwtRefreshSecret, {
      expiresIn: this.jwtRefreshExpiresIn,
      issuer: 'smtp-relay',
      audience: 'smtp-relay-client',
    } as jwt.SignOptions);
  }

  verifyAccessToken(token: string): TokenPayload {
    try {
      return jwt.verify(token, this.jwtSecret, {
        issuer: 'smtp-relay',
        audience: 'smtp-relay-client',
      }) as TokenPayload;
    } catch (error) {
      throw new Error('Invalid access token');
    }
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
      return jwt.verify(token, this.jwtRefreshSecret, {
        issuer: 'smtp-relay',
        audience: 'smtp-relay-client',
      }) as RefreshTokenPayload;
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  getTokenExpiration(): number {
    // Convert JWT expires in to milliseconds
    const match = this.jwtExpiresIn.match(/^(\d+)([smhd])$/);
    if (!match) {
      return 15 * 60 * 1000; // Default 15 minutes
    }

    const value = parseInt(match[1]!, 10);
    const unit = match[2]!;

    switch (unit) {
      case 's': return value * 1000;
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return 15 * 60 * 1000;
    }
  }

  // TOTP/MFA
  generateTotpSecret(): string {
    return speakeasy.generateSecret({
      name: 'SMTP Relay',
      issuer: 'SMTP Relay',
      length: 32,
    }).base32;
  }

  async generateQrCode(secret: string, username: string, issuer = 'SMTP Relay'): Promise<string> {
    const otpauthUrl = speakeasy.otpauthURL({
      secret,
      label: username,
      issuer,
      encoding: 'base32',
    });

    return qrcode.toDataURL(otpauthUrl);
  }

  verifyTotp(secret: string, token: string, window = 2): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window,
    });
  }

  generateBackupCodes(count = 10): string[] {
    const codes: string[] = [];
    
    for (let i = 0; i < count; i++) {
      const code = this.generateSecureCode(8);
      codes.push(code);
    }
    
    return codes;
  }

  // API Keys
  generateApiKey(): string {
    const prefix = 'smr_'; // SMTP Relay prefix
    const keyPart = crypto.randomBytes(32).toString('hex');
    return `${prefix}${keyPart}`;
  }

  hashApiKey(apiKey: string): string {
    // Add salt to API key hashing for better security
    const salt = crypto.randomBytes(16);
    const hash = crypto.pbkdf2Sync(apiKey, salt, 100000, 32, 'sha256');
    return salt.toString('hex') + ':' + hash.toString('hex');
  }

  verifyApiKey(apiKey: string, hash: string): boolean {
    try {
      const [saltHex, hashHex] = hash.split(':');
      if (!saltHex || !hashHex) {
        return false;
      }
      
      const salt = Buffer.from(saltHex, 'hex');
      const computedHash = crypto.pbkdf2Sync(apiKey, salt, 100000, 32, 'sha256');
      const storedHash = Buffer.from(hashHex, 'hex');
      
      return crypto.timingSafeEqual(computedHash, storedHash);
    } catch (error) {
      return false;
    }
  }

  // CSRF tokens
  generateCsrfToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  verifyCsrfToken(token: string, expected: string): boolean {
    if (!token || !expected) {
      return false;
    }

    return crypto.timingSafeEqual(
      Buffer.from(token, 'hex'),
      Buffer.from(expected, 'hex')
    );
  }

  // Session tokens
  generateSessionToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  // Encryption for sensitive data
  encrypt(text: string, key?: string): { encrypted: string; iv: string; authTag: string } {
    const encryptionKey = key || this.jwtSecret;
    const algorithm = 'aes-256-gcm';
    const iv = crypto.randomBytes(16);
    
    // Create a proper key from the string
    const keyBuffer = crypto.createHash('sha256').update(encryptionKey).digest();
    const cipher = crypto.createCipherGCM(algorithm, keyBuffer, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
    };
  }

  decrypt(encrypted: string, iv: string, key?: string, authTag?: string): string {
    const encryptionKey = key || this.jwtSecret;
    const algorithm = 'aes-256-gcm';
    
    // Create a proper key from the string
    const keyBuffer = crypto.createHash('sha256').update(encryptionKey).digest();
    const ivBuffer = Buffer.from(iv, 'hex');
    const decipher = crypto.createDecipherGCM(algorithm, keyBuffer, ivBuffer);
    
    if (authTag) {
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    }
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  // Secure random code generation
  private generateSecureCode(length: number): string {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const bytes = crypto.randomBytes(length);
    let result = '';
    
    for (let i = 0; i < length; i++) {
      result += chars[bytes[i]! % chars.length];
    }
    
    return result;
  }

  // Password strength validation
  validatePasswordStrength(password: string): {
    isValid: boolean;
    score: number;
    feedback: string[];
  } {
    const feedback: string[] = [];
    let score = 0;

    if (password.length < 8) {
      feedback.push('Password must be at least 8 characters long');
    } else if (password.length >= 8) {
      score += 1;
    }

    if (password.length >= 12) {
      score += 1;
    }

    if (/[a-z]/.test(password)) {
      score += 1;
    } else {
      feedback.push('Password must contain lowercase letters');
    }

    if (/[A-Z]/.test(password)) {
      score += 1;
    } else {
      feedback.push('Password must contain uppercase letters');
    }

    if (/[0-9]/.test(password)) {
      score += 1;
    } else {
      feedback.push('Password must contain numbers');
    }

    if (/[^a-zA-Z0-9]/.test(password)) {
      score += 1;
    } else {
      feedback.push('Password must contain special characters');
    }

    if (this.containsCommonPasswords(password)) {
      feedback.push('Password is too common');
      score = Math.max(0, score - 2);
    }

    const isValid = score >= 4 && feedback.length === 0;

    return {
      isValid,
      score,
      feedback,
    };
  }

  private containsCommonPasswords(password: string): boolean {
    const commonPasswords = [
      'password', '123456', 'password123', 'admin', 'qwerty',
      'letmein', 'welcome', 'monkey', '1234567890', 'abc123',
    ];

    return commonPasswords.some(common => 
      password.toLowerCase().includes(common)
    );
  }

  // Generate secure random string
  generateSecureRandom(length = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  // Generate UUID
  generateUuid(): string {
    return uuidv4();
  }
}