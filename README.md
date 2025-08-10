# SMTP Relay System

A modern, secure SMTP relay service that enables legacy devices (printers, scanners, cameras, NAS devices) to send emails through Exchange Online with comprehensive management and monitoring capabilities.

## Features

- **Secure Email Relay**: Forward emails from legacy devices through Exchange Online/Office 365
- **Multi-Factor Authentication**: Support for TOTP (Google/Microsoft Authenticator) and FIDO2/WebAuthn
- **Real-time Monitoring**: Live dashboard with device status, queue management, and analytics
- **Device Management**: Register and monitor various device types with health status tracking
- **Queue Management**: Intelligent email queue with retry logic and failure handling
- **Advanced Analytics**: Email flow visualization, geographic distribution, and performance metrics
- **User Management**: Role-based access control (Admin/Operator/Viewer)
- **Security Features**: IP whitelisting, rate limiting, CSRF protection, and comprehensive logging
- **WebSocket Support**: Real-time updates for dashboard and monitoring
- **Clean Architecture**: Well-structured, maintainable codebase following clean architecture principles

## System Requirements

### Backend Requirements
- **Node.js**: 18.0.0 or higher
- **NPM**: 9.0.0 or higher
- **Operating System**: Windows Server 2019+, Linux (Ubuntu 20.04+), or macOS 10.15+
- **Memory**: 4GB RAM minimum, 8GB recommended
- **Storage**: 20GB available space minimum
- **Network**: HTTPS/TLS support for Exchange Online connectivity

### Frontend Requirements
- **Modern Browser**: Chrome 90+, Firefox 88+, Safari 14+, Edge 90+
- **JavaScript**: ES2020+ support required
- **WebSocket Support**: Required for real-time features

## Quick Start

### Installation

1. **Clone the repository**:
```bash
git clone <repository-url>
cd smtprelay_refactored
```

2. **Backend Setup**:
```bash
cd backend
npm install
```

3. **Frontend Setup**:
```bash
cd ../frontend
npm install
```

4. **Environment Configuration**:
Create `.env` files in both backend and frontend directories (see .env.example sections below).

5. **Initialize Data**:
```bash
cd backend
npm run init-data
```

6. **Start Services**:

Development mode:
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Production mode:
```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
npm run preview
```

## Environment Configuration

### Backend (.env.example)
```env
# Server Configuration
NODE_ENV=development
PORT=3001
HOST=0.0.0.0

# CORS Configuration
CORS_ORIGIN=http://localhost:3000
WEBSOCKET_CORS_ORIGIN=http://localhost:3000

# Security
JWT_SECRET=your-jwt-secret-key-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CSRF_SECRET=your-csrf-secret-change-in-production

# File Storage Paths
DATA_DIR=./data
LOG_DIR=./logs
BACKUP_DIR=./data/backups
CONFIG_BACKUP_DIR=./data/config_backups

# SMTP Configuration
SMTP_PORTS=25,587,465
SMTP_HOST_BINDINGS=0.0.0.0
SMTP_MAX_CONNECTIONS=100
SMTP_MAX_MESSAGE_SIZE=26214400
SMTP_BANNER=SMTP Relay Server Ready

# Exchange Online Configuration (Optional - can be configured via UI)
EXCHANGE_CLIENT_ID=
EXCHANGE_TENANT_ID=
EXCHANGE_CLIENT_SECRET=
EXCHANGE_FROM_ADDRESS=

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Session Configuration
SESSION_SECRET=your-session-secret-change-in-production
SESSION_MAX_AGE=86400000

# SSL/TLS Configuration (Optional)
SSL_KEY_PATH=
SSL_CERT_PATH=
SSL_CA_PATH=

# Monitoring and Logging
LOG_LEVEL=info
METRICS_ENABLED=true
HEALTH_CHECK_ENABLED=true
AUDIT_LOG_ENABLED=true

# Email Queue Configuration
QUEUE_MAX_RETRIES=3
QUEUE_RETRY_DELAY=60000
QUEUE_PROCESS_INTERVAL=5000
QUEUE_MAX_CONCURRENT=10

# Performance Settings
CONNECTION_POOL_SIZE=10
CACHE_ENABLED=true
CACHE_TTL=300000
```

### Frontend (.env.example)
```env
# API Configuration
VITE_API_BASE_URL=http://localhost:3001/api
VITE_WS_BASE_URL=ws://localhost:3001

# Application Configuration
VITE_APP_NAME=SMTP Relay Dashboard
VITE_APP_VERSION=2.0.0

# Feature Flags
VITE_ENABLE_ANALYTICS=true
VITE_ENABLE_DEVICE_MANAGEMENT=true
VITE_ENABLE_USER_MANAGEMENT=true

# Theme Configuration
VITE_DEFAULT_THEME=light
VITE_ENABLE_DARK_MODE=true

# Development Settings
VITE_ENABLE_DEV_TOOLS=true
VITE_LOG_LEVEL=info
```

## Default Credentials & First-Time Setup

### Initial Administrator Account
- **Username**: `admin`
- **Password**: `admin123`
- **Role**: Administrator

**Important**: Change the default password immediately after first login through the Settings > Profile section.

### First-Time Setup Wizard

1. **Login** with default credentials
2. **Change Password** (required on first login)
3. **Configure Exchange Online**:
   - Go to Settings > Exchange Setup
   - Enter your Azure app registration details
   - Test connection and authorize
4. **Set up Multi-Factor Authentication**:
   - Go to Settings > Security
   - Enable TOTP or FIDO2 authentication
5. **Configure IP Whitelist** (optional but recommended):
   - Go to Settings > Security > IP Whitelist
   - Add your network ranges
6. **Register Devices**:
   - Go to Devices > Add Device
   - Configure your printers, scanners, and other devices
7. **Create Additional Users** (if needed):
   - Go to Users > Add User
   - Assign appropriate roles

## Architecture Overview

The system follows Clean Architecture principles with clear separation of concerns:

### Backend Architecture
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
│  │    Entities     │  │   Domain        │  │   Value         │ │
│  │   (User, Device)│  │   Services      │  │   Objects       │ │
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

### Frontend Architecture
- **React 18** with TypeScript
- **Material-UI** for consistent design
- **React Query** for state management and API caching
- **WebSocket** integration for real-time updates
- **Chart.js & Recharts** for analytics visualization

### Data Storage
- **File-based persistence** for configuration and user data
- **JSON format** with encryption for sensitive data
- **Automatic backups** with configurable retention
- **Configuration versioning** and rollback support

## Security Features

### Authentication & Authorization
- **JWT-based authentication** with secure HTTP-only cookies
- **Multi-factor authentication** (TOTP + FIDO2/WebAuthn)
- **Role-based access control** (Admin, Operator, Viewer)
- **Session management** with configurable timeouts
- **Account lockout** protection against brute force attacks

### Security Headers & Protection
- **CSRF protection** for all state-changing operations
- **Security headers** (CSP, HSTS, X-Frame-Options, etc.)
- **Rate limiting** to prevent abuse
- **Input validation** and sanitization
- **IP whitelisting** support

### Data Protection
- **Encryption at rest** for sensitive configuration data
- **Secure password hashing** using bcrypt
- **Audit logging** for security events
- **TLS/SSL support** for encrypted communications

## Known Limitations

### Current Limitations
1. **File-based Storage**: While reliable, may have performance implications with very large datasets (1000+ devices)
2. **Single Instance**: Current architecture is designed for single-instance deployment
3. **Memory Usage**: Queue processing may consume significant memory with high email volumes
4. **Real-time Features**: WebSocket connections limited by server memory and connection limits

### Planned Improvements
- Database backend option for better scalability
- Horizontal scaling support with Redis session sharing
- Enhanced caching mechanisms
- Advanced queue processing with worker threads
- Metrics and performance monitoring improvements

## API Documentation

Detailed API documentation is available at:
- **OpenAPI Specification**: See `backend/openapi.yaml`
- **API Reference**: See `API.md`
- **Interactive Documentation**: Available at `/api-docs` when server is running

## Additional Documentation

- **[Architecture Guide](ARCHITECTURE.md)**: Detailed technical architecture
- **[API Documentation](API.md)**: Complete API reference
- **[Security Guide](SECURITY.md)**: Security features and best practices
- **[Deployment Guide](DEPLOYMENT.md)**: Production deployment instructions
- **[Feature Parity](FEATURE_PARITY.md)**: Feature comparison with legacy system

## Support & Troubleshooting

### Log Locations
- **Application Logs**: `backend/logs/smtp-relay.log`
- **System Configuration**: `backend/data/system_config.json`
- **User Data**: `backend/data/users.json`
- **Device Registry**: `backend/data/devices.json`

### Common Issues
1. **Exchange Connection Errors**: Verify Azure app registration and permissions
2. **Device Authentication**: Check device SMTP settings and credentials
3. **WebSocket Issues**: Verify CORS configuration and firewall settings
4. **Queue Processing**: Monitor memory usage and queue size limits

### Debug Mode
Enable debug logging by setting `LOG_LEVEL=debug` in your `.env` file.

## License

MIT License - See LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## Version History

- **v2.0.0**: Complete rewrite with Clean Architecture, enhanced security, and modern UI
- **v1.x**: Legacy version (deprecated)