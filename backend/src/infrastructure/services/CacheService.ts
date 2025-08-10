import { EventEmitter } from 'events';

export interface CacheItem<T> {
  value: T;
  expiresAt: number;
  accessCount: number;
  lastAccessed: number;
}

export interface CacheConfig {
  maxSize: number;
  defaultTtl: number; // in milliseconds
  cleanupInterval: number; // in milliseconds
  enableMetrics: boolean;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  hitRate: number;
  size: number;
  maxSize: number;
  memoryUsage: number;
}

export class CacheService<T = any> extends EventEmitter {
  private cache: Map<string, CacheItem<T>> = new Map();
  private config: CacheConfig;
  private metrics: CacheMetrics;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(config?: Partial<CacheConfig>) {
    super();
    
    this.config = {
      maxSize: config?.maxSize || 1000,
      defaultTtl: config?.defaultTtl || 5 * 60 * 1000, // 5 minutes
      cleanupInterval: config?.cleanupInterval || 60 * 1000, // 1 minute
      enableMetrics: config?.enableMetrics ?? true,
    };

    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      hitRate: 0,
      size: 0,
      maxSize: this.config.maxSize,
      memoryUsage: 0,
    };

    this.startCleanup();
  }

  get(key: string): T | null {
    const item = this.cache.get(key);
    
    if (\!item) {
      this.updateMetrics('miss');
      return null;
    }

    if (this.isExpired(item)) {
      this.cache.delete(key);
      this.updateMetrics('miss');
      return null;
    }

    // Update access statistics
    item.lastAccessed = Date.now();
    item.accessCount++;
    
    this.updateMetrics('hit');
    return item.value;
  }

  set(key: string, value: T, ttl?: number): void {
    const expirationTime = ttl || this.config.defaultTtl;
    
    // Check if we need to evict items
    if (\!this.cache.has(key) && this.cache.size >= this.config.maxSize) {
      this.evictLeastRecentlyUsed();
    }

    const item: CacheItem<T> = {
      value,
      expiresAt: Date.now() + expirationTime,
      accessCount: 1,
      lastAccessed: Date.now(),
    };

    this.cache.set(key, item);
    this.updateMetrics('set');
    this.emit('set', { key, value, ttl: expirationTime });
  }

  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.updateMetrics('delete');
      this.emit('delete', { key });
    }
    return deleted;
  }

  has(key: string): boolean {
    const item = this.cache.get(key);
    return item ? \!this.isExpired(item) : false;
  }

  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.resetMetrics();
    this.emit('clear', { clearedItems: size });
  }

  keys(): string[] {
    this.cleanup();
    return Array.from(this.cache.keys());
  }

  size(): number {
    this.cleanup();
    return this.cache.size;
  }

  // Multi-get for batch operations
  mget(keys: string[]): Map<string, T> {
    const results = new Map<string, T>();
    
    for (const key of keys) {
      const value = this.get(key);
      if (value \!== null) {
        results.set(key, value);
      }
    }

    return results;
  }

  // Multi-set for batch operations
  mset(items: Array<{ key: string; value: T; ttl?: number }>): void {
    for (const { key, value, ttl } of items) {
      this.set(key, value, ttl);
    }
  }

  // Get with fallback function
  async getOrSet<R = T>(
    key: string,
    fallback: () => Promise<R>,
    ttl?: number
  ): Promise<R> {
    const cached = this.get(key);
    if (cached \!== null) {
      return cached as unknown as R;
    }

    const value = await fallback();
    this.set(key, value as unknown as T, ttl);
    return value;
  }

  getMetrics(): CacheMetrics {
    const totalRequests = this.metrics.hits + this.metrics.misses;
    this.metrics.hitRate = totalRequests > 0 ? (this.metrics.hits / totalRequests) * 100 : 0;
    this.metrics.size = this.cache.size;
    this.metrics.memoryUsage = this.estimateMemoryUsage();
    
    return { ...this.metrics };
  }

  resetMetrics(): void {
    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      hitRate: 0,
      size: this.cache.size,
      maxSize: this.config.maxSize,
      memoryUsage: 0,
    };
  }

  private isExpired(item: CacheItem<T>): boolean {
    return Date.now() > item.expiresAt;
  }

  private evictLeastRecentlyUsed(): void {
    let oldestKey = '';
    let oldestTime = Infinity;

    for (const [key, item] of this.cache.entries()) {
      if (item.lastAccessed < oldestTime) {
        oldestTime = item.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.updateMetrics('eviction');
      this.emit('evicted', { key: oldestKey, reason: 'lru' });
    }
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private cleanup(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiresAt) {
        expiredKeys.push(key);
      }
    }

    for (const key of expiredKeys) {
      this.cache.delete(key);
      this.emit('expired', { key });
    }

    if (expiredKeys.length > 0) {
      this.emit('cleanup', { expiredCount: expiredKeys.length });
    }
  }

  private updateMetrics(operation: 'hit' | 'miss' | 'set' | 'delete' | 'eviction'): void {
    if (\!this.config.enableMetrics) return;

    switch (operation) {
      case 'hit':
        this.metrics.hits++;
        break;
      case 'miss':
        this.metrics.misses++;
        break;
      case 'set':
        this.metrics.sets++;
        break;
      case 'delete':
        this.metrics.deletes++;
        break;
      case 'eviction':
        this.metrics.evictions++;
        break;
    }
  }

  private estimateMemoryUsage(): number {
    let totalSize = 0;
    
    for (const [key, item] of this.cache.entries()) {
      // Rough estimation of memory usage
      totalSize += key.length * 2; // UTF-16 characters
      totalSize += 64; // CacheItem object overhead
      
      // Estimate value size (rough approximation)
      if (typeof item.value === 'string') {
        totalSize += item.value.length * 2;
      } else if (typeof item.value === 'object' && item.value \!== null) {
        totalSize += JSON.stringify(item.value).length * 2;
      } else {
        totalSize += 8; // Primitive types
      }
    }

    return totalSize;
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.cache.clear();
    this.removeAllListeners();
  }
}

// Specialized cache instances for common use cases
export class APIResponseCache extends CacheService<any> {
  constructor() {
    super({
      maxSize: 500,
      defaultTtl: 5 * 60 * 1000, // 5 minutes for API responses
      cleanupInterval: 2 * 60 * 1000, // cleanup every 2 minutes
    });
  }

  cacheKey(method: string, url: string, params?: any): string {
    const paramString = params ? JSON.stringify(params) : '';
    return `${method}:${url}:${paramString}`;
  }
}

export class UserSessionCache extends CacheService<any> {
  constructor() {
    super({
      maxSize: 1000,
      defaultTtl: 30 * 60 * 1000, // 30 minutes for user sessions
      cleanupInterval: 5 * 60 * 1000, // cleanup every 5 minutes
    });
  }
}

export class TemporaryDataCache extends CacheService<any> {
  constructor() {
    super({
      maxSize: 200,
      defaultTtl: 2 * 60 * 1000, // 2 minutes for temporary data
      cleanupInterval: 30 * 1000, // cleanup every 30 seconds
    });
  }
}
EOF < /dev/null
