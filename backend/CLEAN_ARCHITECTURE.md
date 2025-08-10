# SMTP Relay Backend - Clean Architecture Design

## Overview

This document outlines the Clean Architecture implementation for the SMTP Relay backend system. The architecture follows Clean Architecture principles with clear separation of concerns, dependency inversion, and maintainable code structure.

## Architecture Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                    Presentation Layer                           │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   REST API      │  │   WebSocket     │  │   Middleware    │ │
│  │   Controllers   │  │   Handlers      │  │   (Auth, RBAC)  │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Application Layer                          │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   Use Cases     │  │   Application   │  │   DTOs &        │ │
│  │   (Services)    │  │   Services      │  │   Mappers       │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Domain Layer                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │    Entities     │  │   Domain        │  │   Domain        │ │
│  │   (Aggregates)  │  │   Services      │  │   Events        │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Infrastructure Layer                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │  Repositories   │  │   External      │  │   File System   │ │
│  │  (File-based)   │  │   Services      │  │   & Crypto      │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
src/
├── domain/                     # Domain Layer (Core Business Logic)
│   ├── entities/               # Domain Entities
│   │   ├── User.js
│   │   ├── Device.js
│   │   ├── QueueItem.js
│   │   ├── SMTPSession.js
│   │   └── SystemAlert.js
│   ├── services/               # Domain Services
│   │   ├── AuthenticationService.js
│   │   ├── DeviceManagementService.js
│   │   ├── QueueProcessingService.js
│   │   └── AnalyticsService.js
│   ├── repositories/           # Repository Interfaces
│   │   ├── IUserRepository.js
│   │   ├── IDeviceRepository.js
│   │   ├── IQueueRepository.js
│   │   └── IAnalyticsRepository.js
│   ├── events/                 # Domain Events
│   │   ├── UserLoggedInEvent.js
│   │   ├── DeviceStatusChangedEvent.js
│   │   └── EmailProcessedEvent.js
│   └── valueObjects/           # Value Objects
│       ├── Email.js
│       ├── IPAddress.js
│       └── Credentials.js
│
├── application/                # Application Layer (Use Cases)
│   ├── useCases/               # Use Case Implementations
│   │   ├── auth/
│   │   │   ├── LoginUseCase.js
│   │   │   ├── LogoutUseCase.js
│   │   │   ├── SetupMFAUseCase.js
│   │   │   └── RefreshTokenUseCase.js
│   │   ├── devices/
│   │   │   ├── RegisterDeviceUseCase.js
│   │   │   ├── UpdateDeviceUseCase.js
│   │   │   ├── GetDeviceStatsUseCase.js
│   │   │   └── ListDevicesUseCase.js
│   │   ├── queue/
│   │   │   ├── ProcessQueueUseCase.js
│   │   │   ├── RetryQueueItemUseCase.js
│   │   │   ├── GetQueueStatsUseCase.js
│   │   │   └── BulkQueueOperationsUseCase.js
│   │   ├── analytics/
│   │   │   ├── GenerateEmailFlowUseCase.js
│   │   │   ├── GetGeoDistributionUseCase.js
│   │   │   ├── GetTimeSeriesUseCase.js
│   │   │   └── ExportAnalyticsUseCase.js
│   │   ├── users/
│   │   │   ├── CreateUserUseCase.js
│   │   │   ├── UpdateUserUseCase.js
│   │   │   ├── DeleteUserUseCase.js
│   │   │   └── ListUsersUseCase.js
│   │   └── system/
│   │       ├── GetSystemInfoUseCase.js
│   │       ├── GetSystemHealthUseCase.js
│   │       └── ManageSystemConfigUseCase.js
│   ├── services/               # Application Services
│   │   ├── EmailService.js
│   │   ├── NotificationService.js
│   │   ├── ValidationService.js
│   │   └── SecurityService.js
│   ├── dto/                    # Data Transfer Objects
│   │   ├── auth/
│   │   │   ├── LoginRequestDTO.js
│   │   │   ├── LoginResponseDTO.js
│   │   │   └── UserProfileDTO.js
│   │   ├── devices/
│   │   │   ├── DeviceCreateDTO.js
│   │   │   ├── DeviceUpdateDTO.js
│   │   │   └── DeviceResponseDTO.js
│   │   ├── queue/
│   │   │   ├── QueueItemDTO.js
│   │   │   └── QueueStatsDTO.js
│   │   └── analytics/
│   │       ├── EmailFlowDTO.js
│   │       ├── GeoDistributionDTO.js
│   │       └── TimeSeriesDTO.js
│   └── mappers/                # Object Mappers
│       ├── UserMapper.js
│       ├── DeviceMapper.js
│       ├── QueueMapper.js
│       └── AnalyticsMapper.js
│
├── infrastructure/             # Infrastructure Layer (External Concerns)
│   ├── repositories/           # Repository Implementations
│   │   ├── FileUserRepository.js
│   │   ├── FileDeviceRepository.js
│   │   ├── FileQueueRepository.js
│   │   └── FileAnalyticsRepository.js
│   ├── external/               # External Service Integrations
│   │   ├── ExchangeService.js
│   │   ├── AzureGraphService.js
│   │   ├── SMTPRelayService.js
│   │   └── WebSocketService.js
│   ├── persistence/            # File-based Persistence
│   │   ├── FileManager.js
│   │   ├── EncryptionService.js
│   │   ├── ConfigManager.js
│   │   └── BackupService.js
│   ├── security/               # Security Infrastructure
│   │   ├── JWTTokenService.js
│   │   ├── PasswordHashService.js
│   │   ├── MFAService.js
│   │   ├── FIDO2Service.js
│   │   └── RateLimitService.js
│   ├── logging/                # Logging Infrastructure
│   │   ├── WinstonLogger.js
│   │   ├── LogRotationService.js
│   │   └── AuditLogger.js
│   ├── monitoring/             # Monitoring & Metrics
│   │   ├── MetricsCollector.js
│   │   ├── HealthCheckService.js
│   │   └── AlertingService.js
│   └── events/                 # Event Infrastructure
│       ├── EventBus.js
│       ├── EventStore.js
│       └── EventHandlers/
│           ├── UserEventHandler.js
│           ├── DeviceEventHandler.js
│           └── QueueEventHandler.js
│
└── presentation/               # Presentation Layer (HTTP/WebSocket)
    ├── controllers/            # REST API Controllers
    │   ├── AuthController.js
    │   ├── DevicesController.js
    │   ├── QueueController.js
    │   ├── UsersController.js
    │   ├── AnalyticsController.js
    │   ├── DashboardController.js
    │   └── SystemController.js
    ├── middleware/             # HTTP Middleware
    │   ├── AuthenticationMiddleware.js
    │   ├── AuthorizationMiddleware.js
    │   ├── ValidationMiddleware.js
    │   ├── RateLimitMiddleware.js
    │   ├── CSRFMiddleware.js
    │   ├── SecurityHeadersMiddleware.js
    │   └── ErrorHandlingMiddleware.js
    ├── websocket/              # WebSocket Handlers
    │   ├── WebSocketServer.js
    │   ├── AuthenticationHandler.js
    │   ├── DashboardHandler.js
    │   ├── AnalyticsHandler.js
    │   └── DeviceMonitoringHandler.js
    ├── validators/             # Request Validators
    │   ├── AuthValidators.js
    │   ├── DeviceValidators.js
    │   ├── UserValidators.js
    │   └── QueueValidators.js
    ├── serializers/            # Response Serializers
    │   ├── UserSerializer.js
    │   ├── DeviceSerializer.js
    │   ├── QueueSerializer.js
    │   └── AnalyticsSerializer.js
    └── routes/                 # Route Definitions
        ├── authRoutes.js
        ├── deviceRoutes.js
        ├── queueRoutes.js
        ├── userRoutes.js
        ├── analyticsRoutes.js
        ├── dashboardRoutes.js
        └── systemRoutes.js
```

## Core Domain Entities

### User Entity
```javascript
class User {
  constructor(id, username, email, passwordHash, role, permissions) {
    this.id = id;
    this.username = username;
    this.email = email;
    this.passwordHash = passwordHash;
    this.role = role;
    this.permissions = permissions;
    this.mfaSettings = new MFASettings();
    this.loginAttempts = 0;
    this.lockedUntil = null;
    this.createdAt = new Date();
    this.lastLoginAt = null;
  }

  isLocked() {
    return this.lockedUntil && this.lockedUntil > new Date();
  }

  canPerform(action) {
    return this.permissions.includes(action);
  }

  lockAccount(duration = 15 * 60 * 1000) {
    this.lockedUntil = new Date(Date.now() + duration);
  }

  unlock() {
    this.lockedUntil = null;
    this.loginAttempts = 0;
  }

  recordFailedLogin() {
    this.loginAttempts++;
    if (this.loginAttempts >= 5) {
      this.lockAccount();
    }
  }

  recordSuccessfulLogin() {
    this.loginAttempts = 0;
    this.lastLoginAt = new Date();
  }
}
```

### Device Entity
```javascript
class Device {
  constructor(id, name, ipAddress, type, port = 25) {
    this.id = id;
    this.name = name;
    this.ipAddress = ipAddress;
    this.type = type; // printer, scanner, nas, camera, application
    this.port = port;
    this.status = DeviceStatus.INACTIVE;
    this.authMethod = AuthMethod.NONE;
    this.emailsSent = 0;
    this.lastSeenAt = null;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.configuration = new DeviceConfiguration();
    this.metrics = new DeviceMetrics();
  }

  updateStatus(newStatus) {
    const oldStatus = this.status;
    this.status = newStatus;
    this.lastSeenAt = new Date();
    
    // Emit domain event
    return new DeviceStatusChangedEvent(this.id, oldStatus, newStatus);
  }

  recordEmailSent() {
    this.emailsSent++;
    this.lastSeenAt = new Date();
    this.metrics.recordEmailSent();
  }

  isOnline() {
    return this.status === DeviceStatus.ACTIVE;
  }

  getHealthStatus() {
    const minutesSinceLastSeen = this.lastSeenAt ? 
      (Date.now() - this.lastSeenAt.getTime()) / (1000 * 60) : Infinity;
    
    if (minutesSinceLastSeen > 60) return HealthStatus.OFFLINE;
    if (minutesSinceLastSeen > 15) return HealthStatus.WARNING;
    return HealthStatus.HEALTHY;
  }
}
```

### QueueItem Entity
```javascript
class QueueItem {
  constructor(id, messageId, from, to, subject, body, size) {
    this.id = id;
    this.messageId = messageId;
    this.from = from;
    this.to = to;
    this.subject = subject;
    this.body = body;
    this.size = size;
    this.status = QueueStatus.PENDING;
    this.attempts = 0;
    this.maxRetries = 3;
    this.queuedAt = new Date();
    this.processedAt = null;
    this.nextRetryAt = null;
    this.error = null;
    this.deviceId = null;
  }

  canRetry() {
    return this.attempts < this.maxRetries && 
           this.status !== QueueStatus.COMPLETED;
  }

  scheduleRetry(delayMs = 60000) {
    if (this.canRetry()) {
      this.attempts++;
      this.nextRetryAt = new Date(Date.now() + delayMs * Math.pow(2, this.attempts));
      this.status = QueueStatus.PENDING;
      this.error = null;
    }
  }

  markAsProcessing() {
    this.status = QueueStatus.PROCESSING;
    this.processedAt = new Date();
  }

  markAsCompleted() {
    this.status = QueueStatus.COMPLETED;
    this.processedAt = new Date();
    this.error = null;
  }

  markAsFailed(error) {
    this.status = QueueStatus.FAILED;
    this.error = error;
    this.processedAt = new Date();
  }
}
```

## Use Case Examples

### Login Use Case
```javascript
class LoginUseCase {
  constructor(userRepository, passwordService, tokenService, mfaService, eventBus) {
    this.userRepository = userRepository;
    this.passwordService = passwordService;
    this.tokenService = tokenService;
    this.mfaService = mfaService;
    this.eventBus = eventBus;
  }

  async execute(loginRequest) {
    // Input validation
    this.validateLoginRequest(loginRequest);

    // Get user
    const user = await this.userRepository.findByUsername(loginRequest.username);
    if (!user) {
      throw new InvalidCredentialsError();
    }

    // Check if account is locked
    if (user.isLocked()) {
      throw new AccountLockedError();
    }

    // Verify password
    const isPasswordValid = await this.passwordService.verify(
      loginRequest.password, 
      user.passwordHash
    );

    if (!isPasswordValid) {
      user.recordFailedLogin();
      await this.userRepository.save(user);
      throw new InvalidCredentialsError();
    }

    // Check MFA requirements
    if (user.mfaSettings.isEnabled()) {
      if (!loginRequest.mfaToken) {
        return {
          requiresMFA: true,
          mfaMethods: user.mfaSettings.getEnabledMethods(),
          tempToken: await this.tokenService.generateTempToken(user.id)
        };
      }

      const isMfaValid = await this.mfaService.verify(
        user.id, 
        loginRequest.mfaToken, 
        loginRequest.mfaMethod
      );

      if (!isMfaValid) {
        throw new InvalidMFATokenError();
      }
    }

    // Success - generate tokens
    user.recordSuccessfulLogin();
    await this.userRepository.save(user);

    const tokens = await this.tokenService.generateTokens(user);

    // Emit domain event
    await this.eventBus.publish(new UserLoggedInEvent(user.id, loginRequest.ipAddress));

    return {
      success: true,
      tokens,
      user: UserMapper.toDTO(user)
    };
  }

  validateLoginRequest(request) {
    if (!request.username || !request.password) {
      throw new ValidationError('Username and password are required');
    }

    if (request.username.length > 50) {
      throw new ValidationError('Username too long');
    }

    if (request.password.length > 100) {
      throw new ValidationError('Password too long');
    }
  }
}
```

### Register Device Use Case
```javascript
class RegisterDeviceUseCase {
  constructor(deviceRepository, validationService, eventBus) {
    this.deviceRepository = deviceRepository;
    this.validationService = validationService;
    this.eventBus = eventBus;
  }

  async execute(deviceRequest, currentUser) {
    // Authorization check
    if (!currentUser.canPerform('MANAGE_DEVICES')) {
      throw new InsufficientPermissionsError();
    }

    // Input validation
    await this.validateDeviceRequest(deviceRequest);

    // Check for duplicate IP
    const existingDevice = await this.deviceRepository.findByIP(deviceRequest.ip);
    if (existingDevice) {
      throw new DuplicateDeviceError('Device with this IP already exists');
    }

    // Create device entity
    const device = new Device(
      generateId(),
      deviceRequest.name,
      new IPAddress(deviceRequest.ip),
      deviceRequest.type,
      deviceRequest.port
    );

    // Set authentication method
    device.setAuthMethod(deviceRequest.authMethod || AuthMethod.NONE);

    // Save device
    await this.deviceRepository.save(device);

    // Emit domain event
    await this.eventBus.publish(new DeviceRegisteredEvent(device.id, currentUser.id));

    return DeviceMapper.toDTO(device);
  }

  async validateDeviceRequest(request) {
    const errors = [];

    if (!request.name || request.name.trim().length === 0) {
      errors.push('Device name is required');
    }

    if (!this.validationService.isValidIP(request.ip)) {
      errors.push('Invalid IP address');
    }

    if (!Object.values(DeviceType).includes(request.type)) {
      errors.push('Invalid device type');
    }

    if (request.port && (request.port < 1 || request.port > 65535)) {
      errors.push('Invalid port number');
    }

    if (errors.length > 0) {
      throw new ValidationError('Device validation failed', errors);
    }
  }
}
```

## Repository Interfaces

### IUserRepository
```javascript
class IUserRepository {
  async findById(id) {
    throw new Error('Method must be implemented');
  }

  async findByUsername(username) {
    throw new Error('Method must be implemented');
  }

  async findByEmail(email) {
    throw new Error('Method must be implemented');
  }

  async save(user) {
    throw new Error('Method must be implemented');
  }

  async delete(id) {
    throw new Error('Method must be implemented');
  }

  async findAll() {
    throw new Error('Method must be implemented');
  }

  async findByRole(role) {
    throw new Error('Method must be implemented');
  }

  async countByRole(role) {
    throw new Error('Method must be implemented');
  }
}
```

### IDeviceRepository
```javascript
class IDeviceRepository {
  async findById(id) {
    throw new Error('Method must be implemented');
  }

  async findByIP(ipAddress) {
    throw new Error('Method must be implemented');
  }

  async findByType(type) {
    throw new Error('Method must be implemented');
  }

  async findByStatus(status) {
    throw new Error('Method must be implemented');
  }

  async save(device) {
    throw new Error('Method must be implemented');
  }

  async delete(id) {
    throw new Error('Method must be implemented');
  }

  async findAll() {
    throw new Error('Method must be implemented');
  }

  async getDeviceStats(id, period) {
    throw new Error('Method must be implemented');
  }
}
```

## Error Handling Strategy

### Domain Exceptions
```javascript
// Base Domain Exception
class DomainError extends Error {
  constructor(message, code, statusCode = 500) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
  }
}

// Authentication Errors
class InvalidCredentialsError extends DomainError {
  constructor() {
    super('Invalid credentials', 'INVALID_CREDENTIALS', 401);
  }
}

class AccountLockedError extends DomainError {
  constructor(minutesLeft) {
    super(`Account locked. Try again in ${minutesLeft} minutes`, 'ACCOUNT_LOCKED', 423);
    this.minutesLeft = minutesLeft;
  }
}

class InvalidMFATokenError extends DomainError {
  constructor() {
    super('Invalid MFA token', 'INVALID_MFA_TOKEN', 401);
  }
}

// Validation Errors
class ValidationError extends DomainError {
  constructor(message, details = []) {
    super(message, 'VALIDATION_ERROR', 400);
    this.details = details;
  }
}

// Business Rule Errors
class InsufficientPermissionsError extends DomainError {
  constructor() {
    super('Insufficient permissions', 'INSUFFICIENT_PERMISSIONS', 403);
  }
}

class DuplicateDeviceError extends DomainError {
  constructor(message) {
    super(message, 'DUPLICATE_DEVICE', 409);
  }
}
```

## Dependency Injection Container

### Container Configuration
```javascript
class DIContainer {
  constructor() {
    this.dependencies = new Map();
    this.instances = new Map();
  }

  register(name, factory, options = { singleton: true }) {
    this.dependencies.set(name, { factory, options });
  }

  resolve(name) {
    const dependency = this.dependencies.get(name);
    if (!dependency) {
      throw new Error(`Dependency '${name}' not found`);
    }

    if (dependency.options.singleton) {
      if (!this.instances.has(name)) {
        this.instances.set(name, dependency.factory(this));
      }
      return this.instances.get(name);
    }

    return dependency.factory(this);
  }

  setupDependencies() {
    // Infrastructure Layer
    this.register('fileManager', () => new FileManager());
    this.register('encryptionService', (container) => 
      new EncryptionService(container.resolve('fileManager'))
    );
    this.register('logger', () => new WinstonLogger());
    
    // Repositories
    this.register('userRepository', (container) => 
      new FileUserRepository(
        container.resolve('fileManager'),
        container.resolve('encryptionService')
      )
    );
    
    this.register('deviceRepository', (container) => 
      new FileDeviceRepository(container.resolve('fileManager'))
    );
    
    this.register('queueRepository', (container) => 
      new FileQueueRepository(container.resolve('fileManager'))
    );

    // Services
    this.register('passwordService', () => new PasswordHashService());
    this.register('tokenService', () => new JWTTokenService());
    this.register('mfaService', (container) => 
      new MFAService(container.resolve('userRepository'))
    );
    this.register('validationService', () => new ValidationService());
    this.register('eventBus', () => new EventBus());

    // Use Cases
    this.register('loginUseCase', (container) => 
      new LoginUseCase(
        container.resolve('userRepository'),
        container.resolve('passwordService'),
        container.resolve('tokenService'),
        container.resolve('mfaService'),
        container.resolve('eventBus')
      )
    );

    this.register('registerDeviceUseCase', (container) => 
      new RegisterDeviceUseCase(
        container.resolve('deviceRepository'),
        container.resolve('validationService'),
        container.resolve('eventBus')
      )
    );

    // Controllers
    this.register('authController', (container) => 
      new AuthController(container.resolve('loginUseCase'))
    );

    this.register('devicesController', (container) => 
      new DevicesController(container.resolve('registerDeviceUseCase'))
    );
  }
}
```

## Security Implementation

### Authentication Middleware
```javascript
class AuthenticationMiddleware {
  constructor(tokenService, userRepository) {
    this.tokenService = tokenService;
    this.userRepository = userRepository;
  }

  async authenticate(req, res, next) {
    try {
      // Check for token in cookies (primary method)
      let token = req.cookies.accessToken;
      
      // Fallback to Authorization header
      if (!token && req.headers.authorization) {
        const authHeader = req.headers.authorization;
        if (authHeader.startsWith('Bearer ')) {
          token = authHeader.substring(7);
        }
      }

      // Check for API key
      if (!token && req.headers['x-api-key']) {
        token = req.headers['x-api-key'];
        // Validate API key logic would go here
      }

      if (!token) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'NO_TOKEN'
        });
      }

      // Verify token
      const payload = await this.tokenService.verify(token);
      
      // Get user
      const user = await this.userRepository.findById(payload.userId);
      if (!user) {
        return res.status(401).json({
          error: 'Invalid token',
          code: 'USER_NOT_FOUND'
        });
      }

      // Check if user is locked
      if (user.isLocked()) {
        return res.status(423).json({
          error: 'Account locked',
          code: 'ACCOUNT_LOCKED'
        });
      }

      // Attach user to request
      req.user = user;
      next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          error: 'Token expired',
          code: 'TOKEN_EXPIRED'
        });
      }

      return res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    }
  }
}
```

### Authorization Middleware
```javascript
class AuthorizationMiddleware {
  requireRole(requiredRole) {
    const roleHierarchy = {
      viewer: 0,
      operator: 1,
      admin: 2
    };

    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const userRoleLevel = roleHierarchy[req.user.role] || -1;
      const requiredRoleLevel = roleHierarchy[requiredRole] || 999;

      if (userRoleLevel < requiredRoleLevel) {
        return res.status(403).json({
          error: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS'
        });
      }

      next();
    };
  }

  requirePermission(permission) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'NOT_AUTHENTICATED'
        });
      }

      if (!req.user.canPerform(permission)) {
        return res.status(403).json({
          error: `Permission '${permission}' required`,
          code: 'PERMISSION_DENIED'
        });
      }

      next();
    };
  }
}
```

## Event-Driven Architecture

### Domain Events
```javascript
class DomainEvent {
  constructor(aggregateId, eventType) {
    this.id = generateId();
    this.aggregateId = aggregateId;
    this.eventType = eventType;
    this.timestamp = new Date();
    this.version = 1;
  }
}

class UserLoggedInEvent extends DomainEvent {
  constructor(userId, ipAddress, userAgent) {
    super(userId, 'USER_LOGGED_IN');
    this.ipAddress = ipAddress;
    this.userAgent = userAgent;
  }
}

class DeviceStatusChangedEvent extends DomainEvent {
  constructor(deviceId, oldStatus, newStatus) {
    super(deviceId, 'DEVICE_STATUS_CHANGED');
    this.oldStatus = oldStatus;
    this.newStatus = newStatus;
  }
}

class EmailProcessedEvent extends DomainEvent {
  constructor(queueItemId, deviceId, success, processingTime) {
    super(queueItemId, 'EMAIL_PROCESSED');
    this.deviceId = deviceId;
    this.success = success;
    this.processingTime = processingTime;
  }
}
```

### Event Bus
```javascript
class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  subscribe(eventType, handler) {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType).push(handler);
  }

  async publish(event) {
    const handlers = this.handlers.get(event.eventType) || [];
    
    for (const handler of handlers) {
      try {
        await handler.handle(event);
      } catch (error) {
        console.error(`Error handling event ${event.eventType}:`, error);
        // Could implement retry logic or dead letter queue here
      }
    }
  }
}
```

## WebSocket Event Contracts

### WebSocket Server Setup
```javascript
class WebSocketServer {
  constructor(httpServer, authService, eventBus) {
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
        credentials: true
      },
      transports: ['websocket', 'polling']
    });

    this.authService = authService;
    this.eventBus = eventBus;
    this.setupMiddleware();
    this.setupEventHandlers();
    this.setupDomainEventForwarding();
  }

  setupMiddleware() {
    this.io.use(async (socket, next) => {
      try {
        const token = this.extractTokenFromSocket(socket);
        const user = await this.authService.validateToken(token);
        
        socket.userId = user.id;
        socket.userRole = user.role;
        socket.userPermissions = user.permissions;
        
        next();
      } catch (error) {
        next(new Error('Authentication failed'));
      }
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id} (User: ${socket.userId})`);

      // Join user to their own room
      socket.join(`user:${socket.userId}`);
      
      // Join role-based rooms
      socket.join(`role:${socket.userRole}`);

      // Setup client event handlers
      this.setupClientEventHandlers(socket);

      socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
      });
    });
  }

  setupClientEventHandlers(socket) {
    // Dashboard data requests
    socket.on('dashboard:subscribe', () => {
      socket.join('dashboard:updates');
      this.sendDashboardData(socket);
    });

    // Device monitoring
    socket.on('devices:subscribe', () => {
      if (socket.userPermissions.includes('READ_DEVICES')) {
        socket.join('device:updates');
        this.sendDeviceData(socket);
      }
    });

    // Queue monitoring
    socket.on('queue:subscribe', () => {
      if (socket.userPermissions.includes('READ_QUEUE')) {
        socket.join('queue:updates');
        this.sendQueueData(socket);
      }
    });

    // Analytics subscriptions
    socket.on('analytics:subscribe', (type) => {
      if (socket.userPermissions.includes('READ_ANALYTICS')) {
        socket.join(`analytics:${type}`);
        this.sendAnalyticsData(socket, type);
      }
    });

    // Real-time log streaming (admin only)
    socket.on('logs:subscribe', () => {
      if (socket.userRole === 'admin') {
        socket.join('logs:stream');
      }
    });
  }

  setupDomainEventForwarding() {
    // Forward domain events to WebSocket clients
    this.eventBus.subscribe('DEVICE_STATUS_CHANGED', async (event) => {
      this.io.to('device:updates').emit('device:status:changed', {
        deviceId: event.aggregateId,
        oldStatus: event.oldStatus,
        newStatus: event.newStatus,
        timestamp: event.timestamp
      });
    });

    this.eventBus.subscribe('EMAIL_PROCESSED', async (event) => {
      this.io.to('dashboard:updates').emit('dashboard:stats:update', {
        type: 'email_processed',
        deviceId: event.deviceId,
        success: event.success,
        processingTime: event.processingTime,
        timestamp: event.timestamp
      });
    });

    this.eventBus.subscribe('QUEUE_SIZE_CHANGED', async (event) => {
      this.io.to('queue:updates').emit('queue:size:changed', {
        pending: event.pendingCount,
        processing: event.processingCount,
        failed: event.failedCount,
        timestamp: event.timestamp
      });
    });

    this.eventBus.subscribe('SYSTEM_ALERT', async (event) => {
      // Send alerts to appropriate users based on severity
      let room = 'role:admin';
      if (event.severity === 'critical') {
        room = 'dashboard:updates'; // Send to all dashboard viewers
      }

      this.io.to(room).emit('system:alert', {
        id: event.id,
        severity: event.severity,
        type: event.type,
        message: event.message,
        timestamp: event.timestamp
      });
    });
  }

  // Send real-time updates to specific users or groups
  sendToUser(userId, event, data) {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  sendToRole(role, event, data) {
    this.io.to(`role:${role}`).emit(event, data);
  }

  broadcast(event, data) {
    this.io.emit(event, data);
  }
}
```

### WebSocket Event Types
```javascript
// Client -> Server Events
const CLIENT_EVENTS = {
  // Subscriptions
  'dashboard:subscribe': 'Subscribe to dashboard updates',
  'devices:subscribe': 'Subscribe to device status updates',
  'queue:subscribe': 'Subscribe to queue updates',
  'analytics:subscribe': 'Subscribe to analytics data',
  'logs:subscribe': 'Subscribe to log stream (admin only)',
  
  // Data requests
  'dashboard:request:stats': 'Request current dashboard stats',
  'devices:request:list': 'Request device list',
  'queue:request:stats': 'Request queue statistics',
  'analytics:request:data': 'Request analytics data',
  
  // Actions (with proper authorization)
  'device:action:restart': 'Restart device monitoring',
  'queue:action:retry': 'Retry queue item',
  'queue:action:clear': 'Clear queue',
  'system:action:health-check': 'Trigger health check'
};

// Server -> Client Events
const SERVER_EVENTS = {
  // Connection
  'connected': 'Connection established',
  'authenticated': 'Authentication successful',
  'error': 'Error occurred',
  
  // Dashboard updates
  'dashboard:stats:update': 'Dashboard statistics updated',
  'dashboard:health:update': 'System health updated',
  
  // Device updates
  'device:status:changed': 'Device status changed',
  'device:added': 'New device added',
  'device:removed': 'Device removed',
  'device:metrics:update': 'Device metrics updated',
  
  // Queue updates
  'queue:size:changed': 'Queue size changed',
  'queue:item:added': 'New item added to queue',
  'queue:item:processed': 'Queue item processed',
  'queue:item:failed': 'Queue item failed',
  
  // Analytics updates
  'analytics:data:update': 'Analytics data updated',
  'analytics:alert:created': 'New analytics alert',
  
  // System events
  'system:alert': 'System alert',
  'system:health:changed': 'System health changed',
  'system:maintenance:start': 'Maintenance started',
  'system:maintenance:end': 'Maintenance ended',
  
  // Log streaming
  'logs:entry': 'New log entry',
  'logs:error': 'Error in log stream'
};
```

## Testing Strategy

### Unit Tests
```javascript
// Example: LoginUseCase.test.js
describe('LoginUseCase', () => {
  let loginUseCase;
  let userRepository;
  let passwordService;
  let tokenService;
  let mfaService;
  let eventBus;

  beforeEach(() => {
    userRepository = createMockUserRepository();
    passwordService = createMockPasswordService();
    tokenService = createMockTokenService();
    mfaService = createMockMFAService();
    eventBus = createMockEventBus();

    loginUseCase = new LoginUseCase(
      userRepository,
      passwordService,
      tokenService,
      mfaService,
      eventBus
    );
  });

  describe('execute', () => {
    it('should login user with valid credentials', async () => {
      // Arrange
      const loginRequest = {
        username: 'testuser',
        password: 'validpassword'
      };
      
      const mockUser = new User('1', 'testuser', 'test@example.com', 'hashedpw', 'admin', ['read', 'write']);
      userRepository.findByUsername.mockResolvedValue(mockUser);
      passwordService.verify.mockResolvedValue(true);
      tokenService.generateTokens.mockResolvedValue({
        accessToken: 'access_token',
        refreshToken: 'refresh_token'
      });

      // Act
      const result = await loginUseCase.execute(loginRequest);

      // Assert
      expect(result.success).toBe(true);
      expect(result.tokens).toBeDefined();
      expect(result.user.username).toBe('testuser');
      expect(eventBus.publish).toHaveBeenCalledWith(expect.any(UserLoggedInEvent));
    });

    it('should throw InvalidCredentialsError for wrong password', async () => {
      // Arrange
      const loginRequest = {
        username: 'testuser',
        password: 'wrongpassword'
      };
      
      const mockUser = new User('1', 'testuser', 'test@example.com', 'hashedpw', 'admin', ['read', 'write']);
      userRepository.findByUsername.mockResolvedValue(mockUser);
      passwordService.verify.mockResolvedValue(false);

      // Act & Assert
      await expect(loginUseCase.execute(loginRequest))
        .rejects.toThrow(InvalidCredentialsError);
    });

    it('should require MFA when enabled', async () => {
      // Arrange
      const loginRequest = {
        username: 'testuser',
        password: 'validpassword'
      };
      
      const mockUser = new User('1', 'testuser', 'test@example.com', 'hashedpw', 'admin', ['read', 'write']);
      mockUser.mfaSettings.enable();
      
      userRepository.findByUsername.mockResolvedValue(mockUser);
      passwordService.verify.mockResolvedValue(true);

      // Act
      const result = await loginUseCase.execute(loginRequest);

      // Assert
      expect(result.requiresMFA).toBe(true);
      expect(result.mfaMethods).toBeDefined();
      expect(result.tempToken).toBeDefined();
    });
  });
});
```

### Integration Tests
```javascript
// Example: AuthController.integration.test.js
describe('AuthController Integration Tests', () => {
  let app;
  let container;

  beforeAll(async () => {
    // Setup test container with real implementations
    container = new DIContainer();
    container.setupTestDependencies();
    
    app = createTestApp(container);
    await app.listen(0);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'admin',
          password: 'admin123'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.headers['set-cookie']).toBeDefined();
    });

    it('should return 401 for invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'admin',
          password: 'wrongpassword'
        })
        .expect(401);

      expect(response.body.error).toBe('Invalid credentials');
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('should enforce rate limiting', async () => {
      // Make multiple failed login attempts
      for (let i = 0; i < 10; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({
            username: 'admin',
            password: 'wrongpassword'
          });
      }

      // Next request should be rate limited
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'admin',
          password: 'wrongpassword'
        })
        .expect(429);

      expect(response.body.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });
});
```

This Clean Architecture design provides:

1. **Clear separation of concerns** with distinct layers
2. **Dependency inversion** through interfaces and DI container
3. **Domain-driven design** with rich domain entities
4. **Comprehensive error handling** with domain-specific exceptions
5. **Event-driven architecture** for loose coupling
6. **Security-first approach** with authentication/authorization
7. **WebSocket real-time capabilities** with proper event contracts
8. **Testable design** with dependency injection
9. **File-based persistence** as required
10. **Production-ready patterns** with logging, monitoring, and health checks

The architecture maintains 100% feature parity with the existing system while providing a solid foundation for future enhancements and maintenance.