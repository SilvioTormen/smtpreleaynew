import { EventEmitter } from 'events';
import * as cron from 'node-cron';
import { EmailMessage, EmailStatus, EmailRepositoryExtended } from '../../domain';
import { ExchangeService } from './ExchangeService';

export interface QueueConfig {
  processInterval: number;
  maxConcurrent: number;
  maxRetries: number;
  retryDelay: number;
}

export interface QueueStats {
  running: boolean;
  processing: number;
  processed: number;
  failed: number;
  retried: number;
  lastProcessed?: Date;
  averageProcessingTime: number;
}

export class EmailQueueService extends EventEmitter {
  private isRunning = false;
  private processingCount = 0;
  private processedCount = 0;
  private failedCount = 0;
  private retriedCount = 0;
  private lastProcessed?: Date;
  private processingTimes: number[] = [];
  private cronJob: cron.ScheduledTask | null = null;

  constructor(
    private readonly config: QueueConfig,
    private readonly emailRepository: EmailRepositoryExtended,
    private readonly exchangeService: ExchangeService
  ) {
    super();
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    
    // Start cron job for periodic processing
    const intervalSeconds = Math.floor(this.config.processInterval / 1000);
    this.cronJob = cron.schedule(`*/${intervalSeconds} * * * * *`, async () => {
      await this.processQueue();
    });

    // Process any pending emails immediately
    setImmediate(() => {
      this.processQueue().catch(error => {
        console.error('Error in initial queue processing:', error);
        this.emit('error', error);
      });
    });

    this.emit('started');
    console.log('Email queue service started');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    if (this.cronJob) {
      this.cronJob.destroy();
      this.cronJob = null;
    }

    // Wait for current processing to complete
    while (this.processingCount > 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    this.emit('stopped');
    console.log('Email queue service stopped');
  }

  async addToQueue(email: EmailMessage): Promise<void> {
    await this.emailRepository.save(email);
    this.emit('emailQueued', { emailId: email.id, messageId: email.messageId });
    
    // Trigger immediate processing if queue is idle
    if (this.isRunning && this.processingCount === 0) {
      setImmediate(() => {
        this.processQueue().catch(error => {
          console.error('Error in queue processing after add:', error);
          this.emit('error', error);
        });
      });
    }
  }

  private async processQueue(): Promise<void> {
    if (!this.isRunning || this.processingCount >= this.config.maxConcurrent) {
      return;
    }

    try {
      // Get emails ready for processing
      const pendingEmails = await this.emailRepository.findReadyForRetry();
      
      if (pendingEmails.length === 0) {
        return;
      }

      // Process up to maxConcurrent emails
      const emailsToProcess = pendingEmails.slice(0, this.config.maxConcurrent - this.processingCount);
      
      const processingPromises = emailsToProcess.map(email => this.processEmail(email));
      await Promise.all(processingPromises);

    } catch (error) {
      console.error('Error processing queue:', error);
      this.emit('error', error);
    }
  }

  private async processEmail(email: EmailMessage): Promise<void> {
    this.processingCount++;
    const startTime = Date.now();

    try {
      // Update status to processing
      email.updateStatus(EmailStatus.PROCESSING);
      await this.emailRepository.save(email);

      this.emit('emailProcessingStarted', { 
        emailId: email.id, 
        messageId: email.messageId,
        attempt: email.attempts + 1,
      });

      // Attempt delivery
      await this.exchangeService.deliverEmail(email);

      // Mark as delivered
      email.updateStatus(EmailStatus.DELIVERED);
      await this.emailRepository.save(email);

      this.processedCount++;
      this.lastProcessed = new Date();

      this.emit('emailDelivered', {
        emailId: email.id,
        messageId: email.messageId,
        deliveryTime: Date.now() - startTime,
      });

    } catch (error) {
      // Handle delivery failure
      await this.handleDeliveryFailure(email, error);
    } finally {
      this.processingCount--;
      
      // Track processing time
      const processingTime = Date.now() - startTime;
      this.processingTimes.push(processingTime);
      
      // Keep only last 100 processing times for average calculation
      if (this.processingTimes.length > 100) {
        this.processingTimes.shift();
      }
    }
  }

  private async handleDeliveryFailure(email: EmailMessage, error: unknown): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : 'Unknown delivery error';
    
    email.incrementAttempt();
    
    if (email.canRetry()) {
      // Schedule for retry
      email.updateStatus(EmailStatus.DEFERRED, errorMessage);
      this.retriedCount++;
      
      this.emit('emailRetryScheduled', {
        emailId: email.id,
        messageId: email.messageId,
        attempt: email.attempts,
        nextRetryAt: email.nextAttemptAt,
        error: errorMessage,
      });
      
    } else {
      // Maximum attempts reached
      email.updateStatus(EmailStatus.FAILED, errorMessage);
      this.failedCount++;
      
      this.emit('emailFailed', {
        emailId: email.id,
        messageId: email.messageId,
        attempts: email.attempts,
        error: errorMessage,
      });
    }

    await this.emailRepository.save(email);
  }

  async retryFailedEmails(maxAgeHours = 24): Promise<number> {
    const cutoffTime = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
    const failedEmails = await this.emailRepository.findByStatus(EmailStatus.FAILED);
    
    let retriedCount = 0;
    
    for (const email of failedEmails) {
      if (email.createdAt && email.createdAt >= cutoffTime) {
        // Reset attempt count and status
        const emailData = email.toJSON();
        emailData.attempts = 0;
        emailData.lastAttemptAt = undefined;
        emailData.nextAttemptAt = new Date();
        emailData.status = EmailStatus.QUEUED;
        emailData.errorMessage = undefined;
        
        const resetEmail = EmailMessage.fromPersistence(emailData);
        await this.emailRepository.save(resetEmail);
        retriedCount++;
      }
    }

    this.emit('failedEmailsRetried', { count: retriedCount });
    return retriedCount;
  }

  async pauseQueue(): Promise<void> {
    if (this.cronJob) {
      this.cronJob.stop();
    }
    this.emit('paused');
  }

  async resumeQueue(): Promise<void> {
    if (this.cronJob) {
      this.cronJob.start();
    }
    this.emit('resumed');
  }

  async purgeQueue(olderThanDays = 30): Promise<number> {
    const cutoffDate = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
    const deletedCount = await this.emailRepository.deleteOlderThan(cutoffDate);
    
    this.emit('queuePurged', { deletedCount, olderThanDays });
    return deletedCount;
  }

  getStats(): QueueStats {
    const averageProcessingTime = this.processingTimes.length > 0
      ? this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length
      : 0;

    return {
      running: this.isRunning,
      processing: this.processingCount,
      processed: this.processedCount,
      failed: this.failedCount,
      retried: this.retriedCount,
      lastProcessed: this.lastProcessed,
      averageProcessingTime: Math.round(averageProcessingTime),
    };
  }

  async getQueueStatus(): Promise<{
    stats: QueueStats;
    queueCounts: {
      total: number;
      queued: number;
      processing: number;
      delivered: number;
      failed: number;
      rejected: number;
      deferred: number;
    };
  }> {
    const stats = this.getStats();
    const queueCounts = await this.emailRepository.getQueueStats();
    
    return {
      stats,
      queueCounts,
    };
  }

  isHealthy(): boolean {
    // Consider unhealthy if processing has been stuck for too long
    if (this.processingCount > 0 && this.lastProcessed) {
      const timeSinceLastProcessed = Date.now() - this.lastProcessed.getTime();
      const maxStuckTime = this.config.processInterval * 5; // 5 intervals
      
      if (timeSinceLastProcessed > maxStuckTime) {
        return false;
      }
    }

    return this.isRunning;
  }
}