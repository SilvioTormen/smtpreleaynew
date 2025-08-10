import { SystemHealthDto, SystemMetricsDto, ServiceHealthDto, HealthIssueDto } from '../../dto';

export interface SystemMetricsService {
  getCpuMetrics(): Promise<{ usage: number; loadAverage: number[] }>;
  getMemoryMetrics(): Promise<{ total: number; used: number; available: number; usage: number }>;
  getDiskMetrics(): Promise<{ total: number; used: number; available: number; usage: number }>;
  getNetworkMetrics(): Promise<{ bytesIn: number; bytesOut: number; packetsIn: number; packetsOut: number }>;
}

export interface HealthCheckService {
  checkSmtpServer(): Promise<ServiceHealthDto>;
  checkExchangeConnection(): Promise<ServiceHealthDto>;
  checkDatabase(): Promise<ServiceHealthDto>;
  checkQueue(): Promise<ServiceHealthDto>;
}

export class GetSystemHealthUseCase {
  constructor(
    private readonly metricsService: SystemMetricsService,
    private readonly healthCheckService: HealthCheckService
  ) {}

  async execute(): Promise<SystemHealthDto> {
    const timestamp = new Date().toISOString();
    const startTime = process.hrtime.bigint();

    // Get system metrics
    const [cpu, memory, disk, network] = await Promise.all([
      this.metricsService.getCpuMetrics(),
      this.metricsService.getMemoryMetrics(),
      this.metricsService.getDiskMetrics(),
      this.metricsService.getNetworkMetrics(),
    ]);

    const metrics: SystemMetricsDto = {
      cpu,
      memory,
      disk,
      network,
    };

    // Run health checks
    const [smtpHealth, exchangeHealth, databaseHealth, queueHealth] = await Promise.all([
      this.healthCheckService.checkSmtpServer(),
      this.healthCheckService.checkExchangeConnection(),
      this.healthCheckService.checkDatabase(),
      this.healthCheckService.checkQueue(),
    ]);

    const services = [smtpHealth, exchangeHealth, databaseHealth, queueHealth];

    // Determine overall status and collect issues
    const issues: HealthIssueDto[] = [];
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    // Check service health
    const unhealthyServices = services.filter(s => s.status === 'unhealthy');
    const unknownServices = services.filter(s => s.status === 'unknown');

    if (unhealthyServices.length > 0) {
      overallStatus = 'unhealthy';
      for (const service of unhealthyServices) {
        issues.push({
          severity: 'critical',
          message: `${service.name} is unhealthy: ${service.message || 'Unknown error'}`,
          service: service.name,
          timestamp,
        });
      }
    } else if (unknownServices.length > 0) {
      overallStatus = 'degraded';
      for (const service of unknownServices) {
        issues.push({
          severity: 'warning',
          message: `${service.name} status unknown: ${service.message || 'Health check failed'}`,
          service: service.name,
          timestamp,
        });
      }
    }

    // Check resource usage
    if (metrics.cpu.usage > 90) {
      overallStatus = overallStatus === 'healthy' ? 'degraded' : overallStatus;
      issues.push({
        severity: 'warning',
        message: `High CPU usage: ${metrics.cpu.usage.toFixed(1)}%`,
        timestamp,
      });
    }

    if (metrics.memory.usage > 90) {
      overallStatus = overallStatus === 'healthy' ? 'degraded' : overallStatus;
      issues.push({
        severity: 'warning',
        message: `High memory usage: ${metrics.memory.usage.toFixed(1)}%`,
        timestamp,
      });
    }

    if (metrics.disk.usage > 90) {
      if (metrics.disk.usage > 95) {
        overallStatus = 'unhealthy';
        issues.push({
          severity: 'critical',
          message: `Critical disk usage: ${metrics.disk.usage.toFixed(1)}%`,
          timestamp,
        });
      } else {
        overallStatus = overallStatus === 'healthy' ? 'degraded' : overallStatus;
        issues.push({
          severity: 'warning',
          message: `High disk usage: ${metrics.disk.usage.toFixed(1)}%`,
          timestamp,
        });
      }
    }

    // Check response times
    const slowServices = services.filter(s => s.responseTime && s.responseTime > 5000);
    if (slowServices.length > 0) {
      overallStatus = overallStatus === 'healthy' ? 'degraded' : overallStatus;
      for (const service of slowServices) {
        issues.push({
          severity: 'warning',
          message: `Slow response from ${service.name}: ${service.responseTime}ms`,
          service: service.name,
          timestamp,
        });
      }
    }

    const uptime = Math.floor(process.uptime());
    const version = process.env.APP_VERSION || '2.0.0';

    return {
      status: overallStatus,
      timestamp,
      uptime,
      version,
      services,
      metrics,
      issues,
    };
  }
}