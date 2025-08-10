export interface EmailAddressDto {
  address: string;
  name?: string;
}

export interface EmailAttachmentDto {
  filename: string;
  contentType: string;
  size: number;
  data?: string; // base64 encoded
  contentId?: string;
  disposition?: string;
}

export interface EmailHeaderDto {
  name: string;
  value: string;
}

export interface CreateEmailRequestDto {
  from: EmailAddressDto;
  to: EmailAddressDto[];
  cc?: EmailAddressDto[];
  bcc?: EmailAddressDto[];
  subject: string;
  body: string;
  htmlBody?: string;
  attachments?: EmailAttachmentDto[];
  headers?: EmailHeaderDto[];
  priority?: number;
  sourceDevice?: string;
}

export interface EmailResponseDto {
  id: string;
  messageId: string;
  from: EmailAddressDto;
  to: EmailAddressDto[];
  cc?: EmailAddressDto[];
  bcc?: EmailAddressDto[];
  subject: string;
  body: string;
  htmlBody?: string;
  attachments: EmailAttachmentSummaryDto[];
  headers: EmailHeaderDto[];
  status: string;
  priority: number;
  attempts: number;
  maxAttempts: number;
  lastAttemptAt?: string;
  nextAttemptAt?: string;
  deliveredAt?: string;
  errorMessage?: string;
  sourceDevice?: string;
  sourceIp: string;
  size: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmailAttachmentSummaryDto {
  filename: string;
  contentType: string;
  size: number;
  contentId?: string;
  disposition?: string;
}

export interface EmailQueueStatsDto {
  total: number;
  queued: number;
  processing: number;
  delivered: number;
  failed: number;
  rejected: number;
  deferred: number;
}

export interface EmailDeliveryStatsDto {
  period: string;
  delivered: number;
  failed: number;
  deliveryRate: number;
}

export interface EmailQueryDto {
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: string;
  priority?: number;
  from?: string;
  to?: string;
  sourceDevice?: string;
  sourceIp?: string;
  createdAfter?: string;
  createdBefore?: string;
  hasAttachments?: boolean;
}

export interface EmailListResponseDto {
  emails: EmailResponseDto[];
  total: number;
  limit: number;
  offset: number;
}

export interface ResendEmailRequestDto {
  id: string;
}

export interface RetryFailedEmailsRequestDto {
  maxAge?: number; // hours
  status?: string;
}

export interface EmailValidationResultDto {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}