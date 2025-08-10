import { EmailMessage, EmailStatus, EmailPriority } from '../entities/EmailMessage';

export interface EmailRepository {
  findById(id: string): Promise<EmailMessage | null>;
  findByMessageId(messageId: string): Promise<EmailMessage | null>;
  findAll(): Promise<EmailMessage[]>;
  findByStatus(status: EmailStatus): Promise<EmailMessage[]>;
  findPending(): Promise<EmailMessage[]>;
  findReadyForRetry(): Promise<EmailMessage[]>;
  save(email: EmailMessage): Promise<void>;
  delete(id: string): Promise<void>;
  deleteOlderThan(date: Date): Promise<number>;
}

export interface EmailQueryOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'attempts';
  sortOrder?: 'asc' | 'desc';
  status?: EmailStatus;
  priority?: EmailPriority;
  from?: string;
  to?: string;
  sourceDevice?: string;
  sourceIp?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  hasAttachments?: boolean;
}

export interface EmailRepositoryExtended extends EmailRepository {
  findWithOptions(options: EmailQueryOptions): Promise<{
    emails: EmailMessage[];
    total: number;
  }>;
  getQueueStats(): Promise<{
    total: number;
    queued: number;
    processing: number;
    delivered: number;
    failed: number;
    rejected: number;
    deferred: number;
  }>;
  getDeliveryStats(hours: number): Promise<{
    period: string;
    delivered: number;
    failed: number;
    deliveryRate: number;
  }[]>;
  findByDateRange(from: Date, to: Date): Promise<EmailMessage[]>;
  countByDevice(): Promise<Record<string, number>>;
  countByStatus(): Promise<Record<EmailStatus, number>>;
  getAverageDeliveryTime(): Promise<number>;
}