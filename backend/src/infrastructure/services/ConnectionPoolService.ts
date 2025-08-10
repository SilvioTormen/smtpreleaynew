import { EventEmitter } from 'events';
import * as nodemailer from 'nodemailer';
import { ExchangeConfig } from './ExchangeService';

export interface PoolConfig {
  maxConnections: number;
  maxIdleTime: number;
  connectionTimeout: number;
  retryAttempts: number;
  retryDelay: number;
}

interface ConnectionInfo {
  transporter: nodemailer.Transporter;
  inUse: boolean;
  lastUsed: Date;
  created: Date;
  connectionId: string;
}

export class ConnectionPoolService extends EventEmitter {
  private pool: Map<string, ConnectionInfo> = new Map();
  private poolConfig: PoolConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private connectionCounter = 0;

  constructor(
    private readonly exchangeConfig: ExchangeConfig,
    poolConfig?: Partial<PoolConfig>
  ) {
    super();
    
    this.poolConfig = {
      maxConnections: poolConfig?.maxConnections || 5,
      maxIdleTime: poolConfig?.maxIdleTime || 30000, // 30 seconds
      connectionTimeout: poolConfig?.connectionTimeout || 10000, // 10 seconds
      retryAttempts: poolConfig?.retryAttempts || 3,
      retryDelay: poolConfig?.retryDelay || 1000, // 1 second
    };

    this.startCleanupScheduler();
  }

  async getConnection(): Promise<{ transporter: nodemailer.Transporter; release: () => void }> {
    // Try to find available connection from pool
    for (const [connectionId, connection] of this.pool.entries()) {
      if (\!connection.inUse) {
        connection.inUse = true;
        connection.lastUsed = new Date();
        
        return {
          transporter: connection.transporter,
          release: () => this.releaseConnection(connectionId),
        };
      }
    }

    // Create new connection if pool is not full
    if (this.pool.size < this.poolConfig.maxConnections) {
      const connectionId = this.createConnectionId();
      const transporter = await this.createTransporter();
      
      const connection: ConnectionInfo = {
        transporter,
        inUse: true,
        lastUsed: new Date(),
        created: new Date(),
        connectionId,
      };

      this.pool.set(connectionId, connection);
      this.emit('connectionCreated', { connectionId, poolSize: this.pool.size });

      return {
        transporter,
        release: () => this.releaseConnection(connectionId),
      };
    }

    // Wait for available connection
    return this.waitForAvailableConnection();
  }

  private async waitForAvailableConnection(): Promise<{ transporter: nodemailer.Transporter; release: () => void }> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection pool timeout'));
      }, this.poolConfig.connectionTimeout);

      const checkInterval = setInterval(() => {
        for (const [connectionId, connection] of this.pool.entries()) {
          if (\!connection.inUse) {
            clearTimeout(timeout);
            clearInterval(checkInterval);
            
            connection.inUse = true;
            connection.lastUsed = new Date();
            
            resolve({
              transporter: connection.transporter,
              release: () => this.releaseConnection(connectionId),
            });
            return;
          }
        }
      }, 100);
    });
  }

  private async createTransporter(): Promise<nodemailer.Transporter> {
    let transporter: nodemailer.Transporter;

    if (this.exchangeConfig.useOAuth) {
      // OAuth will be handled by ExchangeService token management
      transporter = nodemailer.createTransporter({
        host: this.exchangeConfig.smtpHost,
        port: this.exchangeConfig.smtpPort,
        secure: this.exchangeConfig.smtpPort === 465,
        pool: true, // Enable connection pooling in nodemailer
        maxConnections: 1, // Since we're managing the pool ourselves
        maxMessages: 100, // Reuse connection for up to 100 messages
        auth: {
          type: 'OAuth2',
          user: this.exchangeConfig.fromAddress,
        },
        tls: {
          ciphers: 'SSLv3',
          rejectUnauthorized: process.env.NODE_ENV === 'production',
        },
      });
    } else {
      transporter = nodemailer.createTransporter({
        host: this.exchangeConfig.smtpHost,
        port: this.exchangeConfig.smtpPort,
        secure: this.exchangeConfig.smtpPort === 465,
        pool: true,
        maxConnections: 1,
        maxMessages: 100,
        auth: {
          user: this.exchangeConfig.fromAddress,
          pass: process.env.EXCHANGE_PASSWORD || '',
        },
        tls: {
          ciphers: 'SSLv3',
          rejectUnauthorized: process.env.NODE_ENV === 'production',
        },
      });
    }

    // Verify connection
    try {
      await transporter.verify();
      return transporter;
    } catch (error) {
      transporter.close();
      throw new Error(`Failed to create SMTP connection: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private releaseConnection(connectionId: string): void {
    const connection = this.pool.get(connectionId);
    if (connection) {
      connection.inUse = false;
      connection.lastUsed = new Date();
      this.emit('connectionReleased', { connectionId, poolSize: this.pool.size });
    }
  }

  private startCleanupScheduler(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupIdleConnections();
    }, this.poolConfig.maxIdleTime / 2); // Run cleanup every half of maxIdleTime
  }

  private cleanupIdleConnections(): void {
    const now = new Date();
    const connectionsToRemove: string[] = [];

    for (const [connectionId, connection] of this.pool.entries()) {
      if (\!connection.inUse) {
        const idleTime = now.getTime() - connection.lastUsed.getTime();
        if (idleTime > this.poolConfig.maxIdleTime) {
          connectionsToRemove.push(connectionId);
        }
      }
    }

    for (const connectionId of connectionsToRemove) {
      const connection = this.pool.get(connectionId);
      if (connection) {
        connection.transporter.close();
        this.pool.delete(connectionId);
        this.emit('connectionClosed', { connectionId, reason: 'idle', poolSize: this.pool.size });
      }
    }
  }

  private createConnectionId(): string {
    return `conn_${++this.connectionCounter}_${Date.now()}`;
  }

  getPoolStats(): {
    totalConnections: number;
    activeConnections: number;
    idleConnections: number;
    poolUtilization: number;
  } {
    const totalConnections = this.pool.size;
    const activeConnections = Array.from(this.pool.values()).filter(conn => conn.inUse).length;
    const idleConnections = totalConnections - activeConnections;
    const poolUtilization = totalConnections > 0 ? (activeConnections / totalConnections) * 100 : 0;

    return {
      totalConnections,
      activeConnections,
      idleConnections,
      poolUtilization: Math.round(poolUtilization),
    };
  }

  async destroy(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    const closePromises = Array.from(this.pool.values()).map(connection => {
      return new Promise<void>((resolve) => {
        connection.transporter.close();
        resolve();
      });
    });

    await Promise.all(closePromises);
    this.pool.clear();
    this.emit('poolDestroyed');
  }
}
EOF < /dev/null
