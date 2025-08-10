import { User, UserRole } from '../../../src/domain/entities/User';

describe('User Entity', () => {
  describe('create', () => {
    it('should create a new user with valid data', () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      };

      const user = User.create(userData);

      expect(user.id).toBeDefined();
      expect(user.username).toBe('testuser');
      expect(user.email).toBe('test@example.com');
      expect(user.role).toBe(UserRole.USER);
      expect(user.isActive).toBe(true);
      expect(user.mfaEnabled).toBe(false);
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });
  });

  describe('authentication', () => {
    let user: User;

    beforeEach(() => {
      user = User.create({
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      });
    });

    it('should record successful login', () => {
      const beforeLogin = user.lastLoginAt;
      const failedAttempts = user.failedLoginAttempts;

      user.recordSuccessfulLogin();

      expect(user.lastLoginAt).not.toBe(beforeLogin);
      expect(user.lastLoginAt).toBeInstanceOf(Date);
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.lockedUntil).toBeUndefined();
    });

    it('should record failed login attempt', () => {
      const initialAttempts = user.failedLoginAttempts;

      user.recordFailedLogin();

      expect(user.failedLoginAttempts).toBe(initialAttempts + 1);
    });

    it('should lock user after 5 failed attempts', () => {
      // Simulate 5 failed login attempts
      for (let i = 0; i < 5; i++) {
        user.recordFailedLogin();
      }

      expect(user.failedLoginAttempts).toBe(5);
      expect(user.isLocked()).toBe(true);
      expect(user.lockedUntil).toBeInstanceOf(Date);
    });

    it('should unlock user after successful login', () => {
      // Lock the user first
      for (let i = 0; i < 5; i++) {
        user.recordFailedLogin();
      }
      expect(user.isLocked()).toBe(true);

      // Successful login should unlock
      user.recordSuccessfulLogin();

      expect(user.isLocked()).toBe(false);
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.lockedUntil).toBeUndefined();
    });
  });

  describe('MFA management', () => {
    let user: User;

    beforeEach(() => {
      user = User.create({
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      });
    });

    it('should enable MFA', () => {
      const secret = 'test-totp-secret';

      user.enableMfa(secret);

      expect(user.mfaEnabled).toBe(true);
      expect(user.totpSecret).toBe(secret);
    });

    it('should disable MFA', () => {
      // Enable MFA first
      user.enableMfa('test-secret');
      expect(user.mfaEnabled).toBe(true);

      // Disable MFA
      user.disableMfa();

      expect(user.mfaEnabled).toBe(false);
      expect(user.totpSecret).toBeUndefined();
    });
  });

  describe('API key management', () => {
    let user: User;

    beforeEach(() => {
      user = User.create({
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      });
    });

    it('should add API key', () => {
      const apiKey = {
        id: 'key-1',
        name: 'Test Key',
        key: 'test-api-key',
        permissions: ['read', 'write'],
      };

      user.addApiKey(apiKey);

      expect(user.apiKeys).toHaveLength(1);
      expect(user.apiKeys[0].name).toBe('Test Key');
      expect(user.apiKeys[0].key).toBe('test-api-key');
      expect(user.apiKeys[0].createdAt).toBeInstanceOf(Date);
    });

    it('should remove API key', () => {
      const apiKey = {
        id: 'key-1',
        name: 'Test Key',
        key: 'test-api-key',
        permissions: ['read'],
      };

      user.addApiKey(apiKey);
      expect(user.apiKeys).toHaveLength(1);

      user.removeApiKey('key-1');
      expect(user.apiKeys).toHaveLength(0);
    });
  });

  describe('role management', () => {
    let user: User;

    beforeEach(() => {
      user = User.create({
        username: 'testuser',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        role: UserRole.USER,
        isActive: true,
        mfaEnabled: false,
        webAuthnCredentials: [],
        apiKeys: [],
        failedLoginAttempts: 0,
      });
    });

    it('should update user role', () => {
      expect(user.role).toBe(UserRole.USER);

      user.updateRole(UserRole.ADMIN);

      expect(user.role).toBe(UserRole.ADMIN);
    });

    it('should activate user', () => {
      user.deactivate();
      expect(user.isActive).toBe(false);

      user.activate();
      expect(user.isActive).toBe(true);
    });

    it('should deactivate user', () => {
      expect(user.isActive).toBe(true);

      user.deactivate();
      expect(user.isActive).toBe(false);
    });
  });
});