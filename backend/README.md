# SMTP Relay Backend

A complete Node.js + Express.js backend for SMTP relay functionality with Exchange Online integration, built using Clean Architecture principles.

## Features

- **Multi-port SMTP Server** (25, 587, 465) with full email relay functionality
- **Complete Authentication System** (JWT, TOTP, FIDO2, OAuth2)
- **File-based Data Persistence** with atomic operations
- **Exchange Online Integration** (Graph API and SMTP OAuth2)
- **WebSocket Real-time Updates** with Socket.IO
- **Email Queue Management** with retry logic
- **Device Discovery and Management**
- **IP Whitelist Management**
- **Certificate Management** for TLS
- **Security Implementation** (CSRF, rate limiting, input validation, etc.)

## Architecture

This backend follows Clean Architecture principles with clear separation of concerns:

```
src/
├── domain/           # Business entities, value objects, and rules
├── application/      # Use cases and DTOs
├── infrastructure/   # External services, repositories, and data access
└── interfaces/       # Controllers, middleware, and HTTP routes
```

## Quick Start

1. **Install dependencies:**
```bash
npm install
```

2. **Set up environment:**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Start development server:**
```bash
npm run dev
```

The server will start on `http://localhost:3001` with:
- REST API endpoints at `/api/*`
- WebSocket server for real-time updates
- SMTP server on configured ports
- Health check at `/health`

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login with optional MFA
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/me` - Get current user info
- `POST /api/auth/change-password` - Change user password
- `POST /api/auth/mfa/enable` - Enable MFA
- `POST /api/auth/mfa/confirm` - Confirm MFA setup
- `POST /api/auth/mfa/disable` - Disable MFA

### Email Management
- `POST /api/emails` - Send email
- `GET /api/emails` - List emails with filtering
- `GET /api/emails/:id` - Get email details
- `POST /api/emails/:id/resend` - Resend email
- `DELETE /api/emails/:id` - Delete email
- `GET /api/emails/queue/stats` - Queue statistics
- `GET /api/emails/delivery/stats` - Delivery statistics
- `POST /api/emails/retry-failed` - Retry failed emails
- `DELETE /api/emails/cleanup` - Cleanup old emails

### System Management
- `GET /api/system/health` - System health check
- `GET /api/system/info` - System information
- `GET /api/system/configuration` - Get configuration
- `PUT /api/system/configuration` - Update configuration
- `POST /api/system/configuration/backup` - Create configuration backup
- `GET /api/system/configuration/backups` - List backups
- `POST /api/system/configuration/restore` - Restore from backup
- `DELETE /api/system/configuration/backups/:id` - Delete backup
- `GET /api/system/stats` - System statistics
- `POST /api/system/restart` - Restart system
- `GET /api/system/logs` - Get system logs
- `POST /api/system/test/email` - Send test email
- `GET /api/system/metrics` - System metrics (JSON/Prometheus)

## Configuration

The system is configured through environment variables and a system configuration file:

### Environment Variables (.env)
- Server settings (port, host)
- SMTP server configuration
- JWT and session secrets
- Exchange Online credentials
- Security settings
- Queue configuration

### System Configuration (managed via API)
- SMTP server settings
- Exchange Online settings
- Security policies
- Queue management
- Monitoring settings
- Certificate management

## Security Features

- **Authentication**: JWT tokens with refresh tokens
- **Authorization**: Role-based access control (admin, user, readonly)
- **MFA**: TOTP-based multi-factor authentication
- **CSRF Protection**: CSRF tokens for state-changing operations
- **Rate Limiting**: Configurable rate limits per endpoint
- **Input Validation**: Comprehensive input validation and sanitization
- **Security Headers**: Helmet.js security headers
- **Password Security**: Bcrypt hashing with configurable rounds
- **IP Whitelisting**: Configurable IP address restrictions

## SMTP Server

The integrated SMTP server supports:
- Multiple ports (25, 587, 465)
- TLS/SSL encryption
- Authentication (optional)
- Message size limits
- Connection limits
- Custom banner

## Email Queue

Advanced email queue management:
- Automatic retry with exponential backoff
- Configurable retry limits
- Queue statistics and monitoring
- Failed email management
- Priority handling

## WebSocket Events

Real-time updates via Socket.IO:
- `emailReceived` - New email received
- `emailDelivered` - Email delivered successfully
- `emailFailed` - Email delivery failed
- `emailRetryScheduled` - Email scheduled for retry
- `status` - Periodic status updates

## Development

### Available Scripts

```bash
npm run dev          # Start development server with hot reload
npm run build        # Build for production
npm start           # Start production server
npm test            # Run tests
npm run test:watch  # Run tests in watch mode
npm run test:coverage # Run tests with coverage
npm run lint        # Lint code
npm run lint:fix    # Lint and fix issues
npm run format      # Format code with Prettier
npm run format:check # Check code formatting
```

### Testing

The project includes a comprehensive test setup with Jest:

```bash
npm test                    # Run all tests
npm run test:watch         # Run tests in watch mode
npm run test:coverage      # Generate coverage report
```

### Code Quality

- **ESLint**: Strict TypeScript linting rules
- **Prettier**: Consistent code formatting
- **Husky**: Git hooks for pre-commit checks
- **Jest**: Unit and integration testing

## Production Deployment

1. **Build the application:**
```bash
npm run build
```

2. **Set production environment:**
```bash
NODE_ENV=production
```

3. **Configure production settings:**
- Update JWT secrets
- Configure Exchange Online credentials
- Set up TLS certificates
- Configure IP whitelisting
- Set secure cookie settings

4. **Start the server:**
```bash
npm start
```

## Monitoring

### Health Check
The `/health` endpoint provides comprehensive system status:
- Overall system status
- Service health (SMTP, Exchange, Queue, Database)
- Resource usage (CPU, Memory, Disk)
- Performance metrics

### Metrics
The `/api/system/metrics` endpoint provides metrics in JSON or Prometheus format for monitoring systems.

### Logging
Structured logging with configurable levels and file rotation.

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please refer to the project documentation or create an issue in the repository.