export interface LoginRequestDto {
  username: string;
  password: string;
  totpCode?: string;
  rememberMe?: boolean;
}

export interface LoginResponseDto {
  success: boolean;
  requiresMfa?: boolean;
  mfaChallenge?: {
    type: 'totp' | 'webauthn';
    challenge?: string;
  };
  user?: UserResponseDto;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface UserResponseDto {
  id: string;
  username: string;
  email: string;
  role: string;
  isActive: boolean;
  mfaEnabled: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
}

export interface RefreshTokenResponseDto {
  accessToken: string;
  expiresIn: number;
}

export interface ChangePasswordRequestDto {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordRequestDto {
  email: string;
}

export interface ResetPasswordConfirmRequestDto {
  token: string;
  newPassword: string;
}

export interface EnableMfaRequestDto {
  password: string;
}

export interface EnableMfaResponseDto {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface ConfirmMfaRequestDto {
  totpCode: string;
}

export interface DisableMfaRequestDto {
  password: string;
  totpCode: string;
}

export interface WebAuthnRegisterStartDto {
  username?: string;
}

export interface WebAuthnRegisterCompleteDto {
  response: any; // WebAuthn response object
  name: string;
}

export interface WebAuthnLoginStartDto {
  username: string;
}

export interface WebAuthnLoginCompleteDto {
  response: any; // WebAuthn response object
}

export interface ApiKeyCreateRequestDto {
  name: string;
  permissions: string[];
  expiresIn?: number; // days
}

export interface ApiKeyResponseDto {
  id: string;
  name: string;
  key: string;
  permissions: string[];
  expiresAt?: string;
  createdAt: string;
}

export interface SessionDto {
  id: string;
  userId: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}