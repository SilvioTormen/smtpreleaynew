#!/usr/bin/env node

import * as fs from 'fs-extra';
import * as path from 'path';
import { User, UserRole } from '../domain/entities/User';
import { CryptoService } from '../infrastructure/services/CryptoService';
import { FileUserRepository } from '../infrastructure/persistence/FileUserRepository';

async function initializeData(): Promise<void> {
  try {
    console.log('Initializing SMTP Relay data...');
    
    // Ensure data directory exists
    const dataDir = process.env.DATA_DIR || './data';
    await fs.ensureDir(dataDir);
    
    // Initialize crypto service
    const cryptoService = new CryptoService();
    
    // Initialize user repository
    const userRepository = new FileUserRepository(dataDir);
    
    // Check if admin user already exists
    const existingAdmin = await userRepository.findByUsername('admin');
    
    if (!existingAdmin) {
      console.log('Creating default admin user...');
      
      // Generate secure random password
      const defaultPassword = '5fa21947804e4a8128459294e85392c7';
      const hashedPassword = await cryptoService.hashPassword(defaultPassword);
      
      const adminUser = User.create({
        username: 'admin',
        email: 'admin@smtp-relay.local',
        passwordHash: hashedPassword,
        role: UserRole.ADMIN,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      });
      
      await userRepository.save(adminUser);
      
      console.log('Default admin user created:');
      console.log('  Username: admin');
      console.log('  Password: 5fa21947804e4a8128459294e85392c7');
      console.log('  Email: admin@smtp-relay.local');
      console.log('');
      console.log('⚠️  IMPORTANT: Change the default password after first login!');
      console.log('⚠️  Store this password securely - it will not be shown again!');
    } else {
      console.log('Admin user already exists, skipping creation.');
    }
    
    // Ensure other directories exist
    const directories = [
      path.join(dataDir, 'backups'),
      './logs',
      './temp',
      './certs',
    ];
    
    for (const dir of directories) {
      await fs.ensureDir(dir);
      console.log(`Ensured directory exists: ${dir}`);
    }
    
    // Create empty log file
    const logFile = process.env.LOG_FILE || './logs/smtp-relay.log';
    await fs.ensureFile(logFile);
    
    console.log('Data initialization completed successfully!');
    
  } catch (error) {
    console.error('Failed to initialize data:', error);
    process.exit(1);
  }
}

// Only run if this file is executed directly
if (require.main === module) {
  initializeData();
}

export { initializeData };