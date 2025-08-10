# SMTP Relay API Guidelines

## Overview

This document provides comprehensive guidelines for implementing and consuming the SMTP Relay REST API. The API follows RESTful principles with additional considerations for security, consistency, and maintainability.

## API Design Principles

### 1. RESTful Design
- Use HTTP methods semantically (GET, POST, PUT, DELETE)
- Resources are nouns, actions are verbs in HTTP methods
- Use appropriate HTTP status codes
- Stateless request handling (except for session management)

### 2. Consistent URL Structure
```
/api/{version}/{resource}[/{id}][/{sub-resource}][/{action}]
```

Examples:
- `GET /api/v1/devices` - List all devices
- `GET /api/v1/devices/123` - Get specific device
- `GET /api/v1/devices/123/stats` - Get device statistics
- `POST /api/v1/queue/456/retry` - Retry queue item

### 3. Versioning Strategy
- **URL Path Versioning**: `/api/v1/`, `/api/v2/`
- **Version Header Support**: `API-Version: 1.0`
- **Backward Compatibility**: Maintain previous versions for at least 12 months
- **Deprecation Notice**: Provide 6-month advance notice via response headers

## Authentication & Authorization

### Authentication Methods

#### 1. Cookie-based JWT (Primary)
```javascript
// Login response sets secure HTTP-only cookies
POST /api/auth/login
Response Headers:
Set-Cookie: accessToken=eyJ...; HttpOnly; Secure; SameSite=Strict; Max-Age=900
Set-Cookie: refreshToken=eyJ...; HttpOnly; Secure; SameSite=Strict; Max-Age=604800; Path=/api/auth/refresh
```

#### 2. Bearer Token (Alternative)
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

#### 3. API Key (Service-to-Service)
```http
X-API-Key: sk_live_abc123def456...
```

### CSRF Protection
All state-changing requests require CSRF token:
```http
X-CSRF-Token: abc123def456...
```

Get CSRF token:
```http
GET /api/auth/csrf-token
Response: { "csrfToken": "abc123def456..." }
```

### Role-Based Access Control (RBAC)

#### User Roles
- **admin**: Full system access
- **operator**: Read/write operations, no configuration
- **viewer**: Read-only access

#### Permissions
- `READ_DEVICES`, `WRITE_DEVICES`, `CONFIGURE_DEVICES`
- `READ_QUEUE`, `WRITE_QUEUE`, `MANAGE_QUEUE`
- `READ_USERS`, `WRITE_USERS`, `MANAGE_USERS`
- `READ_ANALYTICS`, `EXPORT_ANALYTICS`
- `READ_SYSTEM`, `CONFIGURE_SYSTEM`
- `READ_LOGS`, `MANAGE_LOGS`

## Request/Response Format

### Content Types
- **Request**: `application/json` (primary), `multipart/form-data` (file uploads)
- **Response**: `application/json` (primary), `text/csv` (exports), `application/octet-stream` (binary)

### Request Headers (Required)
```http
Content-Type: application/json
X-CSRF-Token: abc123def456... (for POST/PUT/DELETE)
X-Request-ID: req_abc123def456... (optional, for tracing)
```

### Response Headers (Standard)
```http
Content-Type: application/json
X-Request-ID: req_abc123def456...
X-Rate-Limit-Limit: 100
X-Rate-Limit-Remaining: 95
X-Rate-Limit-Reset: 1640995200
Cache-Control: no-cache, no-store, must-revalidate (API endpoints)
```

## Standard Response Formats

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional success message",
  "timestamp": "2024-01-15T10:30:00Z",
  "pagination": {  // For paginated responses
    "limit": 50,
    "offset": 0,
    "total": 150,
    "hasMore": true
  }
}
```

### Error Response (RFC 7807 Problem Details)
```json
{
  "type": "https://docs.smtprelay.local/errors#validation-failed",
  "title": "Validation Failed",
  "status": 400,
  "detail": "The request body contains invalid fields",
  "instance": "/api/devices",
  "code": "VALIDATION_ERROR",
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req_abc123def456",
  "errors": [
    {
      "field": "name",
      "message": "Device name is required",
      "code": "REQUIRED_FIELD"
    },
    {
      "field": "ip",
      "message": "Invalid IP address format",
      "code": "INVALID_FORMAT"
    }
  ]
}
```

### Collection Response
```json
{
  "success": true,
  "data": [
    { "id": "1", "name": "Device 1", ... },
    { "id": "2", "name": "Device 2", ... }
  ],
  "meta": {
    "total": 150,
    "filtered": 25,
    "page": 1,
    "perPage": 25,
    "totalPages": 6
  },
  "links": {
    "first": "/api/devices?page=1",
    "prev": null,
    "next": "/api/devices?page=2",
    "last": "/api/devices?page=6"
  }
}
```

## HTTP Status Codes

### Success Codes
- `200 OK` - Successful GET, PUT requests
- `201 Created` - Successful POST (creation)
- `202 Accepted` - Async operation started
- `204 No Content` - Successful DELETE

### Client Error Codes
- `400 Bad Request` - Invalid request format/data
- `401 Unauthorized` - Authentication required/failed
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `405 Method Not Allowed` - HTTP method not supported
- `409 Conflict` - Resource conflict (duplicate)
- `422 Unprocessable Entity` - Valid format, invalid data
- `423 Locked` - Account locked
- `429 Too Many Requests` - Rate limit exceeded

### Server Error Codes
- `500 Internal Server Error` - Server error
- `502 Bad Gateway` - Upstream service error
- `503 Service Unavailable` - Service temporarily down
- `504 Gateway Timeout` - Timeout from upstream

## Pagination

### Cursor-based Pagination (Recommended)
```http
GET /api/devices?cursor=eyJpZCI6IjEyMyJ9&limit=25

Response:
{
  "data": [...],
  "pagination": {
    "cursor": "eyJpZCI6IjE0OCJ9",
    "hasMore": true,
    "limit": 25
  }
}
```

### Offset-based Pagination (Alternative)
```http
GET /api/devices?offset=50&limit=25

Response:
{
  "data": [...],
  "pagination": {
    "offset": 50,
    "limit": 25,
    "total": 150,
    "hasMore": true
  }
}
```

## Filtering and Sorting

### Filtering
```http
# Single filter
GET /api/devices?status=active

# Multiple filters
GET /api/devices?status=active&type=printer

# Date range filtering
GET /api/queue?created_after=2024-01-01T00:00:00Z&created_before=2024-01-31T23:59:59Z

# Text search
GET /api/devices?search=printer

# Complex filtering (using query operators)
GET /api/devices?emails_sent[gte]=100&last_seen[lt]=2024-01-01T00:00:00Z
```

### Sorting
```http
# Single sort
GET /api/devices?sort=name

# Descending sort
GET /api/devices?sort=-created_at

# Multiple sorts
GET /api/devices?sort=status,-last_seen,name
```

### Field Selection (Sparse Fieldsets)
```http
# Select specific fields
GET /api/devices?fields=id,name,status

# Exclude fields
GET /api/devices?fields=-metrics,-configuration
```

## Rate Limiting

### Rate Limit Headers
```http
X-Rate-Limit-Limit: 1000        # Requests per window
X-Rate-Limit-Remaining: 995     # Remaining requests
X-Rate-Limit-Reset: 1640995200  # Unix timestamp when limit resets
X-Rate-Limit-Window: 900        # Window size in seconds
```

### Rate Limit Policies
- **General API**: 500 requests per 15 minutes per IP
- **Authentication**: 20 requests per 15 minutes per IP
- **WebSocket**: 100 connections per IP
- **File Uploads**: 10 requests per minute per user
- **Export Operations**: 5 requests per hour per user

### Rate Limit Response
```json
{
  "type": "https://docs.smtprelay.local/errors#rate-limit-exceeded",
  "title": "Rate Limit Exceeded",
  "status": 429,
  "detail": "API rate limit exceeded",
  "retryAfter": 300,
  "limit": 100,
  "remaining": 0,
  "resetAt": "2024-01-15T10:35:00Z"
}
```

## Security Headers

### Request Security
```http
# Content Security Policy
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; ...

# HTTPS Enforcement
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload

# Content Type Protection
X-Content-Type-Options: nosniff

# Frame Protection
X-Frame-Options: SAMEORIGIN

# XSS Protection
X-XSS-Protection: 1; mode=block

# Referrer Policy
Referrer-Policy: strict-origin-when-cross-origin
```

### CORS Configuration
```http
Access-Control-Allow-Origin: https://smtprelay.company.com
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token, X-API-Key
Access-Control-Allow-Credentials: true
Access-Control-Max-Age: 86400
```

## Input Validation

### Validation Rules

#### String Fields
```javascript
{
  "name": {
    "type": "string",
    "minLength": 1,
    "maxLength": 100,
    "pattern": "^[a-zA-Z0-9\\s\\-_]+$",
    "trim": true,
    "required": true
  }
}
```

#### Numeric Fields
```javascript
{
  "port": {
    "type": "integer",
    "minimum": 1,
    "maximum": 65535,
    "required": true
  },
  "timeout": {
    "type": "number",
    "minimum": 0.1,
    "maximum": 300,
    "multipleOf": 0.1
  }
}
```

#### Email Validation
```javascript
{
  "email": {
    "type": "string",
    "format": "email",
    "maxLength": 254,
    "required": true
  }
}
```

#### IP Address Validation
```javascript
{
  "ip": {
    "type": "string",
    "format": "ipv4",
    "required": true
  }
}
```

### Sanitization
- **HTML**: Strip all HTML tags except for specific whitelisted content fields
- **SQL**: Use parameterized queries (not applicable for file-based storage)
- **XSS**: Escape special characters in output
- **Path Traversal**: Validate and sanitize file paths
- **Command Injection**: Validate all system commands

## Example API Requests

### Authentication Flow

#### 1. Login
```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "username": "admin",
  "password": "secure_password_123"
}

Response: 200 OK
{
  "success": true,
  "user": {
    "id": "user_123",
    "username": "admin",
    "role": "admin",
    "permissions": ["read", "write", "configure", "manage_users"],
    "twoFactorEnabled": true
  }
}
```

#### 2. Login with MFA
```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "username": "admin",
  "password": "secure_password_123"
}

Response: 200 OK
{
  "requiresTwoFactor": true,
  "mfaMethods": ["totp", "fido2"],
  "message": "Please provide MFA verification"
}

# Follow-up request with MFA token
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "username": "admin",
  "password": "secure_password_123",
  "totpToken": "123456"
}
```

### Device Management

#### 1. Create Device
```http
POST /api/devices HTTP/1.1
Content-Type: application/json
X-CSRF-Token: csrf_token_here

{
  "name": "HP Printer Floor 2",
  "ip": "192.168.2.100",
  "type": "printer",
  "port": 25,
  "auth": "none",
  "description": "Color laser printer in marketing department"
}

Response: 201 Created
{
  "success": true,
  "data": {
    "id": "device_456",
    "name": "HP Printer Floor 2",
    "ip": "192.168.2.100",
    "type": "printer",
    "status": "inactive",
    "port": 25,
    "auth": "none",
    "emailsSent": 0,
    "lastSeen": null,
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z"
  }
}
```

#### 2. Update Device
```http
PUT /api/devices/device_456 HTTP/1.1
Content-Type: application/json
X-CSRF-Token: csrf_token_here

{
  "name": "HP Color Printer Floor 2",
  "description": "Updated description"
}

Response: 200 OK
{
  "success": true,
  "data": {
    "id": "device_456",
    "name": "HP Color Printer Floor 2",
    "ip": "192.168.2.100",
    "type": "printer",
    "status": "active",
    "description": "Updated description",
    "updatedAt": "2024-01-15T11:45:00Z"
  }
}
```

#### 3. Get Device Statistics
```http
GET /api/devices/device_456/stats HTTP/1.1

Response: 200 OK
{
  "success": true,
  "data": {
    "deviceId": "device_456",
    "totalEmails": 1250,
    "successRate": 98.4,
    "avgResponseTime": 45.2,
    "lastHour": 12,
    "lastDay": 145,
    "lastWeek": 987,
    "healthStatus": "healthy",
    "lastError": null
  }
}
```

### Queue Management

#### 1. Get Queue Status
```http
GET /api/queue?status=pending&limit=25 HTTP/1.1

Response: 200 OK
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "queue_789",
        "messageId": "msg_abc123",
        "from": "printer@company.com",
        "to": "user@company.com",
        "subject": "Scan Report",
        "size": 524288,
        "status": "pending",
        "attempts": 0,
        "queuedAt": "2024-01-15T10:25:00Z",
        "nextRetry": null
      }
    ],
    "stats": {
      "total": 15,
      "pending": 8,
      "processing": 2,
      "completed": 3,
      "failed": 2
    },
    "status": "running"
  }
}
```

#### 2. Retry Queue Item
```http
POST /api/queue/queue_789/retry HTTP/1.1
X-CSRF-Token: csrf_token_here

Response: 200 OK
{
  "success": true,
  "message": "Queue item scheduled for retry",
  "item": {
    "id": "queue_789",
    "status": "pending",
    "attempts": 1,
    "nextRetry": "2024-01-15T10:31:00Z"
  }
}
```

### Analytics Data

#### 1. Get Time Series Data
```http
GET /api/analytics/time-series?range=24h&metric=emailVolume HTTP/1.1

Response: 200 OK
{
  "success": true,
  "data": {
    "emailVolume": [
      {
        "timestamp": "2024-01-15T09:00:00Z",
        "value": 45
      },
      {
        "timestamp": "2024-01-15T10:00:00Z",
        "value": 62
      }
    ]
  },
  "range": "24h",
  "timestamp": "2024-01-15T11:00:00Z"
}
```

#### 2. Export Analytics Data
```http
POST /api/analytics/export HTTP/1.1
Content-Type: application/json
X-CSRF-Token: csrf_token_here

{
  "format": "csv",
  "dataTypes": ["emailFlow", "deviceHealth"],
  "range": "7d"
}

Response: 200 OK
Content-Type: text/csv
Content-Disposition: attachment; filename="analytics-export-20240115.csv"

timestamp,device_id,emails_sent,success_rate,response_time
2024-01-15T10:00:00Z,device_456,25,98.5,45.2
...
```

## WebSocket Real-time Events

### Connection Authentication
```javascript
// Client-side connection with cookie authentication
const socket = io('/api/websocket', {
  withCredentials: true,
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('Connected to SMTP Relay WebSocket');
});

socket.on('authenticated', (data) => {
  console.log('WebSocket authenticated:', data.userId);
});
```

### Event Subscriptions
```javascript
// Subscribe to dashboard updates
socket.emit('dashboard:subscribe');

socket.on('dashboard:stats:update', (data) => {
  updateDashboard(data);
});

// Subscribe to device status changes
socket.emit('devices:subscribe');

socket.on('device:status:changed', (data) => {
  updateDeviceStatus(data.deviceId, data.newStatus);
});

// Subscribe to queue updates
socket.emit('queue:subscribe');

socket.on('queue:size:changed', (data) => {
  updateQueueStats(data);
});

// System alerts
socket.on('system:alert', (alert) => {
  showAlert(alert);
});
```

## Error Handling Best Practices

### Client-side Error Handling
```javascript
async function apiRequest(endpoint, options = {}) {
  try {
    const response = await fetch(`/api${endpoint}`, {
      credentials: 'include', // Include cookies
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': await getCsrfToken(),
        ...options.headers
      },
      ...options
    });

    if (!response.ok) {
      const error = await response.json();
      throw new APIError(error);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof APIError) {
      handleAPIError(error);
    } else {
      handleNetworkError(error);
    }
    throw error;
  }
}

class APIError extends Error {
  constructor(errorResponse) {
    super(errorResponse.title || errorResponse.error);
    this.status = errorResponse.status;
    this.code = errorResponse.code;
    this.details = errorResponse.errors || [];
    this.instance = errorResponse.instance;
  }
}

function handleAPIError(error) {
  switch (error.status) {
    case 401:
      // Redirect to login
      window.location.href = '/login';
      break;
    case 403:
      showError('You do not have permission to perform this action');
      break;
    case 422:
      showValidationErrors(error.details);
      break;
    case 429:
      showError('Too many requests. Please try again later.');
      break;
    default:
      showError(error.message);
  }
}
```

## Performance Guidelines

### Caching Strategy
```http
# Static resources (long-term caching)
Cache-Control: public, max-age=31536000, immutable

# API responses (no caching)
Cache-Control: no-cache, no-store, must-revalidate
Pragma: no-cache
Expires: 0

# Conditional requests
ETag: "abc123def456"
If-None-Match: "abc123def456"
```

### Request Optimization
- Use field selection to reduce payload size
- Implement pagination for large datasets
- Use compression (gzip, brotli)
- Bundle related requests where possible
- Use WebSocket for real-time data instead of polling

### Response Optimization
- Keep response payloads minimal
- Use appropriate data types (numbers vs strings)
- Implement response compression
- Use CDN for static assets
- Implement proper HTTP caching headers

## Monitoring and Observability

### Request Tracing
```http
X-Request-ID: req_abc123def456  # Include in all requests
X-Trace-ID: trace_xyz789       # For distributed tracing
```

### Metrics Collection
- Request duration and count
- Error rates by endpoint
- Authentication success/failure rates
- Rate limit hit rates
- WebSocket connection counts
- Queue processing metrics

### Health Check Endpoints
```http
GET /api/health
Response: 200 OK
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00Z",
  "uptime": 86400,
  "version": "2.0.0"
}

GET /api/health/detailed
Response: 200 OK
{
  "status": "healthy",
  "services": {
    "database": "healthy",
    "exchange": "healthy",
    "queue": "healthy",
    "websocket": "healthy"
  },
  "metrics": {
    "activeConnections": 45,
    "queueDepth": 12,
    "memoryUsage": 67.2,
    "cpuUsage": 23.1
  }
}
```

## Migration and Deprecation

### API Versioning Strategy
1. **Semantic Versioning**: Major.Minor.Patch
2. **Deprecation Timeline**: 6 months notice, 12 months support
3. **Breaking Changes**: Only in major versions
4. **Backward Compatibility**: Maintain for at least one major version

### Deprecation Headers
```http
Deprecated: true
Sunset: Wed, 15 Jan 2025 10:30:00 GMT
Link: </api/v2/devices>; rel="successor-version"
Warning: 299 - "This API version is deprecated"
```

### Migration Guide Template
```markdown
## Migrating from v1 to v2

### Breaking Changes
1. Authentication now requires CSRF tokens for all state-changing requests
2. Error responses now follow RFC 7807 format
3. Pagination changed from page-based to cursor-based

### New Features
1. WebSocket real-time updates
2. Enhanced MFA support (FIDO2)
3. Advanced analytics endpoints

### Migration Steps
1. Update authentication to include CSRF tokens
2. Update error handling to parse new error format
3. Update pagination logic for cursor-based pagination
```

This comprehensive API guideline ensures consistent, secure, and maintainable API implementation that supports all the features identified in the original system while following modern best practices.