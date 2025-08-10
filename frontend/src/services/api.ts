import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { enqueueSnackbar } from 'notistack';
import {
  ApiResponse,
  ErrorResponse,
  LoginRequest,
  LoginResponse,
  UserProfile,
  MFAStatus,
  TOTPSetup,
  FIDO2Device,
  Device,
  DeviceCreate,
  DeviceStats,
  QueueData,
  QueueStats,
  DashboardStats,
  TimeSeriesData,
  SystemHealth,
  SystemAlert,
  User,
  UserCreate,
  UserUpdate,
  EmailFlowData,
  GeoDistributionData,
  TimeSeriesAnalytics,
  DeviceHealthData,
  IPWhitelist,
  IPWhitelistUpdate,
  ExchangeStatus,
  ExchangeConfig,
} from '@/types';

class ApiClient {
  private instance: AxiosInstance;

  constructor() {
    this.instance = axios.create({
      baseURL: '/api',
      withCredentials: true,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor
    this.instance.interceptors.request.use(
      (config) => {
        // Add CSRF token if available
        const csrfToken = document
          .querySelector('meta[name="csrf-token"]')
          ?.getAttribute('content');
        if (csrfToken) {
          config.headers['X-CSRF-Token'] = csrfToken;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.instance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const { response } = error;
        
        if (response?.status === 401) {
          // Try to refresh token
          try {
            await this.post('/auth/refresh');
            // Retry original request
            return this.instance.request(error.config);
          } catch (refreshError) {
            // Redirect to login
            window.location.href = '/login';
            return Promise.reject(refreshError);
          }
        }

        // Handle other errors
        const errorMessage = response?.data?.error || 'An unexpected error occurred';
        
        if (response?.status !== 422) { // Don't show validation errors as snackbars
          enqueueSnackbar(errorMessage, { variant: 'error' });
        }

        return Promise.reject(error);
      }
    );
  }

  private async request<T = unknown>(
    config: AxiosRequestConfig
  ): Promise<T> {
    try {
      const response: AxiosResponse<T> = await this.instance.request(config);
      return response.data;
    } catch (error) {
      throw error;
    }
  }

  private async get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.request<T>({ ...config, method: 'GET', url });
  }

  private async post<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.request<T>({ ...config, method: 'POST', url, data });
  }

  private async put<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.request<T>({ ...config, method: 'PUT', url, data });
  }

  private async delete<T = unknown>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.request<T>({ ...config, method: 'DELETE', url });
  }

  // Authentication APIs
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    return this.post<LoginResponse>('/auth/login', credentials);
  }

  async logout(): Promise<ApiResponse> {
    return this.post<ApiResponse>('/auth/logout');
  }

  async getCurrentUser(): Promise<UserProfile> {
    return this.get<UserProfile>('/auth/me');
  }

  async checkSession(): Promise<ApiResponse<{ user: UserProfile }>> {
    return this.get<ApiResponse<{ user: UserProfile }>>('/auth/session');
  }

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<ApiResponse> {
    return this.post<ApiResponse>('/auth/change-password', data);
  }

  async getCsrfToken(): Promise<{ csrfToken: string }> {
    return this.get<{ csrfToken: string }>('/auth/csrf-token');
  }

  // MFA APIs
  async getMFAStatus(): Promise<ApiResponse<MFAStatus>> {
    return this.get<ApiResponse<MFAStatus>>('/mfa/status');
  }

  async setupTOTP(): Promise<ApiResponse<TOTPSetup>> {
    return this.post<ApiResponse<TOTPSetup>>('/mfa/totp/setup');
  }

  async verifyTOTP(token: string): Promise<ApiResponse> {
    return this.post<ApiResponse>('/mfa/totp/verify', { token });
  }

  async disableTOTP(): Promise<ApiResponse> {
    return this.post<ApiResponse>('/mfa/totp/disable');
  }

  async getFIDO2Devices(): Promise<ApiResponse<FIDO2Device[]>> {
    return this.get<ApiResponse<FIDO2Device[]>>('/mfa/fido2/devices');
  }

  async generateBackupCodes(): Promise<ApiResponse<{ codes: string[]; warning: string }>> {
    return this.post<ApiResponse<{ codes: string[]; warning: string }>>('/mfa/backup/generate');
  }

  // Dashboard APIs
  async getDashboardStats(): Promise<ApiResponse<DashboardStats>> {
    return this.get<ApiResponse<DashboardStats>>('/dashboard/stats');
  }

  async getTimeSeriesData(params: {
    period?: '1h' | '24h' | '7d' | '30d';
    metric?: 'mails_sent' | 'success_rate' | 'response_time' | 'queue_depth';
  } = {}): Promise<ApiResponse<TimeSeriesData>> {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return this.get<ApiResponse<TimeSeriesData>>(`/dashboard/stats/timeseries?${query}`);
  }

  async getSystemHealth(): Promise<ApiResponse<SystemHealth>> {
    return this.get<ApiResponse<SystemHealth>>('/dashboard/health');
  }

  async getSystemAlerts(unread = false): Promise<ApiResponse<{ alerts: SystemAlert[]; unread_count: number }>> {
    return this.get<ApiResponse<{ alerts: SystemAlert[]; unread_count: number }>>(
      `/dashboard/alerts?unread=${unread}`
    );
  }

  async markAlertAsRead(alertId: string): Promise<ApiResponse> {
    return this.put<ApiResponse>(`/dashboard/alerts/${alertId}/read`);
  }

  // Device APIs
  async getDevices(): Promise<Device[]> {
    return this.get<Device[]>('/devices');
  }

  async getDevice(id: string): Promise<Device> {
    return this.get<Device>(`/devices/${id}`);
  }

  async createDevice(device: DeviceCreate): Promise<Device> {
    return this.post<Device>('/devices', device);
  }

  async updateDevice(id: string, device: Partial<DeviceCreate>): Promise<Device> {
    return this.put<Device>(`/devices/${id}`, device);
  }

  async deleteDevice(id: string): Promise<void> {
    return this.delete<void>(`/devices/${id}`);
  }

  async getDeviceStats(id: string): Promise<DeviceStats> {
    return this.get<DeviceStats>(`/devices/${id}/stats`);
  }

  // Queue APIs
  async getQueue(params: {
    status?: 'pending' | 'processing' | 'completed' | 'failed';
    limit?: number;
    offset?: number;
  } = {}): Promise<QueueData> {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return this.get<QueueData>(`/queue?${query}`);
  }

  async retryQueueItem(id: string): Promise<ApiResponse<{ item: QueueItem }>> {
    return this.post<ApiResponse<{ item: QueueItem }>>(`/queue/${id}/retry`);
  }

  async deleteQueueItem(id: string): Promise<void> {
    return this.delete<void>(`/queue/${id}`);
  }

  async bulkQueueOperation(data: {
    action: 'retry' | 'delete';
    ids: string[];
  }): Promise<ApiResponse<{ processed: number }>> {
    return this.post<ApiResponse<{ processed: number }>>('/queue/bulk', data);
  }

  async controlQueue(action: 'running' | 'paused'): Promise<ApiResponse<{ status: string }>> {
    return this.post<ApiResponse<{ status: string }>>('/queue/control', { action });
  }

  async clearQueue(): Promise<ApiResponse> {
    return this.delete<ApiResponse>('/queue/clear');
  }

  async getQueueStats(): Promise<QueueStats> {
    return this.get<QueueStats>('/queue/stats');
  }

  // User Management APIs
  async getUsers(): Promise<ApiResponse<{ users: User[]; total: number }>> {
    return this.get<ApiResponse<{ users: User[]; total: number }>>('/users');
  }

  async getUser(id: string): Promise<ApiResponse<{ user: User }>> {
    return this.get<ApiResponse<{ user: User }>>(`/users/${id}`);
  }

  async createUser(user: UserCreate): Promise<ApiResponse<{ user: User; message: string }>> {
    return this.post<ApiResponse<{ user: User; message: string }>>('/users', user);
  }

  async updateUser(id: string, user: UserUpdate): Promise<ApiResponse<{ user: User; message: string }>> {
    return this.put<ApiResponse<{ user: User; message: string }>>(`/users/${id}`, user);
  }

  async deleteUser(id: string): Promise<ApiResponse> {
    return this.delete<ApiResponse>(`/users/${id}`);
  }

  async resetUser2FA(id: string): Promise<ApiResponse> {
    return this.post<ApiResponse>(`/users/${id}/reset-2fa`);
  }

  // Analytics APIs
  async getEmailFlowData(): Promise<ApiResponse<EmailFlowData>> {
    return this.get<ApiResponse<EmailFlowData>>('/analytics/email-flow');
  }

  async getGeoDistribution(): Promise<ApiResponse<GeoDistributionData[]>> {
    return this.get<ApiResponse<GeoDistributionData[]>>('/analytics/geo-distribution');
  }

  async getAnalyticsTimeSeries(params: {
    range?: '1h' | '24h' | '7d' | '30d';
    metric?: 'emailVolume' | 'deliveryRate' | 'errorRate' | 'avgProcessingTime' | 'queueDepth';
  } = {}): Promise<ApiResponse<TimeSeriesAnalytics>> {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return this.get<ApiResponse<TimeSeriesAnalytics>>(`/analytics/time-series?${query}`);
  }

  async getDeviceHealthData(): Promise<ApiResponse<DeviceHealthData>> {
    return this.get<ApiResponse<DeviceHealthData>>('/analytics/device-health');
  }

  // Security APIs
  async getIPWhitelist(): Promise<IPWhitelist> {
    return this.get<IPWhitelist>('/ip-whitelist');
  }

  async updateIPWhitelist(whitelist: IPWhitelistUpdate): Promise<ApiResponse> {
    return this.put<ApiResponse>('/ip-whitelist', whitelist);
  }

  // Exchange APIs
  async getExchangeStatus(): Promise<ExchangeStatus> {
    return this.get<ExchangeStatus>('/exchange-config/status');
  }

  async getExchangeConfig(): Promise<ExchangeConfig> {
    return this.get<ExchangeConfig>('/exchange-config/config');
  }

  // System APIs
  async getSystemInfo(): Promise<ApiResponse> {
    return this.get<ApiResponse>('/system/info');
  }
}

export const apiClient = new ApiClient();
export default apiClient;