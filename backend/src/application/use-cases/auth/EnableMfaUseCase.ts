import { UserRepository } from '../../../domain';
import { EnableMfaRequestDto, EnableMfaResponseDto } from '../../dto';

export interface MfaService {
  generateSecret(): string;
  generateQrCode(secret: string, username: string, issuer: string): Promise<string>;
  generateBackupCodes(): string[];
}

export class EnableMfaUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly mfaService: MfaService,
    private readonly passwordService: { compare(password: string, hash: string): Promise<boolean> }
  ) {}

  async execute(userId: string, request: EnableMfaRequestDto): Promise<EnableMfaResponseDto> {
    const { password } = request;

    // Get user
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Verify current password
    const isPasswordValid = await this.passwordService.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Invalid password');
    }

    // Check if MFA is already enabled
    if (user.mfaEnabled) {
      throw new Error('MFA is already enabled');
    }

    // Generate TOTP secret
    const secret = this.mfaService.generateSecret();

    // Generate QR code
    const qrCode = await this.mfaService.generateQrCode(
      secret,
      user.username,
      'SMTP Relay'
    );

    // Generate backup codes
    const backupCodes = this.mfaService.generateBackupCodes();

    // Note: Don't save to user yet - wait for confirmation
    // The secret will be saved when the user confirms with a valid TOTP code

    return {
      secret,
      qrCode,
      backupCodes,
    };
  }
}