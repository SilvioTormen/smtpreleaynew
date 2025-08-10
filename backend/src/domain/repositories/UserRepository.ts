import { User } from '../entities/User';

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByApiKey(apiKey: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  save(user: User): Promise<void>;
  delete(id: string): Promise<void>;
  exists(username: string, email: string): Promise<boolean>;
}

export interface UserQueryOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'username' | 'email' | 'createdAt' | 'lastLoginAt';
  sortOrder?: 'asc' | 'desc';
  role?: string;
  isActive?: boolean;
}

export interface UserRepositoryExtended extends UserRepository {
  findWithOptions(options: UserQueryOptions): Promise<{
    users: User[];
    total: number;
  }>;
  findActiveUsers(): Promise<User[]>;
  findLockedUsers(): Promise<User[]>;
  countByRole(): Promise<Record<string, number>>;
}