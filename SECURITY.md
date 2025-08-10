# SMTP Relay System - Security Documentation

## Security Overview

The SMTP Relay system implements comprehensive security measures following industry best practices and OWASP guidelines. This document outlines the security architecture, features, and operational procedures.

## Security Architecture

### Defense in Depth Strategy

The system employs multiple layers of security controls:

1. **Network Security**: IP whitelisting, TLS/SSL encryption, firewall integration
2. **Authentication**: Multi-factor authentication, secure session management
3. **Authorization**: Role-based access control, fine-grained permissions
4. **Data Protection**: Encryption at rest, secure data handling
5. **Application Security**: Input validation, CSRF protection, security headers
6. **Monitoring**: Audit logging, intrusion detection, anomaly monitoring

### Security Layers Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    Network Security Layer                       │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   Firewall      │  │  IP Whitelist   │  │   TLS/SSL       │ │
│  │   Rules         │  │   Filtering     │  │   Encryption    │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Authentication Layer                          │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   JWT Tokens    │  │      MFA        │  │   Session       │ │
│  │   Management    │  │  TOTP/FIDO2     │  │   Management    │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Authorization Layer                           │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │      RBAC       │  │   Permissions   │  │   API Access    │ │
│  │   Admin/Ops     │  │    Control      │  │    Control      │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                  Application Security Layer                     │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │ Input Validation│  │ CSRF Protection │  │ Security Headers│ │
│  │ & Sanitization  │  │ & Rate Limiting │  │ & XSS Protection│ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Data Protection Layer                        │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │ Encryption      │  │ Secure Storage  │  │ Audit Logging   │ │
│  │ at Rest         │  │ & Backup        │  │ & Monitoring    │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Authentication and Authorization

### Multi-Factor Authentication (MFA)

#### TOTP (Time-based One-Time Password)
**Supported Authenticators**:
- Microsoft Authenticator
- Google Authenticator
- Authy
- Any RFC 6238 compliant authenticator

**Implementation**:
```javascript
// TOTP Configuration
const totpConfig = {
  name: 'SMTP Relay',
  keyLength: 32,          // 256-bit key
  codeLength: 6,          // 6-digit codes
  timeStep: 30,           // 30-second window
  window: 1,              // Allow ±1 time step tolerance
  encoding: 'base32'      // Standard encoding
};

// Secret generation uses cryptographically secure random
const secret = crypto.randomBytes(32).toString('base32');
```

**QR Code Generation**:
- Automatic QR code generation for easy setup
- Manual entry key provided as fallback
- Setup instructions for popular authenticator apps

#### FIDO2/WebAuthn
**Supported Devices**:
- YubiKey 5 series
- Windows Hello
- Touch ID/Face ID (Safari)
- Android fingerprint/face unlock
- Hardware security keys

**Security Features**:
- Public key cryptography (no shared secrets)
- Origin binding prevents phishing attacks
- User verification (PIN, biometric, or presence)
- Attestation support for device verification

**Implementation**:
```javascript
// FIDO2 Registration Options
const registrationOptions = {
  rpName: 'SMTP Relay System',
  rpID: 'smtprelay.company.com',
  userID: user.id,
  userName: user.username,
  userDisplayName: user.displayName,
  attestation: 'direct',
  authenticatorSelection: {
    authenticatorAttachment: 'cross-platform',
    userVerification: 'preferred',
    residentKey: 'preferred'
  },
  pubKeyCredParams: [
    { alg: -7, type: 'public-key' },   // ES256
    { alg: -257, type: 'public-key' }  // RS256
  ]
};
```

#### Backup Codes
- 10 single-use backup codes generated per user
- Cryptographically secure random generation
- Bcrypt hashed storage (never stored in plaintext)
- Automatic warning when codes are running low

### JWT Token Security

#### Token Configuration
```javascript
const jwtConfig = {
  accessToken: {
    expiresIn: '15m',
    algorithm: 'HS256',
    issuer: 'smtp-relay',
    audience: 'smtp-relay-users'
  },
  refreshToken: {
    expiresIn: '7d',
    algorithm: 'HS256',
    httpOnly: true,
    secure: true,
    sameSite: 'strict'
  }
};
```

#### Token Storage
- **Access tokens**: Secure HTTP-only cookies
- **Refresh tokens**: Separate HTTP-only cookie with longer expiration
- **CSRF tokens**: Double-submit cookie pattern
- **Automatic rotation**: New tokens issued on refresh

### Session Management

#### Security Features
- Secure session configuration
- Automatic session timeout
- Concurrent session limits
- Session invalidation on password change
- IP address binding (optional)

#### Session Configuration
```javascript
const sessionConfig = {
  name: 'smtp-relay-session',
  secret: process.env.SESSION_SECRET, // 256-bit random key
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  },
  rolling: true // Extend session on activity
};
```

## Role-Based Access Control (RBAC)

### User Roles

#### Administrator
**Permissions**:
- Full system access
- User management (create, update, delete users)
- System configuration changes
- Security settings management
- Access to all logs and audit trails
- Exchange/Azure configuration
- IP whitelist management
- Certificate management

#### Operator
**Permissions**:
- Device management (create, update, delete devices)
- Queue management (view, retry, clear)
- View analytics and reports
- Monitor system health
- Access device and queue logs
- Cannot modify users or system settings

#### Viewer
**Permissions**:
- Read-only access to dashboard
- View device status and statistics
- View queue status (limited)
- View basic system health
- Cannot modify any settings or data

### Permission Matrix

| Resource | Action | Admin | Operator | Viewer |
|----------|--------|-------|----------|--------|
| Users | Create/Update/Delete | ✅ | ❌ | ❌ |
| Users | View List | ✅ | ❌ | ❌ |
| Devices | Create/Update/Delete | ✅ | ✅ | ❌ |
| Devices | View | ✅ | ✅ | ✅ |
| Queue | Manage (retry/clear) | ✅ | ✅ | ❌ |
| Queue | View | ✅ | ✅ | ✅* |
| Analytics | View All | ✅ | ✅ | ✅* |
| System Config | Modify | ✅ | ❌ | ❌ |
| System Health | View | ✅ | ✅ | ✅ |
| Logs | Access | ✅ | ✅* | ❌ |
| Exchange Config | Modify | ✅ | ❌ | ❌ |

*Limited access - cannot view sensitive data

## Data Protection

### Encryption at Rest

#### File-Based Storage Encryption
```javascript
class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyDerivation = 'pbkdf2';
  
  encrypt(data: string, password: string): EncryptedData {
    // Generate random salt and IV
    const salt = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    
    // Derive key using PBKDF2
    const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
    
    // Encrypt data
    const cipher = crypto.createCipher(this.algorithm, key, iv);
    const encrypted = Buffer.concat([
      cipher.update(data, 'utf8'),
      cipher.final()
    ]);
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted: encrypted.toString('hex'),
      salt: salt.toString('hex'),
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }
}
```

#### Protected Data Types
- User credentials and password hashes
- MFA secrets and backup codes
- API keys and tokens
- Exchange/Azure configuration
- Session data
- Audit logs (optional)

### Password Security

#### Password Policy
```javascript
const passwordPolicy = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSymbols: false, // Configurable
  maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days
  historyLength: 5, // Remember last 5 passwords
  preventCommonPasswords: true,
  preventUserDataInPassword: true
};
```

#### Password Hashing
- **Algorithm**: bcrypt with adaptive cost
- **Salt Rounds**: 12 (configurable, minimum 10)
- **No plaintext storage**: Passwords never stored in plain text
- **Secure comparison**: Timing-safe equality checks

```javascript
class PasswordService {
  private readonly saltRounds = 12;
  
  async hash(password: string): Promise<string> {
    // Validate password against policy
    this.validatePassword(password);
    
    // Hash with bcrypt
    return bcrypt.hash(password, this.saltRounds);
  }
  
  async verify(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
```

## Network Security

### IP Whitelist Management

#### Configuration Options
```json
{
  "ipWhitelist": {
    "enabled": true,
    "mode": "strict", // "strict" or "permissive"
    "allowPrivateNetworks": true,
    "addresses": [
      {
        "ip": "192.168.1.0/24",
        "description": "Office Network",
        "createdAt": "2024-01-01T12:00:00Z",
        "createdBy": "admin"
      },
      {
        "ip": "10.0.0.100",
        "description": "Printer Subnet Gateway",
        "createdAt": "2024-01-01T12:30:00Z",
        "createdBy": "admin"
      }
    ],
    "exemptEndpoints": [
      "/api/health"  // Health check endpoint always accessible
    ]
  }
}
```

#### Whitelist Features
- CIDR notation support (192.168.1.0/24)
- IPv4 and IPv6 support
- Wildcard patterns for development
- Per-endpoint exemptions
- Automatic private network detection
- Real-time updates without restart

### TLS/SSL Configuration

#### Supported Protocols
- **TLS 1.3** (preferred)
- **TLS 1.2** (minimum)
- TLS 1.1 and below: **DISABLED**

#### Cipher Suites (TLS 1.2)
```
TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384
TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256
TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384
TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256
```

#### Certificate Management
- Support for Let's Encrypt certificates
- Custom certificate installation
- Automatic renewal warnings
- Certificate chain validation
- OCSP stapling support

## Application Security

### Input Validation and Sanitization

#### Validation Rules
```javascript
const validationRules = {
  username: {
    type: 'string',
    minLength: 3,
    maxLength: 50,
    pattern: /^[a-zA-Z0-9_-]+$/,
    sanitize: true
  },
  email: {
    type: 'email',
    maxLength: 254,
    normalizeEmail: true
  },
  ipAddress: {
    type: 'ip',
    versions: ['4', '6']
  },
  deviceName: {
    type: 'string',
    minLength: 1,
    maxLength: 100,
    htmlEscape: true
  }
};
```

#### XSS Protection
- Content Security Policy (CSP) headers
- HTML entity encoding
- Input sanitization using DOMPurify
- Output encoding in templates

### CSRF Protection

#### Implementation
```javascript
const csrfProtection = csrf({
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  },
  value: (req) => {
    // Support multiple token sources
    return req.body._csrf || 
           req.query._csrf || 
           req.headers['x-csrf-token'] ||
           req.headers['x-xsrf-token'];
  }
});
```

#### Token Distribution
- CSRF tokens provided via API endpoint
- Tokens included in forms automatically
- SPA support with header-based tokens
- Token refresh on expiration

### Security Headers

#### Implemented Headers
```javascript
const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'", // Required for React
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "connect-src 'self' ws: wss:",
    "font-src 'self'",
    "frame-ancestors 'none'"
  ].join('; '),
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'X-XSS-Protection': '1; mode=block',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': [
    'accelerometer=()',
    'camera=()',
    'geolocation=()',
    'gyroscope=()',
    'magnetometer=()',
    'microphone=()',
    'payment=()',
    'usb=()'
  ].join(', ')
};
```

### Rate Limiting

#### Tiered Rate Limiting
```javascript
const rateLimits = {
  // Authentication endpoints - strict limits
  auth: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts per window
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false
  },
  
  // API endpoints - per user
  api: {
    windowMs: 15 * 60 * 1000,
    max: 100, // 100 requests per window
    keyGenerator: (req) => req.user?.id || req.ip,
    standardHeaders: true
  },
  
  // Admin endpoints - higher limits
  admin: {
    windowMs: 15 * 60 * 1000,
    max: 200,
    keyGenerator: (req) => req.user?.id,
    skip: (req) => req.user?.role !== 'admin'
  }
};
```

## OWASP Compliance

### OWASP Top 10 2021 Mitigations

#### A01: Broken Access Control
**Mitigations**:
- ✅ Role-based access control (RBAC)
- ✅ Default deny access model
- ✅ Proper authentication checks
- ✅ Session invalidation on privilege changes
- ✅ API endpoint authorization

#### A02: Cryptographic Failures
**Mitigations**:
- ✅ Strong encryption algorithms (AES-256-GCM)
- ✅ Proper key management and rotation
- ✅ Secure random number generation
- ✅ TLS for data in transit
- ✅ No hardcoded secrets

#### A03: Injection
**Mitigations**:
- ✅ Input validation and sanitization
- ✅ Parameterized queries (when applicable)
- ✅ Output encoding
- ✅ NoSQL injection prevention
- ✅ Command injection prevention

#### A04: Insecure Design
**Mitigations**:
- ✅ Secure development lifecycle
- ✅ Threat modeling performed
- ✅ Defense in depth architecture
- ✅ Principle of least privilege
- ✅ Regular security reviews

#### A05: Security Misconfiguration
**Mitigations**:
- ✅ Secure default configurations
- ✅ Regular security updates
- ✅ Proper error handling
- ✅ Secure headers implementation
- ✅ Development/production environment separation

#### A06: Vulnerable and Outdated Components
**Mitigations**:
- ✅ Regular dependency updates
- ✅ Vulnerability scanning (npm audit)
- ✅ Component inventory management
- ✅ Security patch management
- ✅ Minimal component usage

#### A07: Identification and Authentication Failures
**Mitigations**:
- ✅ Multi-factor authentication
- ✅ Secure session management
- ✅ Strong password policies
- ✅ Account lockout mechanisms
- ✅ Secure password recovery

#### A08: Software and Data Integrity Failures
**Mitigations**:
- ✅ Code signing and verification
- ✅ Secure CI/CD pipeline
- ✅ Integrity checks for critical data
- ✅ Secure update mechanisms
- ✅ Supply chain security

#### A09: Security Logging and Monitoring Failures
**Mitigations**:
- ✅ Comprehensive audit logging
- ✅ Real-time monitoring
- ✅ Alerting on suspicious activities
- ✅ Log integrity protection
- ✅ Incident response procedures

#### A10: Server-Side Request Forgery (SSRF)
**Mitigations**:
- ✅ URL validation and whitelisting
- ✅ Network segmentation
- ✅ Input sanitization for URLs
- ✅ Response validation
- ✅ Timeout and rate limiting

## Security Monitoring and Logging

### Audit Logging

#### Logged Events
- Authentication attempts (success/failure)
- Authorization failures
- User management actions
- Configuration changes
- Device registration/modification
- Queue operations
- System administration actions
- Failed API requests
- Security policy violations

#### Log Format
```json
{
  "timestamp": "2024-01-02T15:30:00.000Z",
  "level": "info",
  "category": "security",
  "event": "login_success",
  "userId": "user123",
  "username": "admin",
  "ipAddress": "192.168.1.10",
  "userAgent": "Mozilla/5.0...",
  "sessionId": "sess_abc123",
  "details": {
    "mfaUsed": true,
    "mfaMethod": "totp",
    "loginDuration": 1250
  },
  "correlationId": "req_xyz789"
}
```

### Intrusion Detection

#### Monitored Patterns
- Repeated authentication failures
- Unusual access patterns
- Privilege escalation attempts
- Suspicious API usage
- Geographic anomalies
- Time-based anomalies
- Brute force attacks

#### Alerting Thresholds
```javascript
const alertThresholds = {
  authFailures: {
    count: 5,
    window: '15m',
    action: 'lockAccount'
  },
  apiAbusePattern: {
    count: 100,
    window: '5m',
    action: 'rateLimitUser'
  },
  adminActionOutsideHours: {
    timeRange: ['18:00', '08:00'],
    action: 'alertSecurityTeam'
  },
  geographicAnomaly: {
    distanceThreshold: 1000, // km
    timeWindow: '1h',
    action: 'requireMFA'
  }
};
```

## Incident Response

### Security Incident Classification

#### Severity Levels

**Critical (P0)**:
- System compromise confirmed
- Data breach suspected/confirmed
- Multiple account compromise
- System unavailable due to attack

**High (P1)**:
- Single account compromise
- Suspicious authentication patterns
- Configuration tampering
- Failed intrusion attempts

**Medium (P2)**:
- Policy violations
- Unusual access patterns
- Minor security misconfigurations
- Non-critical vulnerabilities

**Low (P3)**:
- Information gathering attempts
- Minor policy violations
- Awareness/training issues
- Documentation updates needed

### Response Procedures

#### Immediate Response (0-15 minutes)
1. **Alert Acknowledgment**
   - Security team notification
   - Incident commander assignment
   - Initial assessment

2. **Containment Actions**
   - Block suspicious IP addresses
   - Disable compromised accounts
   - Isolate affected systems
   - Preserve evidence

3. **Communication**
   - Internal stakeholder notification
   - Status page updates (if needed)
   - Regulatory notification (if required)

#### Investigation Phase (15 minutes - 4 hours)
1. **Evidence Collection**
   - Log analysis and correlation
   - System forensics
   - Network traffic analysis
   - User activity review

2. **Impact Assessment**
   - Data access evaluation
   - System integrity verification
   - Business impact analysis
   - Regulatory compliance check

3. **Root Cause Analysis**
   - Attack vector identification
   - Vulnerability assessment
   - Timeline reconstruction
   - Attribution analysis

#### Recovery Phase (4-24 hours)
1. **System Restoration**
   - Secure configuration deployment
   - Data integrity verification
   - Service restoration
   - Security control validation

2. **Monitoring Enhancement**
   - Additional alerting rules
   - Increased logging verbosity
   - Extended monitoring period
   - Threat hunting activities

#### Post-Incident Phase (1-7 days)
1. **Documentation**
   - Incident report compilation
   - Lessons learned documentation
   - Process improvement recommendations
   - Stakeholder communication

2. **Security Improvements**
   - Vulnerability remediation
   - Control enhancement
   - Policy updates
   - Training updates

### Emergency Contacts

#### Internal Contacts
- **Security Team**: security@company.com
- **System Administrators**: sysadmin@company.com
- **Management**: management@company.com

#### External Contacts
- **Legal Counsel**: [Law Firm Contact]
- **Incident Response Partner**: [IR Company]
- **Regulatory Bodies**: [As Required]

## Security Best Practices

### Deployment Security

#### Production Checklist
- [ ] Change all default passwords
- [ ] Enable TLS/SSL with valid certificates
- [ ] Configure IP whitelist (if applicable)
- [ ] Enable audit logging
- [ ] Set up monitoring and alerting
- [ ] Configure backup encryption
- [ ] Review firewall rules
- [ ] Update all dependencies
- [ ] Enable security headers
- [ ] Configure rate limiting

#### Configuration Hardening
```bash
# File permissions
chmod 600 .env
chmod 600 data/users.json
chmod 600 data/system_config.json
chmod 700 data/
chmod 700 logs/

# Process security
# Run as non-root user
# Use process manager (PM2)
# Enable log rotation
# Set resource limits
```

### Operational Security

#### Regular Security Tasks

**Daily**:
- Monitor security alerts
- Review authentication logs
- Check system health
- Verify backup integrity

**Weekly**:
- Update dependencies
- Review access logs
- Update IP whitelist (if needed)
- Check certificate expiration

**Monthly**:
- Security assessment
- Policy review
- User access review
- Vulnerability scanning

**Quarterly**:
- Penetration testing
- Incident response testing
- Security training
- Architecture review

### Development Security

#### Secure Coding Practices
- Input validation on all user data
- Output encoding for dynamic content
- Parameterized queries (when applicable)
- Error handling without information disclosure
- Secure random number generation
- Proper secret management

#### Code Review Checklist
- [ ] Authentication/authorization checks
- [ ] Input validation and sanitization
- [ ] Error handling review
- [ ] Logging security events
- [ ] Dependency security check
- [ ] Secrets detection scan

This security documentation provides comprehensive coverage of all security aspects of the SMTP Relay system, ensuring robust protection against modern threats while maintaining usability and performance.