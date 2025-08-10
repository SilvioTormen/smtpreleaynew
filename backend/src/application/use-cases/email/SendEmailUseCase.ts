import { EmailMessage, EmailStatus, EmailPriority, EmailRepository } from '../../../domain';
import { EmailValidationService } from '../../../domain/services/EmailValidationService';
import { CreateEmailRequestDto, EmailResponseDto } from '../../dto';

export interface EmailDeliveryService {
  deliver(email: EmailMessage): Promise<void>;
}

export class SendEmailUseCase {
  constructor(
    private readonly emailRepository: EmailRepository,
    private readonly validationService: EmailValidationService,
    private readonly deliveryService: EmailDeliveryService
  ) {}

  async execute(request: CreateEmailRequestDto, sourceIp: string): Promise<EmailResponseDto> {
    const { from, to, cc, bcc, subject, body, htmlBody, attachments = [], headers = [], priority = 3, sourceDevice } = request;

    // Create email entity
    const email = EmailMessage.create({
      messageId: this.generateMessageId(),
      from,
      to,
      cc,
      bcc,
      subject,
      body,
      htmlBody,
      attachments: attachments.map(att => ({
        ...att,
        data: Buffer.from(att.data || '', 'base64'),
      })),
      headers,
      originalHeaders: [...headers],
      status: EmailStatus.QUEUED,
      priority: this.mapPriority(priority),
      attempts: 0,
      maxAttempts: 3,
      sourceDevice,
      sourceIp,
      size: this.calculateSize(body, htmlBody, attachments),
    });

    // Validate email
    const validation = this.validationService.validate(email);
    if (!validation.isValid) {
      email.updateStatus(EmailStatus.REJECTED, validation.errors.join('; '));
      await this.emailRepository.save(email);
      
      throw new Error(`Email validation failed: ${validation.errors.join(', ')}`);
    }

    // Check for spam-like content
    if (this.validationService.isSpamLike(email)) {
      email.updateStatus(EmailStatus.REJECTED, 'Email flagged as potential spam');
      await this.emailRepository.save(email);
      
      throw new Error('Email rejected: flagged as potential spam');
    }

    // Add standard headers
    this.addStandardHeaders(email);

    // Save to repository
    await this.emailRepository.save(email);

    // Attempt immediate delivery for high priority emails
    if (email.priority === EmailPriority.HIGH) {
      try {
        email.updateStatus(EmailStatus.PROCESSING);
        await this.emailRepository.save(email);
        
        await this.deliveryService.deliver(email);
        
        email.updateStatus(EmailStatus.DELIVERED);
        await this.emailRepository.save(email);
      } catch (error) {
        email.incrementAttempt();
        email.updateStatus(
          EmailStatus.FAILED,
          error instanceof Error ? error.message : 'Delivery failed'
        );
        await this.emailRepository.save(email);
      }
    }

    return this.toDto(email);
  }

  private generateMessageId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const hostname = process.env.SMTP_HOSTNAME || 'smtp-relay.local';
    return `${timestamp}.${random}@${hostname}`;
  }

  private mapPriority(priority: number): EmailPriority {
    if (priority >= 5) return EmailPriority.HIGH;
    if (priority <= 1) return EmailPriority.LOW;
    return EmailPriority.NORMAL;
  }

  private calculateSize(body: string, htmlBody?: string, attachments: any[] = []): number {
    let size = Buffer.byteLength(body, 'utf8');
    
    if (htmlBody) {
      size += Buffer.byteLength(htmlBody, 'utf8');
    }

    for (const attachment of attachments) {
      if (attachment.data) {
        size += Buffer.byteLength(attachment.data, 'base64');
      } else {
        size += attachment.size || 0;
      }
    }

    return size;
  }

  private addStandardHeaders(email: EmailMessage): void {
    const now = new Date();
    
    // Add Message-ID if not present
    if (!email.getHeaderValue('Message-ID')) {
      email.addHeader('Message-ID', `<${email.messageId}>`);
    }

    // Add Date if not present
    if (!email.getHeaderValue('Date')) {
      email.addHeader('Date', now.toUTCString());
    }

    // Add MIME version
    if (!email.getHeaderValue('MIME-Version')) {
      email.addHeader('MIME-Version', '1.0');
    }

    // Add X-Mailer
    email.addHeader('X-Mailer', 'SMTP Relay v2.0.0');

    // Add X-Priority based on priority
    const priorityMap = {
      [EmailPriority.HIGH]: '1 (Highest)',
      [EmailPriority.NORMAL]: '3 (Normal)',
      [EmailPriority.LOW]: '5 (Lowest)',
    };
    
    if (!email.getHeaderValue('X-Priority')) {
      email.addHeader('X-Priority', priorityMap[email.priority]);
    }
  }

  private toDto(email: EmailMessage): EmailResponseDto {
    return {
      id: email.id,
      messageId: email.messageId,
      from: email.from,
      to: email.to,
      cc: email.cc,
      bcc: email.bcc,
      subject: email.subject,
      body: email.body,
      htmlBody: email.htmlBody,
      attachments: email.attachments.map(att => ({
        filename: att.filename,
        contentType: att.contentType,
        size: att.size,
        contentId: att.contentId,
        disposition: att.disposition,
      })),
      headers: email.headers,
      status: email.status,
      priority: email.priority,
      attempts: email.attempts,
      maxAttempts: email.maxAttempts,
      lastAttemptAt: email.lastAttemptAt?.toISOString(),
      nextAttemptAt: email.nextAttemptAt?.toISOString(),
      deliveredAt: email.deliveredAt?.toISOString(),
      errorMessage: email.errorMessage,
      sourceDevice: email.sourceDevice,
      sourceIp: email.sourceIp,
      size: email.size,
      createdAt: email.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt: email.updatedAt?.toISOString() ?? new Date().toISOString(),
    };
  }
}