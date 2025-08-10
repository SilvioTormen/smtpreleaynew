import * as fs from 'fs-extra';
import * as path from 'path';
import { EmailMessage, EmailMessageProps, EmailStatus, EmailPriority, EmailRepository, EmailRepositoryExtended, EmailQueryOptions } from '../../domain';

export class FileEmailRepository implements EmailRepositoryExtended {
  private readonly filePath: string;
  private readonly archivePath: string;
  private emails: Map<string, EmailMessageProps> = new Map();
  private messageIdIndex: Map<string, string> = new Map();
  private statusIndex: Map<EmailStatus, Set<string>> = new Map();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'emails.json');
    this.archivePath = path.join(dataDir, 'emails_archive.json');
    this.initializeIndices();
    this.loadData();
  }

  async findById(id: string): Promise<EmailMessage | null> {
    const emailData = this.emails.get(id);
    return emailData ? EmailMessage.fromPersistence(emailData) : null;
  }

  async findByMessageId(messageId: string): Promise<EmailMessage | null> {
    const emailId = this.messageIdIndex.get(messageId);
    return emailId ? this.findById(emailId) : null;
  }

  async findAll(): Promise<EmailMessage[]> {
    const emails: EmailMessage[] = [];
    for (const emailData of this.emails.values()) {
      emails.push(EmailMessage.fromPersistence(emailData));
    }
    return emails;
  }

  async findByStatus(status: EmailStatus): Promise<EmailMessage[]> {
    const emailIds = this.statusIndex.get(status) || new Set();
    const emails: EmailMessage[] = [];
    
    for (const id of emailIds) {
      const email = await this.findById(id);
      if (email) {
        emails.push(email);
      }
    }
    
    return emails;
  }

  async findPending(): Promise<EmailMessage[]> {
    const emails: EmailMessage[] = [];
    const pendingStatuses = [EmailStatus.QUEUED, EmailStatus.DEFERRED];
    
    for (const status of pendingStatuses) {
      const statusEmails = await this.findByStatus(status);
      emails.push(...statusEmails);
    }
    
    return emails;
  }

  async findReadyForRetry(): Promise<EmailMessage[]> {
    const emails = await this.findPending();
    return emails.filter(email => email.isReadyForRetry());
  }

  async findWithOptions(options: EmailQueryOptions): Promise<{ emails: EmailMessage[]; total: number }> {
    let emails = await this.findAll();
    const total = emails.length;

    // Apply filters
    if (options.status) {
      emails = emails.filter(email => email.status === options.status);
    }

    if (options.priority !== undefined) {
      emails = emails.filter(email => email.priority === options.priority);
    }

    if (options.from) {
      emails = emails.filter(email => 
        email.from.address.toLowerCase().includes(options.from!.toLowerCase())
      );
    }

    if (options.to) {
      emails = emails.filter(email => 
        email.to.some(recipient => 
          recipient.address.toLowerCase().includes(options.to!.toLowerCase())
        )
      );
    }

    if (options.sourceDevice) {
      emails = emails.filter(email => email.sourceDevice === options.sourceDevice);
    }

    if (options.sourceIp) {
      emails = emails.filter(email => email.sourceIp === options.sourceIp);
    }

    if (options.createdAfter) {
      const afterDate = new Date(options.createdAfter);
      emails = emails.filter(email => 
        email.createdAt && email.createdAt >= afterDate
      );
    }

    if (options.createdBefore) {
      const beforeDate = new Date(options.createdBefore);
      emails = emails.filter(email => 
        email.createdAt && email.createdAt <= beforeDate
      );
    }

    if (options.hasAttachments !== undefined) {
      emails = emails.filter(email => 
        (email.attachments.length > 0) === options.hasAttachments
      );
    }

    // Sort
    if (options.sortBy) {
      emails.sort((a, b) => {
        let aValue: any, bValue: any;

        switch (options.sortBy) {
          case 'createdAt':
            aValue = a.createdAt;
            bValue = b.createdAt;
            break;
          case 'updatedAt':
            aValue = a.updatedAt;
            bValue = b.updatedAt;
            break;
          case 'priority':
            aValue = a.priority;
            bValue = b.priority;
            break;
          case 'status':
            aValue = a.status;
            bValue = b.status;
            break;
          case 'attempts':
            aValue = a.attempts;
            bValue = b.attempts;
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
    const limit = options.limit || emails.length;
    emails = emails.slice(offset, offset + limit);

    return { emails, total };
  }

  async getQueueStats(): Promise<{
    total: number;
    queued: number;
    processing: number;
    delivered: number;
    failed: number;
    rejected: number;
    deferred: number;
  }> {
    const stats = {
      total: this.emails.size,
      queued: this.statusIndex.get(EmailStatus.QUEUED)?.size || 0,
      processing: this.statusIndex.get(EmailStatus.PROCESSING)?.size || 0,
      delivered: this.statusIndex.get(EmailStatus.DELIVERED)?.size || 0,
      failed: this.statusIndex.get(EmailStatus.FAILED)?.size || 0,
      rejected: this.statusIndex.get(EmailStatus.REJECTED)?.size || 0,
      deferred: this.statusIndex.get(EmailStatus.DEFERRED)?.size || 0,
    };

    return stats;
  }

  async getDeliveryStats(hours: number): Promise<{
    period: string;
    delivered: number;
    failed: number;
    deliveryRate: number;
  }[]> {
    const now = new Date();
    const startTime = new Date(now.getTime() - hours * 60 * 60 * 1000);
    
    const emails = await this.findByDateRange(startTime, now);
    
    // Group by hour
    const hourlyStats: Record<string, { delivered: number; failed: number }> = {};
    
    for (const email of emails) {
      if (!email.deliveredAt && email.status !== EmailStatus.FAILED) continue;
      
      const timestamp = email.deliveredAt || email.updatedAt;
      if (!timestamp) continue;
      
      const hour = new Date(timestamp.getFullYear(), timestamp.getMonth(), timestamp.getDate(), timestamp.getHours()).toISOString();
      
      if (!hourlyStats[hour]) {
        hourlyStats[hour] = { delivered: 0, failed: 0 };
      }
      
      if (email.status === EmailStatus.DELIVERED) {
        hourlyStats[hour].delivered++;
      } else if (email.status === EmailStatus.FAILED) {
        hourlyStats[hour].failed++;
      }
    }
    
    // Convert to array and calculate delivery rate
    return Object.entries(hourlyStats).map(([period, stats]) => ({
      period,
      delivered: stats.delivered,
      failed: stats.failed,
      deliveryRate: stats.delivered + stats.failed > 0 
        ? (stats.delivered / (stats.delivered + stats.failed)) * 100 
        : 0,
    }));
  }

  async findByDateRange(from: Date, to: Date): Promise<EmailMessage[]> {
    const emails = await this.findAll();
    return emails.filter(email => 
      email.createdAt && 
      email.createdAt >= from && 
      email.createdAt <= to
    );
  }

  async countByDevice(): Promise<Record<string, number>> {
    const emails = await this.findAll();
    const counts: Record<string, number> = {};
    
    for (const email of emails) {
      if (email.sourceDevice) {
        counts[email.sourceDevice] = (counts[email.sourceDevice] || 0) + 1;
      }
    }
    
    return counts;
  }

  async countByStatus(): Promise<Record<EmailStatus, number>> {
    const counts: Record<EmailStatus, number> = {} as Record<EmailStatus, number>;
    
    for (const [status, ids] of this.statusIndex.entries()) {
      counts[status] = ids.size;
    }
    
    return counts;
  }

  async getAverageDeliveryTime(): Promise<number> {
    const deliveredEmails = await this.findByStatus(EmailStatus.DELIVERED);
    
    if (deliveredEmails.length === 0) {
      return 0;
    }
    
    let totalTime = 0;
    let count = 0;
    
    for (const email of deliveredEmails) {
      if (email.createdAt && email.deliveredAt) {
        totalTime += email.deliveredAt.getTime() - email.createdAt.getTime();
        count++;
      }
    }
    
    return count > 0 ? totalTime / count : 0;
  }

  async save(email: EmailMessage): Promise<void> {
    const emailData = email.toJSON();
    const existingData = this.emails.get(email.id);

    // Update message ID index
    this.messageIdIndex.set(email.messageId, email.id);

    // Update status index
    if (existingData) {
      const oldStatus = existingData.status as EmailStatus;
      this.statusIndex.get(oldStatus)?.delete(email.id);
    }

    if (!this.statusIndex.has(email.status)) {
      this.statusIndex.set(email.status, new Set());
    }
    this.statusIndex.get(email.status)!.add(email.id);

    this.emails.set(email.id, emailData);
    await this.saveData();
  }

  async delete(id: string): Promise<void> {
    const emailData = this.emails.get(id);
    if (emailData) {
      // Remove from indices
      this.messageIdIndex.delete(emailData.messageId);
      const status = emailData.status as EmailStatus;
      this.statusIndex.get(status)?.delete(id);

      this.emails.delete(id);
      await this.saveData();
    }
  }

  async deleteOlderThan(date: Date): Promise<number> {
    let deletedCount = 0;
    const toDelete: string[] = [];

    for (const [id, emailData] of this.emails.entries()) {
      if (emailData.createdAt && new Date(emailData.createdAt) < date) {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      await this.delete(id);
      deletedCount++;
    }

    return deletedCount;
  }

  private initializeIndices(): void {
    for (const status of Object.values(EmailStatus)) {
      this.statusIndex.set(status, new Set());
    }
  }

  private async loadData(): Promise<void> {
    try {
      if (await fs.pathExists(this.filePath)) {
        const data = await fs.readJSON(this.filePath);
        this.emails.clear();
        this.messageIdIndex.clear();
        this.initializeIndices();

        for (const emailData of data) {
          this.emails.set(emailData.id, emailData);
          this.messageIdIndex.set(emailData.messageId, emailData.id);
          
          const status = emailData.status as EmailStatus;
          if (!this.statusIndex.has(status)) {
            this.statusIndex.set(status, new Set());
          }
          this.statusIndex.get(status)!.add(emailData.id);
        }
      }
    } catch (error) {
      console.error('Error loading email data:', error);
      this.emails.clear();
      this.messageIdIndex.clear();
      this.initializeIndices();
    }
  }

  private async saveData(): Promise<void> {
    try {
      await fs.ensureDir(path.dirname(this.filePath));
      const data = Array.from(this.emails.values());
      await fs.writeJSON(this.filePath, data, { spaces: 2 });
    } catch (error) {
      console.error('Error saving email data:', error);
      throw new Error('Failed to save email data');
    }
  }
}