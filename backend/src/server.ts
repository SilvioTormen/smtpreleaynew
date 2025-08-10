#!/usr/bin/env node

import SmtpRelayApp from './app';

async function startServer(): Promise<void> {
  try {
    const app = new SmtpRelayApp();
    await app.start();
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Only start server if this file is run directly
if (require.main === module) {
  startServer();
}

export { startServer };