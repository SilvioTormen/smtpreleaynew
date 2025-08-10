# SMTP Relay System - Deployment Guide

## Overview

This guide provides comprehensive instructions for deploying the SMTP Relay system in production environments. It covers infrastructure requirements, installation procedures, configuration management, and operational best practices.

## Infrastructure Requirements

### Minimum System Requirements

#### Hardware Specifications
- **CPU**: 2 cores (4 cores recommended)
- **Memory**: 4GB RAM (8GB recommended)
- **Storage**: 20GB available disk space
- **Network**: 100 Mbps network interface

#### Software Requirements
- **Operating System**: 
  - Windows Server 2019 or later
  - Ubuntu 20.04 LTS or later
  - CentOS 8 or later
  - Docker support (optional)
- **Node.js**: Version 18.0.0 or later
- **NPM**: Version 9.0.0 or later
- **Git**: For source code management

#### Network Requirements
- **SMTP Ports**: 25, 587, 465 (configurable)
- **API Port**: 3001 (configurable)
- **Dashboard Port**: 3000 (configurable)
- **Outbound HTTPS**: For Exchange Online connectivity
- **Optional**: Reverse proxy (nginx, Apache)

### Scaling Considerations

#### Small Deployment (1-50 devices)
- **CPU**: 2 cores
- **Memory**: 4GB RAM
- **Storage**: 20GB SSD
- **Expected Load**: <1000 emails/day

#### Medium Deployment (50-200 devices)
- **CPU**: 4 cores
- **Memory**: 8GB RAM
- **Storage**: 50GB SSD
- **Expected Load**: 1000-10000 emails/day

#### Large Deployment (200+ devices)
- **CPU**: 8 cores
- **Memory**: 16GB RAM
- **Storage**: 100GB+ SSD
- **Expected Load**: 10000+ emails/day
- **Considerations**: Load balancing, database backend

## Installation Methods

### Method 1: Direct Installation (Recommended)

#### Step 1: System Preparation

**Ubuntu/Debian**:
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install development tools
sudo apt-get install -y build-essential git

# Create application user
sudo useradd -m -s /bin/bash smtprelay
sudo usermod -aG sudo smtprelay

# Create application directories
sudo mkdir -p /opt/smtp-relay
sudo chown smtprelay:smtprelay /opt/smtp-relay
```

**CentOS/RHEL**:
```bash
# Update system packages
sudo dnf update -y

# Install Node.js 18.x
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo dnf install -y nodejs

# Install development tools
sudo dnf groupinstall -y "Development Tools"
sudo dnf install -y git

# Create application user
sudo useradd -m -s /bin/bash smtprelay
sudo usermod -aG wheel smtprelay

# Create application directories
sudo mkdir -p /opt/smtp-relay
sudo chown smtprelay:smtprelay /opt/smtp-relay
```

**Windows Server**:
```powershell
# Download and install Node.js from https://nodejs.org/
# Download and install Git from https://git-scm.com/

# Create application directory
New-Item -ItemType Directory -Path "C:\smtp-relay" -Force

# Create service user
New-LocalUser -Name "smtprelay" -Password (ConvertTo-SecureString "SecurePassword123!" -AsPlainText -Force) -Description "SMTP Relay Service User"
```

#### Step 2: Application Deployment

```bash
# Switch to application user
sudo su - smtprelay

# Clone repository
cd /opt/smtp-relay
git clone https://github.com/your-org/smtp-relay.git .

# Install backend dependencies
cd backend
npm ci --production

# Install frontend dependencies
cd ../frontend
npm ci

# Build frontend
npm run build

# Copy built frontend to backend public directory
cp -r dist/* ../backend/public/
```

#### Step 3: Configuration

```bash
# Create environment files
cd /opt/smtp-relay/backend

# Copy and customize environment file
cp .env.example .env

# Edit configuration
nano .env
```

**Backend .env Configuration**:
```env
# Production Environment
NODE_ENV=production
PORT=3001
HOST=0.0.0.0

# Security Keys (Generate secure keys!)
JWT_SECRET=generate-a-secure-256-bit-key-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CSRF_SECRET=generate-another-secure-key-here
SESSION_SECRET=generate-session-secret-key-here

# CORS Configuration
CORS_ORIGIN=https://your-domain.com
WEBSOCKET_CORS_ORIGIN=https://your-domain.com

# File Storage Paths
DATA_DIR=/opt/smtp-relay/backend/data
LOG_DIR=/opt/smtp-relay/backend/logs
BACKUP_DIR=/opt/smtp-relay/backend/data/backups

# SMTP Configuration
SMTP_PORTS=25,587,465
SMTP_HOST_BINDINGS=0.0.0.0
SMTP_MAX_CONNECTIONS=100
SMTP_MAX_MESSAGE_SIZE=26214400

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Session Configuration
SESSION_MAX_AGE=86400000

# SSL/TLS Configuration (if using HTTPS)
SSL_KEY_PATH=/opt/smtp-relay/ssl/private.key
SSL_CERT_PATH=/opt/smtp-relay/ssl/certificate.crt

# Logging
LOG_LEVEL=info
AUDIT_LOG_ENABLED=true

# Queue Configuration
QUEUE_MAX_RETRIES=3
QUEUE_RETRY_DELAY=60000
QUEUE_PROCESS_INTERVAL=5000
QUEUE_MAX_CONCURRENT=10
```

#### Step 4: Initialize Application Data

```bash
# Initialize system data
cd /opt/smtp-relay/backend
npm run init-data

# Set proper file permissions
chmod 600 .env
chmod 600 data/users.json
chmod 600 data/system_config.json
chmod -R 700 data/
chmod -R 700 logs/
```

### Method 2: Docker Deployment

#### Docker Compose Configuration

**docker-compose.yml**:
```yaml
version: '3.8'

services:
  smtp-relay:
    image: smtp-relay:latest
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "25:25"
      - "587:587"
      - "465:465"
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - JWT_SECRET=${JWT_SECRET}
      - CSRF_SECRET=${CSRF_SECRET}
      - SESSION_SECRET=${SESSION_SECRET}
    volumes:
      - ./data:/app/data
      - ./logs:/app/logs
      - ./ssl:/app/ssl:ro
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/ssl/certs:ro
    depends_on:
      - smtp-relay
    restart: unless-stopped
```

**Dockerfile**:
```dockerfile
FROM node:18-alpine

# Install system dependencies
RUN apk add --no-cache curl

# Create app directory
WORKDIR /app

# Copy package files
COPY backend/package*.json ./
COPY frontend/package*.json ./frontend/

# Install dependencies
RUN npm ci --production
RUN cd frontend && npm ci && npm run build

# Copy application code
COPY backend/ ./
COPY frontend/dist/ ./public/

# Create non-root user
RUN addgroup -g 1001 -S smtprelay && \
    adduser -S smtprelay -u 1001

# Set permissions
RUN chown -R smtprelay:smtprelay /app
USER smtprelay

# Expose ports
EXPOSE 25 587 465 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3001/api/health || exit 1

# Start application
CMD ["npm", "start"]
```

#### Docker Deployment Commands

```bash
# Build and start services
docker-compose up -d

# View logs
docker-compose logs -f

# Scale services (if needed)
docker-compose up -d --scale smtp-relay=2

# Update deployment
docker-compose pull
docker-compose up -d
```

## Production Configuration

### System Service Configuration

#### Systemd Service (Linux)

**/etc/systemd/system/smtp-relay.service**:
```ini
[Unit]
Description=SMTP Relay Service
Documentation=https://github.com/your-org/smtp-relay
After=network.target

[Service]
Type=simple
User=smtprelay
Group=smtprelay
WorkingDirectory=/opt/smtp-relay/backend
ExecStart=/usr/bin/node /opt/smtp-relay/backend/dist/server.js
Restart=on-failure
RestartSec=10

# Environment
Environment=NODE_ENV=production

# Security
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/opt/smtp-relay/backend/data /opt/smtp-relay/backend/logs

# Resource limits
LimitNOFILE=65536
LimitNPROC=4096

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=smtp-relay

[Install]
WantedBy=multi-user.target
```

**Service Management**:
```bash
# Enable and start service
sudo systemctl enable smtp-relay
sudo systemctl start smtp-relay

# Check status
sudo systemctl status smtp-relay

# View logs
sudo journalctl -u smtp-relay -f

# Restart service
sudo systemctl restart smtp-relay
```

#### Windows Service

**Install using node-windows**:
```javascript
// install-service.js
const Service = require('node-windows').Service;

const svc = new Service({
  name: 'SMTP Relay Service',
  description: 'SMTP Relay for legacy devices',
  script: 'C:\\smtp-relay\\backend\\dist\\server.js',
  nodeOptions: [
    '--max-old-space-size=2048'
  ],
  env: {
    name: 'NODE_ENV',
    value: 'production'
  }
});

svc.on('install', () => {
  console.log('Service installed successfully');
  svc.start();
});

svc.install();
```

### Reverse Proxy Configuration

#### Nginx Configuration

**/etc/nginx/sites-available/smtp-relay**:
```nginx
# Rate limiting
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=auth:10m rate=1r/s;

# Upstream backend
upstream smtp_relay_backend {
    server 127.0.0.1:3001;
    keepalive 32;
}

# HTTP to HTTPS redirect
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

# Main HTTPS server
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL Configuration
    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options DENY always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/json
        application/javascript
        application/xml+rss
        application/atom+xml;

    # Root location - serve frontend
    location / {
        try_files $uri $uri/ @backend;
    }

    # API endpoints
    location /api/ {
        limit_req zone=api burst=20 nodelay;
        
        proxy_pass http://smtp_relay_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Authentication endpoints - stricter rate limiting
    location /api/auth/ {
        limit_req zone=auth burst=5 nodelay;
        
        proxy_pass http://smtp_relay_backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket support
    location /socket.io/ {
        proxy_pass http://smtp_relay_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Fallback to backend
    location @backend {
        proxy_pass http://smtp_relay_backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static assets caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Health check endpoint
    location /api/health {
        proxy_pass http://smtp_relay_backend;
        access_log off;
    }
}
```

**Enable site**:
```bash
sudo ln -s /etc/nginx/sites-available/smtp-relay /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### SSL/TLS Certificate Setup

#### Let's Encrypt with Certbot

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Test auto-renewal
sudo certbot renew --dry-run

# Auto-renewal cron job
echo "0 12 * * * /usr/bin/certbot renew --quiet" | sudo crontab -
```

#### Custom Certificate Installation

```bash
# Create SSL directory
sudo mkdir -p /etc/ssl/smtp-relay

# Copy certificate files
sudo cp your-certificate.crt /etc/ssl/smtp-relay/
sudo cp your-private-key.key /etc/ssl/smtp-relay/
sudo cp ca-bundle.crt /etc/ssl/smtp-relay/

# Set proper permissions
sudo chmod 644 /etc/ssl/smtp-relay/*.crt
sudo chmod 600 /etc/ssl/smtp-relay/*.key
sudo chown root:root /etc/ssl/smtp-relay/*
```

## Environment Configuration

### Production Environment Variables

**Critical Security Settings**:
```bash
# Generate secure secrets
openssl rand -hex 32  # For JWT_SECRET
openssl rand -hex 32  # For CSRF_SECRET  
openssl rand -hex 32  # For SESSION_SECRET

# Set in production .env
JWT_SECRET=your-256-bit-secret-here
CSRF_SECRET=your-csrf-secret-here
SESSION_SECRET=your-session-secret-here
```

**Exchange Online Configuration**:
```env
# Exchange/Azure Configuration
EXCHANGE_CLIENT_ID=your-azure-app-client-id
EXCHANGE_TENANT_ID=your-azure-tenant-id
EXCHANGE_CLIENT_SECRET=your-azure-app-secret
EXCHANGE_FROM_ADDRESS=relay@yourdomain.com
```

**Performance Tuning**:
```env
# Connection limits
SMTP_MAX_CONNECTIONS=200
QUEUE_MAX_CONCURRENT=20
CONNECTION_POOL_SIZE=20

# Memory settings
NODE_OPTIONS=--max-old-space-size=2048

# Cache settings
CACHE_ENABLED=true
CACHE_TTL=300000
```

### Firewall Configuration

#### Ubuntu/Debian (UFW)

```bash
# Enable firewall
sudo ufw enable

# Allow SSH
sudo ufw allow ssh

# Allow SMTP ports
sudo ufw allow 25/tcp
sudo ufw allow 587/tcp
sudo ufw allow 465/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow API port (if not behind reverse proxy)
sudo ufw allow 3001/tcp

# Check status
sudo ufw status
```

#### CentOS/RHEL (firewalld)

```bash
# Start and enable firewalld
sudo systemctl start firewalld
sudo systemctl enable firewalld

# Allow services
sudo firewall-cmd --permanent --add-service=smtp
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https

# Allow specific ports
sudo firewall-cmd --permanent --add-port=587/tcp
sudo firewall-cmd --permanent --add-port=465/tcp
sudo firewall-cmd --permanent --add-port=3001/tcp

# Reload configuration
sudo firewall-cmd --reload

# Check status
sudo firewall-cmd --list-all
```

#### Windows Firewall

```powershell
# Allow SMTP ports
New-NetFirewallRule -DisplayName "SMTP Port 25" -Direction Inbound -Protocol TCP -LocalPort 25 -Action Allow
New-NetFirewallRule -DisplayName "SMTP Port 587" -Direction Inbound -Protocol TCP -LocalPort 587 -Action Allow
New-NetFirewallRule -DisplayName "SMTP Port 465" -Direction Inbound -Protocol TCP -LocalPort 465 -Action Allow

# Allow HTTP/HTTPS
New-NetFirewallRule -DisplayName "HTTP Port 80" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
New-NetFirewallRule -DisplayName "HTTPS Port 443" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow

# Allow API port
New-NetFirewallRule -DisplayName "SMTP Relay API" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow
```

## Performance Tuning

### Node.js Performance

#### Memory Optimization

```bash
# Set Node.js memory limits
export NODE_OPTIONS="--max-old-space-size=2048 --max-semi-space-size=128"

# For systemd service, add to service file:
Environment=NODE_OPTIONS=--max-old-space-size=2048
```

#### Process Management with PM2

```bash
# Install PM2
npm install -g pm2

# Create ecosystem file
```

**ecosystem.config.js**:
```javascript
module.exports = {
  apps: [{
    name: 'smtp-relay',
    script: './dist/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    max_memory_restart: '1G',
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_file: './logs/pm2-combined.log',
    time: true,
    max_restarts: 10,
    min_uptime: '10s',
    watch: false,
    ignore_watch: ['node_modules', 'logs', 'data']
  }]
};
```

```bash
# Start with PM2
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup startup script
pm2 startup

# Monitor processes
pm2 monit
```

### Database Performance (Future)

For large deployments, consider migrating to a database backend:

#### PostgreSQL Configuration

```sql
-- Create database and user
CREATE DATABASE smtprelay;
CREATE USER smtprelay WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE smtprelay TO smtprelay;

-- Performance tuning parameters
-- postgresql.conf
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
```

## Monitoring Setup

### Application Monitoring

#### PM2 Monitoring

```bash
# Install PM2 Plus for monitoring
pm2 install pm2-server-monit

# Link to PM2 Plus dashboard
pm2 plus
```

#### Custom Health Checks

**health-check.sh**:
```bash
#!/bin/bash

# Check API health
API_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/health)

if [ "$API_STATUS" != "200" ]; then
    echo "API health check failed: HTTP $API_STATUS"
    exit 1
fi

# Check SMTP port
SMTP_STATUS=$(nc -z localhost 25 && echo "open" || echo "closed")

if [ "$SMTP_STATUS" != "open" ]; then
    echo "SMTP port check failed"
    exit 1
fi

# Check disk space
DISK_USAGE=$(df /opt/smtp-relay | awk 'NR==2 {print $5}' | sed 's/%//')

if [ "$DISK_USAGE" -gt 80 ]; then
    echo "Disk usage high: ${DISK_USAGE}%"
    exit 1
fi

echo "All health checks passed"
exit 0
```

#### System Monitoring with Prometheus

**prometheus.yml**:
```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'smtp-relay'
    static_configs:
      - targets: ['localhost:3001']
    metrics_path: '/api/metrics'
    scrape_interval: 30s
```

### Log Management

#### Logrotate Configuration

**/etc/logrotate.d/smtp-relay**:
```
/opt/smtp-relay/backend/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 smtprelay smtprelay
    postrotate
        systemctl reload smtp-relay || true
    endscript
}
```

#### Centralized Logging with ELK Stack

**filebeat.yml**:
```yaml
filebeat.inputs:
- type: log
  enabled: true
  paths:
    - /opt/smtp-relay/backend/logs/*.log
  fields:
    service: smtp-relay
  fields_under_root: true

output.elasticsearch:
  hosts: ["localhost:9200"]

setup.kibana:
  host: "localhost:5601"
```

## Backup and Recovery

### Backup Strategy

#### Automated Backup Script

**backup.sh**:
```bash
#!/bin/bash

BACKUP_DIR="/opt/smtp-relay/backups"
DATE=$(date +%Y%m%d_%H%M%S)
APP_DIR="/opt/smtp-relay/backend"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Backup data directory
tar -czf "$BACKUP_DIR/data_$DATE.tar.gz" -C "$APP_DIR" data/

# Backup configuration
tar -czf "$BACKUP_DIR/config_$DATE.tar.gz" -C "$APP_DIR" .env

# Backup logs (last 7 days)
find "$APP_DIR/logs" -name "*.log" -mtime -7 -exec tar -czf "$BACKUP_DIR/logs_$DATE.tar.gz" {} +

# Clean old backups (keep 30 days)
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +30 -delete

# Verify backup integrity
tar -tzf "$BACKUP_DIR/data_$DATE.tar.gz" > /dev/null
if [ $? -eq 0 ]; then
    echo "Backup completed successfully: $DATE"
else
    echo "Backup verification failed: $DATE"
    exit 1
fi
```

#### Cron Job Setup

```bash
# Add to crontab
crontab -e

# Backup daily at 2 AM
0 2 * * * /opt/smtp-relay/scripts/backup.sh >> /var/log/smtp-relay-backup.log 2>&1
```

### Recovery Procedures

#### Data Recovery

```bash
# Stop service
sudo systemctl stop smtp-relay

# Restore data
cd /opt/smtp-relay/backend
tar -xzf /opt/smtp-relay/backups/data_YYYYMMDD_HHMMSS.tar.gz

# Set permissions
chown -R smtprelay:smtprelay data/
chmod -R 700 data/

# Start service
sudo systemctl start smtp-relay
```

#### Configuration Recovery

```bash
# Restore configuration
tar -xzf /opt/smtp-relay/backups/config_YYYYMMDD_HHMMSS.tar.gz -C /opt/smtp-relay/backend/

# Set permissions
chown smtprelay:smtprelay /opt/smtp-relay/backend/.env
chmod 600 /opt/smtp-relay/backend/.env

# Restart service
sudo systemctl restart smtp-relay
```

## Maintenance Procedures

### Regular Maintenance Tasks

#### Daily Tasks
- Check system health and logs
- Monitor disk space usage
- Verify backup completion
- Review security alerts

#### Weekly Tasks
- Update system packages
- Review and rotate logs
- Check SSL certificate status
- Update application dependencies

#### Monthly Tasks
- Security audit and review
- Performance analysis
- Capacity planning review
- Update documentation

### Update Procedures

#### Application Updates

```bash
# Create maintenance window
sudo systemctl stop smtp-relay

# Backup current installation
sudo tar -czf /tmp/smtp-relay-backup-$(date +%Y%m%d).tar.gz -C /opt smtp-relay

# Pull latest changes
cd /opt/smtp-relay
sudo -u smtprelay git pull origin main

# Update dependencies
cd backend
sudo -u smtprelay npm ci --production

# Build frontend
cd ../frontend  
sudo -u smtprelay npm ci
sudo -u smtprelay npm run build
sudo -u smtprelay cp -r dist/* ../backend/public/

# Run any migration scripts
cd ../backend
sudo -u smtprelay npm run migrate

# Start service
sudo systemctl start smtp-relay

# Verify deployment
curl -f http://localhost:3001/api/health
```

#### Rollback Procedures

```bash
# Stop service
sudo systemctl stop smtp-relay

# Remove current installation
sudo rm -rf /opt/smtp-relay

# Restore from backup
sudo tar -xzf /tmp/smtp-relay-backup-YYYYMMDD.tar.gz -C /opt/

# Set permissions
sudo chown -R smtprelay:smtprelay /opt/smtp-relay

# Start service
sudo systemctl start smtp-relay
```

## Troubleshooting

### Common Issues

#### Service Won't Start

**Check logs**:
```bash
sudo journalctl -u smtp-relay -f
```

**Common causes**:
- Port already in use
- Permission issues
- Configuration errors
- Missing dependencies

**Solutions**:
```bash
# Check port usage
sudo netstat -tulpn | grep :3001

# Check file permissions
ls -la /opt/smtp-relay/backend/.env

# Validate configuration
node -c /opt/smtp-relay/backend/dist/server.js

# Check dependencies
cd /opt/smtp-relay/backend && npm audit
```

#### High Memory Usage

**Monitor memory**:
```bash
# Check Node.js process
ps aux | grep node

# Monitor with htop
htop

# Check PM2 processes
pm2 monit
```

**Solutions**:
- Increase Node.js memory limits
- Enable garbage collection
- Check for memory leaks
- Scale horizontally

#### SMTP Connection Issues

**Check connectivity**:
```bash
# Test SMTP port
telnet localhost 25

# Check Exchange Online connectivity
curl -I https://graph.microsoft.com

# Review SMTP logs
tail -f /opt/smtp-relay/backend/logs/smtp-relay.log
```

### Emergency Procedures

#### Service Recovery

```bash
# Quick restart
sudo systemctl restart smtp-relay

# Force kill and restart
sudo pkill -f smtp-relay
sudo systemctl start smtp-relay

# Emergency rollback
sudo systemctl stop smtp-relay
sudo tar -xzf /tmp/smtp-relay-backup-latest.tar.gz -C /opt/
sudo systemctl start smtp-relay
```

#### Data Recovery

```bash
# Restore from latest backup
sudo systemctl stop smtp-relay
cd /opt/smtp-relay/backend
sudo tar -xzf ../backups/data_latest.tar.gz
sudo chown -R smtprelay:smtprelay data/
sudo systemctl start smtp-relay
```

This comprehensive deployment guide provides everything needed to successfully deploy and maintain the SMTP Relay system in production environments.