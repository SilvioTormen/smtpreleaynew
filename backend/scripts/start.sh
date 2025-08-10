#!/bin/bash

# SMTP Relay Startup Script

echo "🚀 Starting SMTP Relay Backend..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18 or later."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2)
REQUIRED_VERSION="18.0.0"

if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
    echo "❌ Node.js version $NODE_VERSION is too old. Please install Node.js 18 or later."
    exit 1
fi

echo "✅ Node.js version: $NODE_VERSION"

# Check if npm is available
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm."
    exit 1
fi

echo "✅ npm is available"

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
    echo "✅ Dependencies installed"
else
    echo "✅ Dependencies already installed"
fi

# Create .env file from .env.example if it doesn't exist
if [ ! -f ".env" ]; then
    if [ -f ".env.example" ]; then
        echo "📝 Creating .env file from .env.example..."
        cp .env.example .env
        echo "✅ .env file created"
        echo "⚠️  Please review and update the .env file with your configuration"
    else
        echo "⚠️  .env.example not found, using default environment"
    fi
else
    echo "✅ .env file exists"
fi

# Initialize data directories and default user
echo "📁 Initializing data directories..."
npm run init-data
if [ $? -ne 0 ]; then
    echo "❌ Failed to initialize data"
    exit 1
fi

# Build the application
echo "🔨 Building application..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Build failed"
    exit 1
fi

echo "✅ Build completed"
echo ""
echo "🎉 SMTP Relay Backend is ready!"
echo ""
echo "📊 Default Admin Credentials:"
echo "   Username: admin"
echo "   Password: admin123!"
echo "   Email: admin@smtp-relay.local"
echo ""
echo "⚠️  IMPORTANT: Change the default password after first login!"
echo ""
echo "🌐 API will be available at: http://localhost:3001"
echo "📋 Health check: http://localhost:3001/health"
echo "📖 API documentation: See README.md"
echo ""

# Start the server based on environment
if [ "$NODE_ENV" = "production" ]; then
    echo "🚀 Starting production server..."
    npm start
else
    echo "🚀 Starting development server..."
    npm run dev
fi