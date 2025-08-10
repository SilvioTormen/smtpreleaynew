import { v4 as uuidv4 } from 'uuid';

export interface EmailMessageProps {
  id?: string;
  messageId: string;
  from: EmailAddress;
  to: EmailAddress[];
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
  subject: string;
  body: string;
  htmlBody?: string;
  attachments: EmailAttachment[];
  headers: EmailHeader[];
  originalHeaders: EmailHeader[];
  status: EmailStatus;
  priority: EmailPriority;
  attempts: number;
  maxAttempts: number;
  lastAttemptAt?: Date;
  nextAttemptAt?: Date;
  deliveredAt?: Date;
  errorMessage?: string;
  sourceDevice?: string;
  sourceIp: string;
  size: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface EmailAddress {
  address: string;
  name?: string;
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  size: number;
  data: Buffer;
  contentId?: string;
  disposition?: string;
}

export interface EmailHeader {
  name: string;
  value: string;
}

export enum EmailStatus {
  QUEUED = 'queued',
  PROCESSING = 'processing',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  REJECTED = 'rejected',
  DEFERRED = 'deferred',
}

export enum EmailPriority {
  LOW = 1,
  NORMAL = 3,
  HIGH = 5,
}

export class EmailMessage {
  private constructor(private readonly props: EmailMessageProps) {}

  static create(
    props: Omit<EmailMessageProps, 'id' | 'createdAt' | 'updatedAt'>
  ): EmailMessage {
    return new EmailMessage({
      ...props,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static fromPersistence(props: EmailMessageProps): EmailMessage {
    return new EmailMessage(props);
  }

  get id(): string {
    return this.props.id!;
  }

  get messageId(): string {
    return this.props.messageId;
  }

  get from(): EmailAddress {
    return { ...this.props.from };
  }

  get to(): EmailAddress[] {
    return [...this.props.to];
  }

  get cc(): EmailAddress[] | undefined {
    return this.props.cc ? [...this.props.cc] : undefined;
  }

  get bcc(): EmailAddress[] | undefined {
    return this.props.bcc ? [...this.props.bcc] : undefined;
  }

  get subject(): string {
    return this.props.subject;
  }

  get body(): string {
    return this.props.body;
  }

  get htmlBody(): string | undefined {
    return this.props.htmlBody;
  }

  get attachments(): EmailAttachment[] {
    return [...this.props.attachments];
  }

  get headers(): EmailHeader[] {
    return [...this.props.headers];
  }

  get originalHeaders(): EmailHeader[] {
    return [...this.props.originalHeaders];
  }

  get status(): EmailStatus {
    return this.props.status;
  }

  get priority(): EmailPriority {
    return this.props.priority;
  }

  get attempts(): number {
    return this.props.attempts;
  }

  get maxAttempts(): number {
    return this.props.maxAttempts;
  }

  get lastAttemptAt(): Date | undefined {
    return this.props.lastAttemptAt;
  }

  get nextAttemptAt(): Date | undefined {
    return this.props.nextAttemptAt;
  }

  get deliveredAt(): Date | undefined {
    return this.props.deliveredAt;
  }

  get errorMessage(): string | undefined {
    return this.props.errorMessage;
  }

  get sourceDevice(): string | undefined {
    return this.props.sourceDevice;
  }

  get sourceIp(): string {
    return this.props.sourceIp;
  }

  get size(): number {
    return this.props.size;
  }

  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }

  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }

  updateStatus(status: EmailStatus, errorMessage?: string): void {
    this.props.status = status;
    this.props.errorMessage = errorMessage;
    this.props.updatedAt = new Date();

    if (status === EmailStatus.DELIVERED) {
      this.props.deliveredAt = new Date();
    }
  }

  incrementAttempt(): void {
    this.props.attempts += 1;
    this.props.lastAttemptAt = new Date();
    this.props.updatedAt = new Date();

    // Calculate next attempt time with exponential backoff
    const backoffMs = Math.min(
      1000 * Math.pow(2, this.props.attempts - 1),
      300000 // Max 5 minutes
    );
    this.props.nextAttemptAt = new Date(Date.now() + backoffMs);
  }

  canRetry(): boolean {
    return (
      this.props.attempts < this.props.maxAttempts &&
      this.props.status !== EmailStatus.DELIVERED &&
      this.props.status !== EmailStatus.REJECTED
    );
  }

  isReadyForRetry(): boolean {
    if (!this.canRetry()) {
      return false;
    }

    if (!this.props.nextAttemptAt) {
      return true;
    }

    return this.props.nextAttemptAt <= new Date();
  }

  addHeader(name: string, value: string): void {
    this.props.headers.push({ name, value });
    this.props.updatedAt = new Date();
  }

  removeHeader(name: string): void {
    this.props.headers = this.props.headers.filter(h => h.name !== name);
    this.props.updatedAt = new Date();
  }

  updateHeader(name: string, value: string): void {
    const existingHeader = this.props.headers.find(h => h.name === name);
    if (existingHeader) {
      existingHeader.value = value;
    } else {
      this.props.headers.push({ name, value });
    }
    this.props.updatedAt = new Date();
  }

  getHeaderValue(name: string): string | undefined {
    return this.props.headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value;
  }

  setPriority(priority: EmailPriority): void {
    this.props.priority = priority;
    this.props.updatedAt = new Date();
  }

  getAllRecipients(): EmailAddress[] {
    const recipients = [...this.props.to];
    if (this.props.cc) {
      recipients.push(...this.props.cc);
    }
    if (this.props.bcc) {
      recipients.push(...this.props.bcc);
    }
    return recipients;
  }

  toJSON(): EmailMessageProps {
    return {
      ...this.props,
      attachments: this.props.attachments.map(att => ({
        ...att,
        data: Buffer.from(att.data.toString('base64'), 'base64'),
      })),
    };
  }
}