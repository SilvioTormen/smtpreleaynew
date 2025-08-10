# SMTP Relay Frontend

A modern React dashboard for managing SMTP relay services with Material-UI components and real-time updates.

## Features

- **Authentication & Security**
  - JWT-based authentication with secure HTTP-only cookies
  - Multi-factor authentication (TOTP, FIDO2)
  - Role-based access control (Admin, Operator, Viewer)
  - Session management and automatic token refresh

- **Dashboard & Analytics**
  - Real-time system metrics and health monitoring
  - Interactive charts and visualizations
  - Email volume tracking and success rates
  - Performance metrics and alerts

- **Device Management**
  - Register and monitor SMTP devices
  - Health status tracking
  - Configuration management
  - Usage statistics

- **Queue Management**
  - Real-time email queue monitoring
  - Retry and delete operations
  - Bulk actions support
  - Queue control (pause/resume)

- **Settings & Configuration**
  - IP whitelist management
  - User account management
  - Security settings
  - Exchange Online integration setup

- **Modern UI/UX**
  - Material-UI 5.14+ components
  - Dark/light theme support
  - Responsive design for all screen sizes
  - Real-time WebSocket updates
  - Toast notifications

## Tech Stack

- **React 18** - Modern React with hooks and concurrent features
- **Material-UI 5.14+** - Comprehensive React UI library
- **TypeScript** - Type-safe development
- **Vite** - Fast build tool and development server
- **React Router 6** - Client-side routing
- **React Query** - Server state management
- **Chart.js & Recharts** - Data visualization
- **WebSocket** - Real-time updates
- **Axios** - HTTP client with interceptors

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   ```

3. **Start development server:**
   ```bash
   npm run dev
   ```

4. **Open browser:**
   Navigate to `http://localhost:3000`

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint issues
- `npm run type-check` - Run TypeScript type checking

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── auth/           # Authentication components
│   ├── layout/         # Layout components
│   ├── settings/       # Settings page components
│   └── common/         # Shared components
├── contexts/           # React contexts
├── hooks/              # Custom React hooks
├── pages/              # Page components
├── services/           # API client and services
├── types/              # TypeScript type definitions
└── utils/              # Utility functions
```

## API Integration

The frontend connects to the SMTP Relay backend API at `http://localhost:3001/api` by default. The API client includes:

- Automatic JWT token refresh
- Request/response interceptors
- Error handling and user feedback
- TypeScript interfaces for all endpoints

## Authentication Flow

1. User enters credentials on login page
2. Backend validates and returns JWT tokens as HTTP-only cookies
3. Frontend stores user data in React context
4. API client automatically includes cookies in requests
5. Token refresh happens automatically on 401 responses
6. MFA challenges are handled via modal dialogs

## Real-time Updates

WebSocket connection provides real-time updates for:
- System health and metrics
- Device status changes
- Queue operations and alerts
- Security events

## Responsive Design

The application is fully responsive with breakpoints:
- Mobile: < 600px
- Tablet: 600px - 960px
- Desktop: > 960px

Navigation adapts from drawer to app bar based on screen size.

## Theme Support

Built-in dark and light theme support with:
- System preference detection
- Manual toggle in header
- Persistent theme selection
- Material-UI theme integration

## Development Guidelines

- Use TypeScript for type safety
- Follow React hooks patterns
- Implement proper error boundaries
- Use React Query for server state
- Material-UI for consistent styling
- ESLint and Prettier for code quality

## Production Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. The `dist/` folder contains the production build
3. Deploy to any static hosting service
4. Configure reverse proxy for API requests
5. Set up SSL certificates for HTTPS

## Browser Support

- Chrome/Chromium 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Contributing

1. Follow the existing code style
2. Add TypeScript types for new features
3. Include appropriate error handling
4. Test on multiple screen sizes
5. Update documentation as needed

## License

MIT License - see LICENSE file for details