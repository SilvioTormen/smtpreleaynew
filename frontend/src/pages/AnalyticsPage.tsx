import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { apiClient } from '@/services';

const AnalyticsPage: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h');

  const { data: timeSeriesData, isLoading: timeSeriesLoading } = useQuery({
    queryKey: ['analytics', 'timeseries', timeRange],
    queryFn: () => apiClient.getAnalyticsTimeSeries({ range: timeRange }),
  });

  const { data: emailFlowData, isLoading: flowLoading } = useQuery({
    queryKey: ['analytics', 'emailflow'],
    queryFn: apiClient.getEmailFlowData,
  });

  const { data: deviceHealthData, isLoading: deviceLoading } = useQuery({
    queryKey: ['analytics', 'devicehealth'],
    queryFn: apiClient.getDeviceHealthData,
  });

  const { data: geoData, isLoading: geoLoading } = useQuery({
    queryKey: ['analytics', 'geodistribution'],
    queryFn: apiClient.getGeoDistribution,
  });

  // Prepare chart data
  const emailVolumeData = {
    labels: timeSeriesData?.data?.emailVolume?.map(point => 
      new Date(point.timestamp).toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
      })
    ) || [],
    datasets: [
      {
        label: 'Email Volume',
        data: timeSeriesData?.data?.emailVolume?.map(point => point.value) || [],
        fill: true,
        backgroundColor: 'rgba(25, 118, 210, 0.1)',
        borderColor: 'rgba(25, 118, 210, 1)',
        borderWidth: 2,
        tension: 0.4,
      },
    ],
  };

  const deliveryRateData = {
    labels: timeSeriesData?.data?.deliveryRate?.map(point => 
      new Date(point.timestamp).toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
      })
    ) || [],
    datasets: [
      {
        label: 'Delivery Rate (%)',
        data: timeSeriesData?.data?.deliveryRate?.map(point => point.value) || [],
        fill: false,
        borderColor: 'rgba(76, 175, 80, 1)',
        backgroundColor: 'rgba(76, 175, 80, 0.1)',
        borderWidth: 2,
        tension: 0.4,
      },
    ],
  };

  const deviceStatusData = {
    labels: ['Online', 'Offline', 'Warning', 'Error'],
    datasets: [
      {
        data: [
          deviceHealthData?.data?.summary?.online || 0,
          deviceHealthData?.data?.summary?.offline || 0,
          deviceHealthData?.data?.summary?.warning || 0,
          deviceHealthData?.data?.summary?.error || 0,
        ],
        backgroundColor: [
          'rgba(76, 175, 80, 0.8)',
          'rgba(158, 158, 158, 0.8)',
          'rgba(255, 152, 0, 0.8)',
          'rgba(244, 67, 54, 0.8)',
        ],
        borderWidth: 1,
      },
    ],
  };

  const geoDistributionData = {
    labels: geoData?.data?.slice(0, 10).map(item => item.country) || [],
    datasets: [
      {
        label: 'Email Count',
        data: geoData?.data?.slice(0, 10).map(item => item.count) || [],
        backgroundColor: 'rgba(33, 150, 243, 0.8)',
        borderColor: 'rgba(33, 150, 243, 1)',
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right' as const,
      },
    },
  };

  if (timeSeriesLoading && flowLoading && deviceLoading && geoLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Analytics</Typography>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Time Range</InputLabel>
          <Select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            label="Time Range"
          >
            <MenuItem value="1h">Last Hour</MenuItem>
            <MenuItem value="24h">Last 24 Hours</MenuItem>
            <MenuItem value="7d">Last 7 Days</MenuItem>
            <MenuItem value="30d">Last 30 Days</MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Grid container spacing={3}>
        {/* Email Volume Chart */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Email Volume Over Time
              </Typography>
              <Box height={300}>
                {timeSeriesLoading ? (
                  <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                    <CircularProgress />
                  </Box>
                ) : (
                  <Line data={emailVolumeData} options={chartOptions} />
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Device Status Distribution */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Device Status
              </Typography>
              <Box height={300}>
                {deviceLoading ? (
                  <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                    <CircularProgress />
                  </Box>
                ) : (
                  <Doughnut data={deviceStatusData} options={doughnutOptions} />
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Delivery Rate Chart */}
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Delivery Rate
              </Typography>
              <Box height={250}>
                {timeSeriesLoading ? (
                  <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                    <CircularProgress />
                  </Box>
                ) : (
                  <Line data={deliveryRateData} options={chartOptions} />
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Geographic Distribution */}
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Geographic Distribution (Top 10)
              </Typography>
              <Box height={250}>
                {geoLoading ? (
                  <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                    <CircularProgress />
                  </Box>
                ) : (
                  <Bar data={geoDistributionData} options={chartOptions} />
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Processing Time and Error Rate */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Performance Metrics
              </Typography>
              <Grid container spacing={3}>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="primary">
                      {deviceHealthData?.data?.summary?.avgResponseTime?.toFixed(2) || '0.00'}s
                    </Typography>
                    <Typography color="text.secondary">
                      Avg Response Time
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="success.main">
                      {deviceHealthData?.data?.summary?.totalEmails?.toLocaleString() || '0'}
                    </Typography>
                    <Typography color="text.secondary">
                      Total Emails Processed
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="info.main">
                      {((deviceHealthData?.data?.summary?.online || 0) / 
                        Math.max(deviceHealthData?.data?.summary?.total || 1, 1) * 100).toFixed(1)}%
                    </Typography>
                    <Typography color="text.secondary">
                      Device Uptime
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Top Countries */}
        {geoData?.data && geoData.data.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Email Distribution by Country
                </Typography>
                <Grid container spacing={2}>
                  {geoData.data.slice(0, 6).map((item, index) => (
                    <Grid item xs={12} sm={6} md={4} key={index}>
                      <Box 
                        display="flex" 
                        justifyContent="space-between" 
                        alignItems="center"
                        p={2}
                        bgcolor="background.default"
                        borderRadius={1}
                      >
                        <Typography variant="body1">
                          {item.country}
                        </Typography>
                        <Box textAlign="right">
                          <Typography variant="h6">
                            {item.count.toLocaleString()}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {item.successRate.toFixed(1)}% success
                          </Typography>
                        </Box>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default AnalyticsPage;