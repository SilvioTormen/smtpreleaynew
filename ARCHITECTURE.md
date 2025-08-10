# SMTP Relay System - Architecture Documentation

## Overview

This document provides a comprehensive technical overview of the SMTP Relay system architecture, detailing the implementation of Clean Architecture principles, design patterns, and system components.

## Clean Architecture Implementation

### Architectural Principles

The SMTP Relay system follows Clean Architecture principles with strict dependency rules:

1. **Dependency Rule**: Source code dependencies point inward toward higher-level policies
2. **Separation of Concerns**: Each layer has distinct responsibilities
3. **Dependency Inversion**: High-level modules do not depend on low-level modules
4. **Interface Segregation**: Clients should not depend on interfaces they don't use
5. **Single Responsibility**: Each class has one reason to change

### Layer Responsibilities

#### 1. Domain Layer (Core Business Logic)
**Location**: `src/domain/`

**Purpose**: Contains enterprise business rules and entities that are independent of any external concerns.

**Components**:
- **Entities**: Core business objects with identity (User, Device, EmailMessage, SystemConfiguration)
- **Value Objects**: Objects without identity representing concepts (Email, IpAddress)
- **Domain Services**: Business logic that doesn't naturally belong to entities
- **Repository Interfaces**: Abstract data access contracts
- **Domain Events**: Business events that occur within the domain

**Key Entities**:

```typescript
// User Entity
class User {
  constructor(
    public readonly id: string,
    public username: string,
    public email: Email,
    private passwordHash: string,
    public role: UserRole,
    public permissions: Permission[]
  ) {}

  authenticate(password: string): boolean
  enableMFA(secret: string): void
  canPerform(permission: Permission): boolean
  isLocked(): boolean
}

// Device Entity  
class Device {
  constructor(
    public readonly id: string,
    public name: string,
    public ipAddress: IpAddress,
    public type: DeviceType,
    public port: number = 25
  ) {}

  updateStatus(status: DeviceStatus): void
  recordEmailSent(messageId: string): void
  getHealthScore(): number
}

// EmailMessage Entity
class EmailMessage {
  constructor(
    public readonly id: string,
    public readonly messageId: string,
    public from: Email,
    public to: Email[],
    public subject: string,
    public body: string
  ) {}

  validate(): ValidationResult
  getSize(): number
  isExpired(): boolean
}
```

#### 2. Application Layer (Use Cases & Application Logic)
**Location**: `src/application/`

**Purpose**: Contains application-specific business rules and orchestrates the flow of data between layers.

**Components**:
- **Use Cases**: Application-specific business rules (LoginUseCase, SendEmailUseCase)
- **DTOs**: Data Transfer Objects for crossing boundaries
- **Application Services**: Coordinate multiple domain services
- **Mappers**: Convert between DTOs and domain entities

**Key Use Cases**:

```typescript
// Login Use Case
class LoginUseCase {
  constructor(
    private userRepository: UserRepository,
    private cryptoService: CryptoService,
    private tokenService: TokenService,
    private auditLogger: AuditLogger
  ) {}

  async execute(request: LoginRequestDto): Promise<LoginResponseDto> {
    // 1. Validate input
    // 2. Find user
    // 3. Verify credentials
    // 4. Check MFA requirements
    // 5. Generate tokens
    // 6. Log audit event
    // 7. Return response
  }
}

// Send Email Use Case
class SendEmailUseCase {
  constructor(
    private emailRepository: EmailRepository,
    private deviceRepository: DeviceRepository,
    private exchangeService: ExchangeService,
    private queueService: EmailQueueService
  ) {}

  async execute(request: SendEmailRequestDto): Promise<void> {
    // 1. Validate email format
    // 2. Check device permissions
    // 3. Queue email for processing
    // 4. Initiate exchange delivery
    // 5. Update statistics
  }
}
```

#### 3. Infrastructure Layer (External Concerns)
**Location**: `src/infrastructure/`

**Purpose**: Contains implementations of external concerns like databases, web services, and file systems.

**Components**:
- **Repository Implementations**: Concrete data access implementations
- **External Service Clients**: Integration with Exchange Online, Azure
- **File System Services**: Configuration and data persistence
- **Security Services**: Encryption, hashing, token management
- **Monitoring Services**: Metrics, logging, health checks

**Key Services**:

```typescript
// File-based User Repository
class FileUserRepository implements UserRepository {
  constructor(
    private fileManager: FileManager,
    private cryptoService: CryptoService
  ) {}

  async findById(id: string): Promise<User | null>
  async findByUsername(username: string): Promise<User | null>
  async save(user: User): Promise<void>
  async findAll(): Promise<User[]>
}

// Exchange Service
class ExchangeService {
  constructor(
    private httpClient: HttpClient,
    private tokenManager: TokenManager,
    private configService: ConfigService
  ) {}

  async sendEmail(message: EmailMessage): Promise<void>
  async validateConnection(): Promise<boolean>
  async refreshToken(): Promise<void>
}
```

#### 4. Presentation Layer (Controllers & Routes)
**Location**: `src/interfaces/`

**Purpose**: Handles HTTP requests, WebSocket connections, and user interface concerns.

**Components**:
- **Controllers**: Handle HTTP requests and responses
- **Middleware**: Authentication, validation, error handling
- **Route Handlers**: Define API endpoints
- **WebSocket Handlers**: Real-time communication
- **Validators**: Input validation and sanitization

## Data Flow Architecture

### Request Processing Flow

```
HTTP Request → Middleware Chain → Controller → Use Case → Domain Service → Repository → File System
                    ↓               ↓           ↓            ↓              ↓             ↓
            Authentication    Validation   Business     Entity         Data Access   Persistence
            Authorization     Mapping      Logic        Logic          Layer         Layer
                    ↓               ↓           ↓            ↓              ↓             ↓
HTTP Response ← Response Format ← DTO ← Domain Result ← Domain Entity ← Data Model ← File Data
```

### Email Processing Flow

```
SMTP Client → SMTP Server → Email Parser → Validation → Queue → Exchange Service → Office 365
     ↓             ↓             ↓            ↓           ↓           ↓               ↓
  Connection   Message        Email        Business    Email     OAuth Token     Email
  Handling     Reception      Entity       Rules       Queue     Exchange        Delivery
     ↓             ↓             ↓            ↓           ↓           ↓               ↓
  Response ← Status Update ← Processing ← Queue Update ← Retry ← Error Handle ← Delivery Status
```

## Component Interactions

### Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant AuthController
    participant LoginUseCase
    participant UserRepository
    participant CryptoService
    participant TokenService

    Client->>AuthController: POST /auth/login
    AuthController->>LoginUseCase: execute(loginRequest)
    LoginUseCase->>UserRepository: findByUsername()
    UserRepository-->>LoginUseCase: User entity
    LoginUseCase->>CryptoService: verifyPassword()
    CryptoService-->>LoginUseCase: boolean
    LoginUseCase->>TokenService: generateTokens()
    TokenService-->>LoginUseCase: JWT tokens
    LoginUseCase-->>AuthController: LoginResponse
    AuthController-->>Client: HTTP 200 + cookies
```

### Device Registration Flow

```mermaid
sequenceDiagram
    participant Client
    participant DeviceController
    participant RegisterDeviceUseCase
    participant DeviceRepository
    participant ValidationService

    Client->>DeviceController: POST /devices
    DeviceController->>RegisterDeviceUseCase: execute(deviceRequest)
    RegisterDeviceUseCase->>ValidationService: validateDevice()
    ValidationService-->>RegisterDeviceUseCase: ValidationResult
    RegisterDeviceUseCase->>DeviceRepository: save(device)
    DeviceRepository-->>RegisterDeviceUseCase: Device entity
    RegisterDeviceUseCase-->>DeviceController: DeviceResponse
    DeviceController-->>Client: HTTP 201 + device data
```

## Design Patterns Used

### 1. Repository Pattern
**Purpose**: Abstract data access and provide a more object-oriented view of the persistence layer.

**Implementation**:
```typescript
interface UserRepository {
  findById(id: string): Promise<User | null>
  findByUsername(username: string): Promise<User | null>
  save(user: User): Promise<void>
  delete(id: string): Promise<void>
  findAll(): Promise<User[]>
}

class FileUserRepository implements UserRepository {
  private readonly filePath = './data/users.json'
  
  async findById(id: string): Promise<User | null> {
    const users = await this.loadUsers()
    const userData = users.find(u => u.id === id)
    return userData ? this.mapToEntity(userData) : null
  }
}
```

### 2. Dependency Injection
**Purpose**: Invert control and make the system more testable and maintainable.

**Implementation**:
```typescript
class DIContainer {
  private dependencies = new Map<string, any>()
  private instances = new Map<string, any>()

  register<T>(name: string, factory: () => T): void {
    this.dependencies.set(name, factory)
  }

  resolve<T>(name: string): T {
    if (this.instances.has(name)) {
      return this.instances.get(name)
    }

    const factory = this.dependencies.get(name)
    if (!factory) {
      throw new Error(`Dependency '${name}' not found`)
    }

    const instance = factory()
    this.instances.set(name, instance)
    return instance
  }
}
```

### 3. Strategy Pattern
**Purpose**: Allow the algorithm/strategy to vary independently from clients that use it.

**Implementation**:
```typescript
interface AuthenticationStrategy {
  authenticate(credentials: any): Promise<AuthResult>
}

class PasswordAuthStrategy implements AuthenticationStrategy {
  async authenticate(credentials: LoginCredentials): Promise<AuthResult> {
    // Password authentication logic
  }
}

class MFAAuthStrategy implements AuthenticationStrategy {
  async authenticate(credentials: MFACredentials): Promise<AuthResult> {
    // MFA authentication logic
  }
}

class AuthenticationService {
  constructor(private strategies: Map<string, AuthenticationStrategy>) {}

  async authenticate(type: string, credentials: any): Promise<AuthResult> {
    const strategy = this.strategies.get(type)
    if (!strategy) throw new Error(`Strategy ${type} not found`)
    return strategy.authenticate(credentials)
  }
}
```

### 4. Observer Pattern (Event-Driven Architecture)
**Purpose**: Define a one-to-many dependency between objects so that when one object changes state, all dependents are notified.

**Implementation**:
```typescript
interface DomainEvent {
  eventType: string
  aggregateId: string
  timestamp: Date
  version: number
}

interface EventHandler<T extends DomainEvent> {
  handle(event: T): Promise<void>
}

class EventBus {
  private handlers = new Map<string, EventHandler<any>[]>()

  subscribe<T extends DomainEvent>(
    eventType: string, 
    handler: EventHandler<T>
  ): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, [])
    }
    this.handlers.get(eventType)!.push(handler)
  }

  async publish<T extends DomainEvent>(event: T): Promise<void> {
    const handlers = this.handlers.get(event.eventType) || []
    await Promise.all(handlers.map(h => h.handle(event)))
  }
}
```

### 5. Command Query Responsibility Segregation (CQRS)
**Purpose**: Separate read and write operations for better performance and scalability.

**Implementation**:
```typescript
// Command Side
interface Command {
  execute(): Promise<void>
}

class CreateUserCommand implements Command {
  constructor(
    private userData: CreateUserRequest,
    private userRepository: UserRepository
  ) {}

  async execute(): Promise<void> {
    const user = new User(/* user data */)
    await this.userRepository.save(user)
  }
}

// Query Side
interface Query<T> {
  execute(): Promise<T>
}

class GetUserStatsQuery implements Query<UserStatsDto> {
  constructor(
    private userId: string,
    private userRepository: UserRepository
  ) {}

  async execute(): Promise<UserStatsDto> {
    // Read-optimized query logic
  }
}
```

## Technology Stack Decisions

### Backend Technology Choices

#### Node.js + TypeScript
**Rationale**: 
- Strong async/await support for I/O intensive operations
- Rich ecosystem for SMTP and HTTP handling
- TypeScript provides type safety and better maintainability
- Excellent tooling and debugging support

#### Express.js Framework
**Rationale**:
- Mature, battle-tested framework
- Extensive middleware ecosystem
- Flexible and unopinionated
- Strong community support

#### File-Based Persistence
**Rationale**:
- Simplifies deployment (no database server required)
- Sufficient for target scale (hundreds of devices)
- Built-in backup and version control capabilities
- Easy to inspect and debug

#### Socket.IO for WebSockets
**Rationale**:
- Cross-browser compatibility
- Automatic fallback to polling
- Built-in room/namespace support
- Excellent real-time features

### Frontend Technology Choices

#### React + TypeScript
**Rationale**:
- Component-based architecture
- Strong ecosystem and community
- TypeScript integration for type safety
- Excellent developer tools

#### Material-UI (MUI)
**Rationale**:
- Consistent, professional design system
- Comprehensive component library
- Accessibility built-in
- Customizable theming

#### React Query (TanStack Query)
**Rationale**:
- Sophisticated caching and synchronization
- Automatic background refetching
- Optimistic updates support
- Excellent developer experience

## Performance Considerations

### Backend Performance

#### Memory Management
```typescript
class MemoryManager {
  private readonly maxQueueSize = 10000
  private readonly cleanupInterval = 300000 // 5 minutes

  constructor() {
    setInterval(() => this.cleanup(), this.cleanupInterval)
  }

  private cleanup(): void {
    // Clean up expired sessions
    // Remove old queue items
    // Clear expired caches
  }
}
```

#### Connection Pooling
```typescript
class ConnectionPoolService {
  private pools = new Map<string, any>()

  getPool(key: string): any {
    if (!this.pools.has(key)) {
      this.pools.set(key, this.createPool(key))
    }
    return this.pools.get(key)
  }

  private createPool(key: string): any {
    return {
      max: 10,
      min: 2,
      acquireTimeoutMillis: 30000,
      idleTimeoutMillis: 30000
    }
  }
}
```

#### Caching Strategy
```typescript
class CacheService {
  private cache = new Map<string, CacheEntry>()
  private readonly defaultTTL = 300000 // 5 minutes

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key)
    if (!entry || entry.expiresAt < Date.now()) {
      this.cache.delete(key)
      return null
    }
    return entry.value
  }

  async set<T>(key: string, value: T, ttl = this.defaultTTL): Promise<void> {
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttl
    })
  }
}
```

### Frontend Performance

#### Virtual Scrolling for Large Lists
```typescript
const VirtualizedDeviceList = ({ devices }: { devices: Device[] }) => {
  return (
    <FixedSizeList
      height={600}
      itemCount={devices.length}
      itemSize={60}
      overscanCount={10}
    >
      {({ index, style }) => (
        <div style={style}>
          <DeviceRow device={devices[index]} />
        </div>
      )}
    </FixedSizeList>
  )
}
```

#### Optimized WebSocket Updates
```typescript
const useOptimizedWebSocket = (url: string) => {
  const [lastMessage, setLastMessage] = useState<any>(null)
  const messageBuffer = useRef<any[]>([])

  useEffect(() => {
    const interval = setInterval(() => {
      if (messageBuffer.current.length > 0) {
        const messages = messageBuffer.current.splice(0)
        // Batch process messages
        setLastMessage(messages[messages.length - 1])
      }
    }, 100) // Process every 100ms

    return () => clearInterval(interval)
  }, [])

  // WebSocket message handler adds to buffer instead of direct state update
  return { lastMessage }
}
```

## Security Architecture

### Authentication Flow
```typescript
class AuthenticationMiddleware {
  async authenticate(req: Request, res: Response, next: NextFunction) {
    try {
      // 1. Extract token from cookie or header
      const token = this.extractToken(req)
      
      // 2. Verify token signature and expiration
      const payload = await this.tokenService.verify(token)
      
      // 3. Load user and check account status
      const user = await this.userRepository.findById(payload.userId)
      if (!user || user.isLocked()) {
        throw new AuthenticationError('Account not accessible')
      }
      
      // 4. Attach user to request context
      req.user = user
      next()
    } catch (error) {
      this.handleAuthError(error, res)
    }
  }
}
```

### Authorization System
```typescript
class AuthorizationService {
  private roleHierarchy = {
    viewer: 1,
    operator: 2,
    admin: 3
  }

  canAccess(user: User, resource: string, action: string): boolean {
    // Check specific permissions
    if (user.permissions.includes(`${resource}:${action}`)) {
      return true
    }

    // Check role-based access
    const requiredRole = this.getRequiredRole(resource, action)
    return this.hasRole(user, requiredRole)
  }

  private hasRole(user: User, requiredRole: string): boolean {
    const userLevel = this.roleHierarchy[user.role] || 0
    const requiredLevel = this.roleHierarchy[requiredRole] || 999
    return userLevel >= requiredLevel
  }
}
```

### Data Encryption
```typescript
class CryptoService {
  private readonly algorithm = 'aes-256-gcm'
  private readonly keyLength = 32

  encrypt(data: string, key: Buffer): EncryptedData {
    const iv = crypto.randomBytes(16)
    const cipher = crypto.createCipher(this.algorithm, key, iv)
    
    let encrypted = cipher.update(data, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    
    const authTag = cipher.getAuthTag()
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    }
  }

  decrypt(encryptedData: EncryptedData, key: Buffer): string {
    const decipher = crypto.createDecipher(
      this.algorithm, 
      key, 
      Buffer.from(encryptedData.iv, 'hex')
    )
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'))
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    
    return decrypted
  }
}
```

## Monitoring and Observability

### Health Check System
```typescript
class HealthCheckService {
  private checks = new Map<string, HealthCheck>()

  registerCheck(name: string, check: HealthCheck): void {
    this.checks.set(name, check)
  }

  async runAllChecks(): Promise<HealthReport> {
    const results = await Promise.allSettled(
      Array.from(this.checks.entries()).map(async ([name, check]) => {
        const start = Date.now()
        try {
          const result = await check.execute()
          return {
            name,
            status: 'healthy',
            duration: Date.now() - start,
            ...result
          }
        } catch (error) {
          return {
            name,
            status: 'unhealthy',
            duration: Date.now() - start,
            error: error.message
          }
        }
      })
    )

    return this.aggregateResults(results)
  }
}

// Example health checks
class ExchangeHealthCheck implements HealthCheck {
  constructor(private exchangeService: ExchangeService) {}

  async execute(): Promise<HealthCheckResult> {
    const isConnected = await this.exchangeService.validateConnection()
    return {
      connected: isConnected,
      lastTokenRefresh: await this.exchangeService.getLastTokenRefresh()
    }
  }
}
```

### Metrics Collection
```typescript
class MetricsCollector {
  private metrics = new Map<string, Metric>()

  increment(name: string, value = 1, tags: Record<string, string> = {}): void {
    const key = this.getMetricKey(name, tags)
    const existing = this.metrics.get(key) || { value: 0, timestamp: Date.now() }
    existing.value += value
    existing.timestamp = Date.now()
    this.metrics.set(key, existing)
  }

  gauge(name: string, value: number, tags: Record<string, string> = {}): void {
    const key = this.getMetricKey(name, tags)
    this.metrics.set(key, { value, timestamp: Date.now() })
  }

  getMetrics(): Map<string, Metric> {
    return new Map(this.metrics)
  }

  private getMetricKey(name: string, tags: Record<string, string>): string {
    const tagString = Object.entries(tags)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',')
    return tagString ? `${name}|${tagString}` : name
  }
}
```

## Testing Strategy

### Unit Testing Architecture
```typescript
// Domain Entity Tests
describe('User', () => {
  describe('authenticate', () => {
    it('should return true for valid password', async () => {
      const user = new User('1', 'testuser', new Email('test@example.com'))
      const hashedPassword = await bcrypt.hash('password123', 10)
      user.setPasswordHash(hashedPassword)

      const result = await user.authenticate('password123')
      expect(result).toBe(true)
    })

    it('should return false for invalid password', async () => {
      const user = new User('1', 'testuser', new Email('test@example.com'))
      const hashedPassword = await bcrypt.hash('password123', 10)
      user.setPasswordHash(hashedPassword)

      const result = await user.authenticate('wrongpassword')
      expect(result).toBe(false)
    })
  })
})

// Use Case Tests
describe('LoginUseCase', () => {
  let loginUseCase: LoginUseCase
  let mockUserRepository: jest.Mocked<UserRepository>
  let mockCryptoService: jest.Mocked<CryptoService>

  beforeEach(() => {
    mockUserRepository = createMockUserRepository()
    mockCryptoService = createMockCryptoService()
    loginUseCase = new LoginUseCase(mockUserRepository, mockCryptoService)
  })

  it('should successfully login with valid credentials', async () => {
    // Arrange
    const mockUser = new User('1', 'testuser', new Email('test@example.com'))
    mockUserRepository.findByUsername.mockResolvedValue(mockUser)
    mockCryptoService.verifyPassword.mockResolvedValue(true)

    // Act
    const result = await loginUseCase.execute({
      username: 'testuser',
      password: 'password123'
    })

    // Assert
    expect(result.success).toBe(true)
    expect(result.user).toBeDefined()
  })
})
```

### Integration Testing
```typescript
describe('Authentication API Integration', () => {
  let app: Application
  let testDatabase: TestDatabase

  beforeAll(async () => {
    testDatabase = await setupTestDatabase()
    app = createTestApp({ database: testDatabase })
  })

  afterAll(async () => {
    await cleanupTestDatabase(testDatabase)
  })

  describe('POST /auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      // Setup test user
      await testDatabase.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'operator'
      })

      // Test login
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testuser',
          password: 'password123'
        })
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.headers['set-cookie']).toBeDefined()
    })
  })
})
```

This architecture provides a solid foundation for maintainable, scalable, and secure SMTP relay functionality while maintaining clear separation of concerns and enabling comprehensive testing at all levels.