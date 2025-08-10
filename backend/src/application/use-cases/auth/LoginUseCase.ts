import { User, UserRepository } from '../../../domain';
import { LoginRequestDto, LoginResponseDto, UserResponseDto } from '../../dto';

export interface PasswordService {
  compare(password: string, hash: string): Promise<boolean>;
}

export interface TotpService {
  verify(secret: string, token: string, window?: number): boolean;
}

export interface TokenService {
  generateAccessToken(userId: string, role: string): string;
  generateRefreshToken(userId: string): string;
  getTokenExpiration(): number;
}

export class LoginUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordService: PasswordService,
    private readonly totpService: TotpService,
    private readonly tokenService: TokenService
  ) {}

  async execute(request: LoginRequestDto): Promise<LoginResponseDto> {
    const { username, password, totpCode, rememberMe } = request;

    // Find user by username or email
    let user = await this.userRepository.findByUsername(username);
    if (!user) {
      user = await this.userRepository.findByEmail(username);
    }

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new Error('Account is disabled');
    }

    // Check if user is locked
    if (user.isLocked()) {
      throw new Error('Account is temporarily locked due to failed login attempts');
    }

    // Verify password
    const isPasswordValid = await this.passwordService.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      user.recordFailedLogin();
      await this.userRepository.save(user);
      throw new Error('Invalid credentials');
    }

    // Check MFA if enabled
    if (user.mfaEnabled) {
      if (!totpCode) {
        return {
          success: false,
          requiresMfa: true,
          mfaChallenge: {
            type: 'totp',
          },
        };
      }

      if (!user.totpSecret) {
        throw new Error('MFA configuration error');
      }

      const isTotpValid = this.totpService.verify(user.totpSecret, totpCode);
      if (!isTotpValid) {
        user.recordFailedLogin();
        await this.userRepository.save(user);
        throw new Error('Invalid MFA code');
      }
    }

    // Record successful login
    user.recordSuccessfulLogin();
    await this.userRepository.save(user);

    // Generate tokens
    const accessToken = this.tokenService.generateAccessToken(user.id, user.role);
    const refreshToken = this.tokenService.generateRefreshToken(user.id);
    const expiresIn = this.tokenService.getTokenExpiration();

    const userResponse: UserResponseDto = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      mfaEnabled: user.mfaEnabled,
      lastLoginAt: user.lastLoginAt?.toISOString(),
      createdAt: user.createdAt?.toISOString() ?? new Date().toISOString(),
    };

    return {
      success: true,
      user: userResponse,
      accessToken,
      refreshToken,
      expiresIn,
    };
  }
}