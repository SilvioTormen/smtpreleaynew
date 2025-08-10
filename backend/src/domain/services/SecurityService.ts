import { IpAddress } from '../value-objects/IpAddress';

export interface SecurityCheckResult {
  allowed: boolean;
  reason?: string;
  riskLevel: RiskLevel;
}

export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export class SecurityService {
  private readonly ipWhitelist: Set<string>;
  private readonly ipBlacklist: Set<string>;
  private readonly rateLimitMap: Map<string, RateLimitEntry>;
  private readonly failedAttempts: Map<string, FailedAttemptEntry>;

  constructor(
    whitelist: string[] = [],
    blacklist: string[] = [],
    private readonly rateLimitWindow: number = 900000, // 15 minutes
    private readonly rateLimitMax: number = 100
  ) {
    this.ipWhitelist = new Set(whitelist);
    this.ipBlacklist = new Set(blacklist);
    this.rateLimitMap = new Map();
    this.failedAttempts = new Map();
    
    // Clean up old entries every 5 minutes
    setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  checkIpAccess(ipAddress: string): SecurityCheckResult {
    try {
      const ip = new IpAddress(ipAddress);
      
      // Check blacklist first
      if (this.ipBlacklist.has(ip.getValue())) {
        return {
          allowed: false,
          reason: 'IP address is blacklisted',
          riskLevel: RiskLevel.CRITICAL,
        };
      }

      // Check if IP has too many failed attempts
      const failedEntry = this.failedAttempts.get(ip.getValue());
      if (failedEntry && failedEntry.count >= 10) {
        const timeSinceLastAttempt = Date.now() - failedEntry.lastAttempt;
        if (timeSinceLastAttempt < 60 * 60 * 1000) { // 1 hour lockout
          return {
            allowed: false,
            reason: 'IP temporarily blocked due to failed attempts',
            riskLevel: RiskLevel.HIGH,
          };
        }
      }

      // If whitelist is not empty, IP must be whitelisted
      if (this.ipWhitelist.size > 0 && !this.ipWhitelist.has(ip.getValue())) {
        return {
          allowed: false,
          reason: 'IP address not in whitelist',
          riskLevel: RiskLevel.MEDIUM,
        };
      }

      // Check rate limiting
      const rateLimitResult = this.checkRateLimit(ip.getValue());
      if (!rateLimitResult.allowed) {
        return rateLimitResult;
      }

      // Assess risk level based on IP characteristics
      let riskLevel = RiskLevel.LOW;
      
      if (ip.isPrivate()) {
        riskLevel = RiskLevel.LOW;
      } else {
        // External IPs have higher base risk
        riskLevel = RiskLevel.MEDIUM;
        
        // Check for known bad IP ranges or patterns
        if (this.isSuspiciousIp(ip)) {
          riskLevel = RiskLevel.HIGH;
        }
      }

      return {
        allowed: true,
        riskLevel,
      };
    } catch (error) {
      return {
        allowed: false,
        reason: 'Invalid IP address format',
        riskLevel: RiskLevel.HIGH,
      };
    }
  }

  checkRateLimit(identifier: string): SecurityCheckResult {
    const now = Date.now();
    const entry = this.rateLimitMap.get(identifier);

    if (!entry) {
      this.rateLimitMap.set(identifier, {
        count: 1,
        windowStart: now,
        lastRequest: now,
      });
      return { allowed: true, riskLevel: RiskLevel.LOW };
    }

    // Reset window if expired
    if (now - entry.windowStart > this.rateLimitWindow) {
      entry.count = 1;
      entry.windowStart = now;
      entry.lastRequest = now;
      return { allowed: true, riskLevel: RiskLevel.LOW };
    }

    entry.count += 1;
    entry.lastRequest = now;

    if (entry.count > this.rateLimitMax) {
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
        riskLevel: RiskLevel.HIGH,
      };
    }

    // Warning levels
    const usageRatio = entry.count / this.rateLimitMax;
    let riskLevel = RiskLevel.LOW;
    
    if (usageRatio > 0.8) {
      riskLevel = RiskLevel.HIGH;
    } else if (usageRatio > 0.6) {
      riskLevel = RiskLevel.MEDIUM;
    }

    return { allowed: true, riskLevel };
  }

  recordFailedAttempt(ipAddress: string): void {
    const now = Date.now();
    const entry = this.failedAttempts.get(ipAddress);

    if (!entry) {
      this.failedAttempts.set(ipAddress, {
        count: 1,
        lastAttempt: now,
        firstAttempt: now,
      });
    } else {
      entry.count += 1;
      entry.lastAttempt = now;
    }
  }

  recordSuccessfulAttempt(ipAddress: string): void {
    // Clear failed attempts on successful authentication
    this.failedAttempts.delete(ipAddress);
  }

  addToWhitelist(ipAddress: string): void {
    try {
      const ip = new IpAddress(ipAddress);
      this.ipWhitelist.add(ip.getValue());
    } catch (error) {
      throw new Error('Invalid IP address format');
    }
  }

  removeFromWhitelist(ipAddress: string): void {
    this.ipWhitelist.delete(ipAddress);
  }

  addToBlacklist(ipAddress: string): void {
    try {
      const ip = new IpAddress(ipAddress);
      this.ipBlacklist.add(ip.getValue());
    } catch (error) {
      throw new Error('Invalid IP address format');
    }
  }

  removeFromBlacklist(ipAddress: string): void {
    this.ipBlacklist.delete(ipAddress);
  }

  isWhitelisted(ipAddress: string): boolean {
    return this.ipWhitelist.has(ipAddress);
  }

  isBlacklisted(ipAddress: string): boolean {
    return this.ipBlacklist.has(ipAddress);
  }

  getRateLimitStatus(identifier: string): RateLimitStatus {
    const entry = this.rateLimitMap.get(identifier);
    
    if (!entry) {
      return {
        requests: 0,
        remaining: this.rateLimitMax,
        resetTime: new Date(Date.now() + this.rateLimitWindow),
      };
    }

    const windowExpired = Date.now() - entry.windowStart > this.rateLimitWindow;
    
    if (windowExpired) {
      return {
        requests: 0,
        remaining: this.rateLimitMax,
        resetTime: new Date(Date.now() + this.rateLimitWindow),
      };
    }

    return {
      requests: entry.count,
      remaining: Math.max(0, this.rateLimitMax - entry.count),
      resetTime: new Date(entry.windowStart + this.rateLimitWindow),
    };
  }

  getFailedAttempts(ipAddress: string): number {
    return this.failedAttempts.get(ipAddress)?.count || 0;
  }

  clearFailedAttempts(ipAddress: string): void {
    this.failedAttempts.delete(ipAddress);
  }

  private isSuspiciousIp(ip: IpAddress): boolean {
    const ipValue = ip.getValue();
    
    // Check for common malicious IP patterns
    const suspiciousPatterns = [
      /^1\.1\.1\./, // Some known bad ranges (example)
      /^8\.8\.8\./, // Suspicious if used as source (example)
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(ipValue)) {
        return true;
      }
    }

    return false;
  }

  private cleanup(): void {
    const now = Date.now();
    
    // Clean up old rate limit entries
    for (const [key, entry] of this.rateLimitMap.entries()) {
      if (now - entry.lastRequest > this.rateLimitWindow * 2) {
        this.rateLimitMap.delete(key);
      }
    }

    // Clean up old failed attempt entries (keep for 24 hours)
    for (const [key, entry] of this.failedAttempts.entries()) {
      if (now - entry.lastAttempt > 24 * 60 * 60 * 1000) {
        this.failedAttempts.delete(key);
      }
    }
  }
}

interface RateLimitEntry {
  count: number;
  windowStart: number;
  lastRequest: number;
}

interface FailedAttemptEntry {
  count: number;
  lastAttempt: number;
  firstAttempt: number;
}

export interface RateLimitStatus {
  requests: number;
  remaining: number;
  resetTime: Date;
}