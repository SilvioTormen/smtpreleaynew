import * as fs from 'fs-extra';
import * as path from 'path';
import { User, UserProps, UserRepository, UserRepositoryExtended, UserQueryOptions } from '../../domain';

export class FileUserRepository implements UserRepositoryExtended {
  private readonly filePath: string;
  private users: Map<string, UserProps> = new Map();
  private usernameIndex: Map<string, string> = new Map();
  private emailIndex: Map<string, string> = new Map();
  private apiKeyIndex: Map<string, string> = new Map();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'users.json');
    this.loadData();
  }

  async findById(id: string): Promise<User | null> {
    const userData = this.users.get(id);
    return userData ? User.fromPersistence(userData) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const userId = this.usernameIndex.get(username.toLowerCase());
    return userId ? this.findById(userId) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const userId = this.emailIndex.get(email.toLowerCase());
    return userId ? this.findById(userId) : null;
  }

  async findByApiKey(apiKey: string): Promise<User | null> {
    const userId = this.apiKeyIndex.get(apiKey);
    return userId ? this.findById(userId) : null;
  }

  async findAll(): Promise<User[]> {
    const users: User[] = [];
    for (const userData of this.users.values()) {
      users.push(User.fromPersistence(userData));
    }
    return users;
  }

  async findWithOptions(options: UserQueryOptions): Promise<{ users: User[]; total: number }> {
    let users = await this.findAll();
    const total = users.length;

    // Filter by role
    if (options.role) {
      users = users.filter(user => user.role === options.role);
    }

    // Filter by active status
    if (options.isActive !== undefined) {
      users = users.filter(user => user.isActive === options.isActive);
    }

    // Sort
    if (options.sortBy) {
      users.sort((a, b) => {
        let aValue: any, bValue: any;

        switch (options.sortBy) {
          case 'username':
            aValue = a.username;
            bValue = b.username;
            break;
          case 'email':
            aValue = a.email;
            bValue = b.email;
            break;
          case 'createdAt':
            aValue = a.createdAt;
            bValue = b.createdAt;
            break;
          case 'lastLoginAt':
            aValue = a.lastLoginAt;
            bValue = b.lastLoginAt;
            break;
          default:
            return 0;
        }

        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;

        if (aValue < bValue) return options.sortOrder === 'desc' ? 1 : -1;
        if (aValue > bValue) return options.sortOrder === 'desc' ? -1 : 1;
        return 0;
      });
    }

    // Paginate
    const offset = options.offset || 0;
    const limit = options.limit || users.length;
    users = users.slice(offset, offset + limit);

    return { users, total };
  }

  async findActiveUsers(): Promise<User[]> {
    const users = await this.findAll();
    return users.filter(user => user.isActive);
  }

  async findLockedUsers(): Promise<User[]> {
    const users = await this.findAll();
    return users.filter(user => user.isLocked());
  }

  async countByRole(): Promise<Record<string, number>> {
    const users = await this.findAll();
    const counts: Record<string, number> = {};

    for (const user of users) {
      counts[user.role] = (counts[user.role] || 0) + 1;
    }

    return counts;
  }

  async save(user: User): Promise<void> {
    const userData = user.toJSON();
    const existingData = this.users.get(user.id);

    // Update indices
    this.usernameIndex.set(user.username.toLowerCase(), user.id);
    this.emailIndex.set(user.email.toLowerCase(), user.id);

    // Update API key indices
    if (existingData) {
      // Remove old API keys from index
      for (const apiKey of existingData.apiKeys) {
        this.apiKeyIndex.delete(apiKey.key);
      }
    }

    // Add new API keys to index
    for (const apiKey of user.apiKeys) {
      this.apiKeyIndex.set(apiKey.key, user.id);
    }

    this.users.set(user.id, userData);
    await this.saveData();
  }

  async delete(id: string): Promise<void> {
    const userData = this.users.get(id);
    if (userData) {
      // Remove from indices
      this.usernameIndex.delete(userData.username.toLowerCase());
      this.emailIndex.delete(userData.email.toLowerCase());
      
      for (const apiKey of userData.apiKeys) {
        this.apiKeyIndex.delete(apiKey.key);
      }

      this.users.delete(id);
      await this.saveData();
    }
  }

  async exists(username: string, email: string): Promise<boolean> {
    return (
      this.usernameIndex.has(username.toLowerCase()) ||
      this.emailIndex.has(email.toLowerCase())
    );
  }

  private async loadData(): Promise<void> {
    try {
      if (await fs.pathExists(this.filePath)) {
        const data = await fs.readJSON(this.filePath);
        this.users.clear();
        this.usernameIndex.clear();
        this.emailIndex.clear();
        this.apiKeyIndex.clear();

        for (const userData of data) {
          this.users.set(userData.id, userData);
          this.usernameIndex.set(userData.username.toLowerCase(), userData.id);
          this.emailIndex.set(userData.email.toLowerCase(), userData.id);
          
          for (const apiKey of userData.apiKeys) {
            this.apiKeyIndex.set(apiKey.key, userData.id);
          }
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      // Initialize with empty data
      this.users.clear();
      this.usernameIndex.clear();
      this.emailIndex.clear();
      this.apiKeyIndex.clear();
    }
  }

  private async saveData(): Promise<void> {
    try {
      await fs.ensureDir(path.dirname(this.filePath));
      const data = Array.from(this.users.values());
      await fs.writeJSON(this.filePath, data, { spaces: 2 });
    } catch (error) {
      console.error('Error saving user data:', error);
      throw new Error('Failed to save user data');
    }
  }
}