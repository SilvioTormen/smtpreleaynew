export class IpAddress {
  private readonly value: string;

  constructor(ip: string) {
    this.validate(ip);
    this.value = ip.trim();
  }

  private validate(ip: string): void {
    if (!ip || typeof ip !== 'string') {
      throw new Error('IP address is required');
    }

    const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    
    if (!ipv4Regex.test(ip) && !ipv6Regex.test(ip)) {
      throw new Error('Invalid IP address format');
    }
  }

  getValue(): string {
    return this.value;
  }

  isIPv4(): boolean {
    return this.value.includes('.');
  }

  isIPv6(): boolean {
    return this.value.includes(':');
  }

  isPrivate(): boolean {
    if (!this.isIPv4()) {
      return false; // Simplified - only checking IPv4 private ranges
    }

    const parts = this.value.split('.').map(Number);
    const [a, b] = parts;

    // 10.0.0.0/8
    if (a === 10) return true;
    
    // 172.16.0.0/12
    if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
    
    // 192.168.0.0/16
    if (a === 192 && b === 168) return true;
    
    // 127.0.0.0/8 (loopback)
    if (a === 127) return true;

    return false;
  }

  isLoopback(): boolean {
    return this.value === '127.0.0.1' || this.value === '::1';
  }

  equals(other: IpAddress): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }
}