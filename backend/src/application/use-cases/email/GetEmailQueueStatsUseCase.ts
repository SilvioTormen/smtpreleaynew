import { EmailRepositoryExtended } from '../../../domain';
import { EmailQueueStatsDto } from '../../dto';

export class GetEmailQueueStatsUseCase {
  constructor(private readonly emailRepository: EmailRepositoryExtended) {}

  async execute(): Promise<EmailQueueStatsDto> {
    const stats = await this.emailRepository.getQueueStats();
    
    return {
      total: stats.total,
      queued: stats.queued,
      processing: stats.processing,
      delivered: stats.delivered,
      failed: stats.failed,
      rejected: stats.rejected,
      deferred: stats.deferred,
    };
  }
}