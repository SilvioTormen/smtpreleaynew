import React from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  CircularProgress,
  Alert,
  Chip,
  LinearProgress,
} from '@mui/material';
import {
  Email as EmailIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Schedule as PendingIcon,
  Speed as SpeedIcon,
  Memory as MemoryIcon,
  Storage as StorageIcon,
  Computer as CpuIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
  subtitle?: string;
  trend?: number;
}

const StatCard: React.FC<StatCardProps> = ({ 
  title, 
  value, 
  icon, 
  color, 
  subtitle,
  trend 
}) => (
  <Card>
    <CardContent>
      <Box display="flex" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography color="text.secondary" gutterBottom variant="body2">
            {title}
          </Typography>
          <Typography variant="h4" component="div">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </Typography>
          {subtitle && (
            <Typography variant="body2" color="text.secondary">
              {subtitle}
            </Typography>
          )}
          {trend !== undefined && (
            <Typography 
              variant="caption" 
              color={trend >= 0 ? 'success.main' : 'error.main'}
            >
              {trend >= 0 ? '+' : ''}{trend}% from yesterday
            </Typography>
          )}
        </Box>
        <Box
          sx={{
            bgcolor: `${color}.light`,
            borderRadius: 2,
            p: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {React.cloneElement(icon as React.ReactElement, {
            sx: { fontSize: 32, color: `${color}.main` },
          })}
        </Box>
      </Box>
    </CardContent>
  </Card>
);

const DashboardPage: React.FC = () => {
  const { data: dashboardData, isLoading, error } = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: apiClient.getDashboardStats,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const { data: systemHealth } = useQuery({
    queryKey: ['system', 'health'],
    queryFn: apiClient.getSystemHealth,
    refetchInterval: 60000, // Refetch every minute
  });

  const { data: timeSeriesData } = useQuery({
    queryKey: ['dashboard', 'timeseries'],
    queryFn: () => apiClient.getTimeSeriesData({ period: '24h', metric: 'mails_sent' }),
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 3 }}>
        Failed to load dashboard data. Please try refreshing the page.
      </Alert>
    );
  }

  const stats = dashboardData?.data;
  const health = systemHealth?.data;

  // Prepare chart data
  const chartData = {
    labels: timeSeriesData?.data?.points?.map(point => 
      new Date(point.timestamp).toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
      })
    ) || [],
    datasets: [
      {
        label: 'Emails Sent',
        data: timeSeriesData?.data?.points?.map(point => point.value) || [],
        fill: true,
        backgroundColor: 'rgba(25, 118, 210, 0.1)',
        borderColor: 'rgba(25, 118, 210, 1)',
        borderWidth: 2,
        tension: 0.4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: true,
        text: 'Email Volume (Last 24 Hours)',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'operational':
      case 'healthy':
        return 'success';
      case 'degraded':
      case 'warning':
        return 'warning';
      case 'down':
      case 'critical':
        return 'error';
      default:
        return 'info';
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Dashboard
      </Typography>
      
      {/* System Status */}
      <Box mb={3}>
        <Chip
          label={`System Status: ${stats?.overview?.status?.toUpperCase() || 'UNKNOWN'}`}
          color={getStatusColor(stats?.overview?.status || '') as any}
          variant="filled"
          size="medium"
        />
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Emails Today"
            value={stats?.mail?.sent_today || 0}
            icon={<EmailIcon />}
            color="primary"
            subtitle="Total sent"
            trend={12}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Success Rate"
            value={`${(stats?.mail?.success_rate || 0).toFixed(1)}%`}
            icon={<SuccessIcon />}
            color="success"
            subtitle="Last 24 hours"
            trend={2.5}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Queue Pending"
            value={stats?.queue?.pending || 0}
            icon={<PendingIcon />}
            color="warning"
            subtitle="Items waiting"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Processing Time"
            value={`${(stats?.mail?.average_processing_time || 0).toFixed(1)}s`}
            icon={<SpeedIcon />}
            color="info"
            subtitle="Average"
            trend={-5.2}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Email Volume Chart */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Box height={300}>
                <Line data={chartData} options={chartOptions} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* System Health */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                System Health
              </Typography>
              
              <Box mb={2}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="body2">CPU Usage</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {(stats?.performance?.cpu_usage || 0).toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={stats?.performance?.cpu_usage || 0}
                  color={stats?.performance?.cpu_usage > 80 ? 'error' : 'primary'}
                />
              </Box>

              <Box mb={2}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="body2">Memory Usage</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {(stats?.performance?.memory_usage || 0).toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={stats?.performance?.memory_usage || 0}
                  color={stats?.performance?.memory_usage > 80 ? 'error' : 'primary'}
                />
              </Box>

              <Box mb={2}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="body2">Disk Usage</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {(stats?.performance?.disk_usage || 0).toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={stats?.performance?.disk_usage || 0}
                  color={stats?.performance?.disk_usage > 90 ? 'error' : 'primary'}
                />
              </Box>

              <Typography variant="subtitle2" gutterBottom sx={{ mt: 2 }}>
                Services Status
              </Typography>
              
              {health?.services && Object.entries(health.services).map(([service, status]) => (
                <Box key={service} display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                    {service.replace(/_/g, ' ')}
                  </Typography>
                  <Chip
                    label={status}
                    size="small"
                    color={getStatusColor(status as string) as any}
                    variant="outlined"
                  />
                </Box>
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Activity */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Queue Status
              </Typography>
              
              <Box display="flex" justifyContent="space-between" mb={2}>
                <Box textAlign="center">
                  <Typography variant="h4" color="warning.main">
                    {stats?.queue?.pending || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Pending
                  </Typography>
                </Box>
                <Box textAlign="center">
                  <Typography variant="h4" color="info.main">
                    {stats?.queue?.processing || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Processing
                  </Typography>
                </Box>
                <Box textAlign="center">
                  <Typography variant="h4" color="error.main">
                    {stats?.queue?.failed || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Failed
                  </Typography>
                </Box>
              </Box>

              <Typography variant="body2" color="text.secondary">
                Retry queue: {stats?.queue?.retry_queue || 0} items
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Connection Stats */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Connections
              </Typography>
              
              <Box display="flex" justifyContent="space-between" mb={2}>
                <Box textAlign="center">
                  <Typography variant="h4" color="primary.main">
                    {stats?.connections?.active || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Active
                  </Typography>
                </Box>
                <Box textAlign="center">
                  <Typography variant="h4" color="secondary.main">
                    {stats?.connections?.peak_today || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Peak Today
                  </Typography>
                </Box>
                <Box textAlign="center">
                  <Typography variant="h4" color="info.main">
                    {stats?.connections?.total_today || 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Total Today
                  </Typography>
                </Box>
              </Box>

              <Typography variant="body2" color="text.secondary">
                Error rate: {(stats?.errors?.error_rate || 0).toFixed(2)}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default DashboardPage;