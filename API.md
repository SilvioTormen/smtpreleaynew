# SMTP Relay API Documentation

## Overview

This document provides comprehensive documentation for the SMTP Relay REST API. The API follows RESTful principles and provides endpoints for authentication, device management, queue operations, analytics, and system administration.

## Base URL

- **Development**: `http://localhost:3001/api`
- **Production**: `https://your-domain.com/api`

## Authentication Methods

### 1. Cookie-based Authentication (Primary)
JWT tokens are stored in secure HTTP-only cookies:

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

Response includes `Set-Cookie` headers with `accessToken` and `refreshToken`.

### 2. Bearer Token Authentication
For API clients and integrations:

```http
GET /api/devices
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 3. API Key Authentication
For service-to-service communication:

```http
GET /api/system/health
X-API-Key: your-api-key-here
```

## Rate Limiting

API endpoints are rate limited to prevent abuse:

- **Authentication endpoints**: 10 requests per 15 minutes per IP
- **General API endpoints**: 100 requests per 15 minutes per authenticated user
- **Admin endpoints**: 200 requests per 15 minutes per admin user

Rate limit headers are included in responses:
```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

## Error Handling

All errors follow RFC 7807 Problem Details format:

```json
{
  "error": "Authentication failed",
  "code": "INVALID_CREDENTIALS",
  "status": 401,
  "details": [
    {
      "field": "password",
      "message": "Invalid password format"
    }
  ],
  "timestamp": "2024-01-01T12:00:00Z"
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `INVALID_CREDENTIALS` | 401 | Authentication failed |
| `TOKEN_EXPIRED` | 401 | JWT token has expired |
| `INSUFFICIENT_PERMISSIONS` | 403 | User lacks required permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `DUPLICATE_RESOURCE` | 409 | Resource already exists |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Internal server error |

## API Endpoints

### Authentication

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123",
  "totpToken": "123456",     // Optional: TOTP code
  "fido2Response": {...}     // Optional: FIDO2 assertion
}
```

**Successful Response (200)**:
```json
{
  "success": true,
  "user": {
    "id": "user123",
    "username": "admin",
    "role": "admin",
    "permissions": ["read", "write", "admin"],
    "twoFactorEnabled": true
  }
}
```

**MFA Required Response (200)**:
```json
{
  "requiresTwoFactor": true,
  "mfaMethods": ["totp", "fido2"],
  "hasFIDO2": true,
  "hasTOTP": true,
  "message": "Please provide MFA verification"
}
```

#### Logout
```http
POST /api/auth/logout
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

#### Refresh Token
```http
POST /api/auth/refresh
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Token refreshed successfully"
}
```

#### Get Current User
```http
GET /api/auth/me
```

**Response (200)**:
```json
{
  "id": "user123",
  "username": "admin",
  "email": "admin@company.com",
  "role": "admin",
  "permissions": ["read", "write", "admin"],
  "twoFactorEnabled": true
}
```

#### Change Password
```http
POST /api/auth/change-password
Content-Type: application/json

{
  "currentPassword": "oldPassword",
  "newPassword": "newPassword123"
}
```

### Multi-Factor Authentication

#### Get MFA Status
```http
GET /api/mfa/status
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "totp": {
      "enabled": true,
      "configured": true
    },
    "fido2": {
      "enabled": true,
      "devices": [
        {
          "id": "device1",
          "name": "YubiKey 5",
          "createdAt": "2024-01-01T12:00:00Z",
          "lastUsed": "2024-01-02T10:30:00Z"
        }
      ]
    },
    "backup": {
      "enabled": true,
      "remaining": 8
    },
    "enforced": false
  }
}
```

#### Setup TOTP
```http
POST /api/mfa/totp/setup
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "secret": "JBSWY3DPEHPK3PXP",
    "qrCode": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
    "manualEntryKey": "JBSW Y3DP EHPK 3PXP",
    "uri": "otpauth://totp/SMTPRelay:admin?secret=JBSWY3DPEHPK3PXP&issuer=SMTPRelay",
    "instructions": {
      "microsoft": [
        "1. Open Microsoft Authenticator",
        "2. Tap '+' to add account",
        "3. Select 'Other account'",
        "4. Scan QR code or enter key manually"
      ],
      "google": [
        "1. Open Google Authenticator",
        "2. Tap '+' button",
        "3. Select 'Scan barcode'",
        "4. Point camera at QR code"
      ]
    }
  }
}
```

#### Verify and Enable TOTP
```http
POST /api/mfa/totp/verify
Content-Type: application/json

{
  "token": "123456"
}
```

### Device Management

#### List Devices
```http
GET /api/devices
```

**Response (200)**:
```json
[
  {
    "id": "device123",
    "name": "Office Printer",
    "ip": "192.168.1.100",
    "type": "printer",
    "status": "active",
    "port": 25,
    "auth": "none",
    "emailsSent": 145,
    "lastSeen": "2024-01-02T10:30:00Z",
    "createdAt": "2024-01-01T12:00:00Z",
    "updatedAt": "2024-01-02T10:30:00Z"
  }
]
```

#### Register Device
```http
POST /api/devices
Content-Type: application/json

{
  "name": "Office Scanner",
  "ip": "192.168.1.101",
  "type": "scanner",
  "auth": "basic",
  "port": 25,
  "description": "Main office scanner on 2nd floor"
}
```

**Response (201)**:
```json
{
  "id": "device124",
  "name": "Office Scanner",
  "ip": "192.168.1.101",
  "type": "scanner",
  "status": "inactive",
  "port": 25,
  "auth": "basic",
  "emailsSent": 0,
  "lastSeen": null,
  "createdAt": "2024-01-02T14:00:00Z",
  "updatedAt": "2024-01-02T14:00:00Z"
}
```

#### Get Device Details
```http
GET /api/devices/device123
```

#### Update Device
```http
PUT /api/devices/device123
Content-Type: application/json

{
  "name": "Updated Printer Name",
  "type": "printer",
  "description": "Updated description"
}
```

#### Delete Device
```http
DELETE /api/devices/device123
```

**Response (204)**: No content

#### Get Device Statistics
```http
GET /api/devices/device123/stats
```

**Response (200)**:
```json
{
  "deviceId": "device123",
  "totalEmails": 145,
  "successRate": 98.6,
  "avgResponseTime": 245.5,
  "lastHour": 5,
  "lastDay": 23,
  "lastWeek": 145
}
```

### Queue Management

#### Get Queue Data
```http
GET /api/queue?status=pending&limit=50&offset=0
```

**Response (200)**:
```json
{
  "items": [
    {
      "id": "queue123",
      "messageId": "msg456",
      "from": "scanner@company.com",
      "to": "admin@company.com",
      "subject": "Scanned Document",
      "size": 1024000,
      "status": "pending",
      "attempts": 0,
      "queuedAt": "2024-01-02T15:00:00Z",
      "processedAt": null,
      "nextRetry": null,
      "error": null
    }
  ],
  "stats": {
    "total": 125,
    "pending": 23,
    "processing": 2,
    "completed": 95,
    "failed": 5,
    "lastHour": 12,
    "lastDay": 45,
    "avgProcessingTime": 2.3,
    "successRate": 96.8
  },
  "status": "running"
}
```

#### Retry Queue Item
```http
POST /api/queue/queue123/retry
```

**Response (200)**:
```json
{
  "success": true,
  "item": {
    "id": "queue123",
    "status": "pending",
    "attempts": 1,
    "nextRetry": "2024-01-02T15:05:00Z"
  }
}
```

#### Bulk Queue Operations
```http
POST /api/queue/bulk
Content-Type: application/json

{
  "action": "retry",
  "ids": ["queue123", "queue124", "queue125"]
}
```

**Response (200)**:
```json
{
  "success": true,
  "processed": 3
}
```

#### Queue Control
```http
POST /api/queue/control
Content-Type: application/json

{
  "action": "paused"
}
```

**Response (200)**:
```json
{
  "success": true,
  "status": "paused"
}
```

### Dashboard & Analytics

#### Dashboard Statistics
```http
GET /api/dashboard/stats
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "overview": {
      "status": "operational",
      "uptime": 99.8,
      "timestamp": "2024-01-02T15:30:00Z"
    },
    "mail": {
      "sent_today": 234,
      "sent_week": 1567,
      "sent_month": 6789,
      "success_rate": 97.5,
      "average_processing_time": 2.1
    },
    "queue": {
      "pending": 12,
      "processing": 3,
      "failed": 2,
      "retry_queue": 1
    },
    "connections": {
      "active": 15,
      "peak_today": 45,
      "total_today": 234
    },
    "errors": {
      "auth_failures": 2,
      "relay_failures": 5,
      "error_rate": 2.3
    },
    "performance": {
      "cpu_usage": 23.5,
      "memory_usage": 45.2,
      "disk_usage": 67.8
    }
  }
}
```

#### Time Series Data
```http
GET /api/dashboard/stats/timeseries?period=24h&metric=mails_sent
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "period": "24h",
    "metric": "mails_sent",
    "points": [
      {
        "timestamp": "2024-01-02T00:00:00Z",
        "value": 12
      },
      {
        "timestamp": "2024-01-02T01:00:00Z",
        "value": 8
      }
    ]
  }
}
```

#### System Health
```http
GET /api/dashboard/health
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "overall": "healthy",
    "services": {
      "smtp_server": "healthy",
      "exchange_connection": "healthy",
      "redis_connection": "warning",
      "disk_space": "healthy",
      "memory": "healthy",
      "cpu": "healthy"
    },
    "timestamp": "2024-01-02T15:30:00Z"
  }
}
```

#### Email Flow Analytics
```http
GET /api/analytics/email-flow
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "nodes": [
      {
        "id": "device1",
        "name": "Office Printer",
        "type": "device",
        "value": 145
      },
      {
        "id": "relay",
        "name": "SMTP Relay",
        "type": "relay",
        "value": 234
      },
      {
        "id": "exchange",
        "name": "Exchange Online",
        "type": "exchange",
        "value": 228
      }
    ],
    "links": [
      {
        "source": "device1",
        "target": "relay",
        "value": 145
      },
      {
        "source": "relay",
        "target": "exchange",
        "value": 145
      }
    ]
  },
  "timestamp": "2024-01-02T15:30:00Z"
}
```

### User Management (Admin Only)

#### List Users
```http
GET /api/users
```

**Response (200)**:
```json
{
  "success": true,
  "users": [
    {
      "id": "user123",
      "username": "admin",
      "role": "admin",
      "permissions": ["read", "write", "admin"],
      "twoFactorEnabled": true,
      "createdAt": "2024-01-01T12:00:00Z",
      "lastLogin": "2024-01-02T10:30:00Z",
      "failedAttempts": 0,
      "isLocked": false
    }
  ],
  "total": 3
}
```

#### Create User
```http
POST /api/users
Content-Type: application/json

{
  "username": "newuser",
  "password": "tempPassword123",
  "role": "operator",
  "permissions": ["read", "write"]
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "User created successfully",
  "user": {
    "id": "user124",
    "username": "newuser",
    "role": "operator",
    "permissions": ["read", "write"],
    "twoFactorEnabled": false,
    "createdAt": "2024-01-02T16:00:00Z"
  }
}
```

#### Update User
```http
PUT /api/users/user124
Content-Type: application/json

{
  "role": "admin",
  "permissions": ["read", "write", "admin"],
  "resetPassword": true,
  "newPassword": "newTempPassword456"
}
```

#### Reset User's 2FA
```http
POST /api/users/user124/reset-2fa
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Two-factor authentication reset successfully"
}
```

### System Administration

#### System Information
```http
GET /api/system/info
```

**Response (200)**:
```json
{
  "hostname": "smtp-relay-server",
  "platform": "linux",
  "osVersion": "Ubuntu 20.04.3 LTS",
  "arch": "x64",
  "uptime": 86400,
  "nodeVersion": "18.17.0",
  "memory": {
    "total": 8589934592,
    "used": 2147483648,
    "free": 6442450944
  },
  "disk": {
    "total": 107374182400,
    "used": 21474836480,
    "free": 85899345920
  },
  "cpu": {
    "cores": 4,
    "model": "Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz"
  },
  "network": {
    "ips": ["192.168.1.10", "127.0.0.1"],
    "hostname": "smtp-relay.local"
  },
  "app": {
    "version": "2.0.0",
    "path": "/opt/smtp-relay"
  },
  "ports": {
    "smtp": 25,
    "api": 3001,
    "dashboard": 3000
  },
  "services": {
    "smtp": "running",
    "api": "running",
    "dashboard": "running"
  }
}
```

### Exchange Configuration

#### Exchange Status
```http
GET /api/exchange-config/status
```

**Response (200)**:
```json
{
  "hasConfig": true,
  "hasTokens": true,
  "isConfigured": true,
  "authMethod": "oauth2",
  "apiMethod": "graph",
  "tenantId": "12345678-1234-1234-1234-123456789012",
  "clientId": "87654321-4321-4321-4321-210987654321",
  "accounts": [
    {
      "email": "relay@company.com",
      "displayName": "SMTP Relay Service",
      "isDefault": true
    }
  ],
  "defaultAccount": {
    "email": "relay@company.com",
    "displayName": "SMTP Relay Service"
  }
}
```

## WebSocket Events

### Connection
```javascript
const socket = io('ws://localhost:3001', {
  withCredentials: true // Include cookies for authentication
});

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('authenticated', (data) => {
  console.log('Authentication successful', data);
});
```

### Event Subscriptions

#### Dashboard Updates
```javascript
// Subscribe to dashboard updates
socket.emit('dashboard:subscribe');

// Listen for real-time statistics
socket.on('dashboard:stats:update', (data) => {
  console.log('Dashboard stats updated:', data);
});

// Listen for health status changes
socket.on('dashboard:health:update', (data) => {
  console.log('System health changed:', data);
});
```

#### Device Monitoring
```javascript
// Subscribe to device updates
socket.emit('devices:subscribe');

// Listen for device status changes
socket.on('device:status:changed', (data) => {
  console.log('Device status changed:', data);
  // data: { deviceId, oldStatus, newStatus, timestamp }
});

// Listen for new devices
socket.on('device:added', (device) => {
  console.log('New device added:', device);
});
```

#### Queue Monitoring
```javascript
// Subscribe to queue updates
socket.emit('queue:subscribe');

// Listen for queue size changes
socket.on('queue:size:changed', (data) => {
  console.log('Queue size changed:', data);
  // data: { pending, processing, failed, timestamp }
});

// Listen for new queue items
socket.on('queue:item:added', (item) => {
  console.log('New queue item:', item);
});
```

#### System Alerts
```javascript
// Listen for system alerts (no subscription needed)
socket.on('system:alert', (alert) => {
  console.log('System alert:', alert);
  // alert: { id, severity, type, message, timestamp }
});
```

### Client-to-Server Events

#### Data Requests
```javascript
// Request current dashboard stats
socket.emit('dashboard:request:stats', (response) => {
  console.log('Current stats:', response);
});

// Request device list
socket.emit('devices:request:list', (devices) => {
  console.log('Device list:', devices);
});
```

#### Actions (Admin/Operator Only)
```javascript
// Retry queue item
socket.emit('queue:action:retry', { id: 'queue123' }, (result) => {
  console.log('Retry result:', result);
});

// Trigger health check
socket.emit('system:action:health-check', (result) => {
  console.log('Health check result:', result);
});
```

## Example Client Implementation

### JavaScript/Node.js
```javascript
const axios = require('axios');

class SMTPRelayClient {
  constructor(baseURL, credentials) {
    this.client = axios.create({
      baseURL,
      withCredentials: true,
      timeout: 10000
    });
    
    this.credentials = credentials;
  }

  async login() {
    const response = await this.client.post('/auth/login', this.credentials);
    return response.data;
  }

  async getDevices() {
    const response = await this.client.get('/devices');
    return response.data;
  }

  async registerDevice(device) {
    const response = await this.client.post('/devices', device);
    return response.data;
  }

  async getQueueStats() {
    const response = await this.client.get('/queue');
    return response.data.stats;
  }

  async retryQueueItem(id) {
    const response = await this.client.post(`/queue/${id}/retry`);
    return response.data;
  }
}

// Usage
const client = new SMTPRelayClient('http://localhost:3001/api', {
  username: 'admin',
  password: 'admin123'
});

async function example() {
  try {
    await client.login();
    const devices = await client.getDevices();
    console.log('Devices:', devices);
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}
```

### Python
```python
import requests
import json

class SMTPRelayClient:
    def __init__(self, base_url, username, password):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.timeout = 10
        self.credentials = {'username': username, 'password': password}
    
    def login(self):
        response = self.session.post(
            f"{self.base_url}/auth/login",
            json=self.credentials
        )
        response.raise_for_status()
        return response.json()
    
    def get_devices(self):
        response = self.session.get(f"{self.base_url}/devices")
        response.raise_for_status()
        return response.json()
    
    def register_device(self, device):
        response = self.session.post(
            f"{self.base_url}/devices",
            json=device
        )
        response.raise_for_status()
        return response.json()

# Usage
client = SMTPRelayClient('http://localhost:3001/api', 'admin', 'admin123')
client.login()
devices = client.get_devices()
print(f"Found {len(devices)} devices")
```

## Best Practices

### Error Handling
Always check for error responses and handle them appropriately:

```javascript
try {
  const response = await fetch('/api/devices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(deviceData),
    credentials: 'include' // Include cookies
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`${error.code}: ${error.error}`);
  }

  const device = await response.json();
  return device;
} catch (error) {
  console.error('Failed to register device:', error.message);
  throw error;
}
```

### Rate Limit Handling
Implement exponential backoff for rate-limited requests:

```javascript
async function apiCallWithRetry(apiCall, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await apiCall();
    } catch (error) {
      if (error.status === 429 && attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
}
```

### WebSocket Reconnection
Implement automatic reconnection for WebSocket connections:

```javascript
class ReliableWebSocket {
  constructor(url, options = {}) {
    this.url = url;
    this.options = options;
    this.reconnectDelay = 1000;
    this.maxReconnectDelay = 30000;
    this.reconnectAttempts = 0;
    this.connect();
  }

  connect() {
    this.socket = io(this.url, this.options);

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectDelay = 1000;
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, don't reconnect
        return;
      }
      this.scheduleReconnect();
    });
  }

  scheduleReconnect() {
    this.reconnectAttempts++;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts),
      this.maxReconnectDelay
    );

    setTimeout(() => {
      console.log(`Reconnecting... (attempt ${this.reconnectAttempts})`);
      this.connect();
    }, delay);
  }
}
```

This API documentation provides comprehensive coverage of all endpoints and WebSocket events, enabling developers to integrate with the SMTP Relay system effectively.