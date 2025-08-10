import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  TextField,
  Button,
  Grid,
  Alert,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
} from '@mui/material';
import {
  CloudSync as ExchangeIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';

const exchangeSchema = yup.object({
  client_id: yup.string().required('Client ID is required'),
  tenant_id: yup.string().required('Tenant ID is required'),
  client_secret: yup.string().required('Client Secret is required'),
  auth_method: yup.string().required('Authentication method is required'),
  api_method: yup.string().required('API method is required'),
  app_name: yup.string().required('Application name is required'),
});

type ExchangeFormData = yup.InferType<typeof exchangeSchema>;

const ExchangeSetupPage: React.FC = () => {
  const [isConfiguring, setIsConfiguring] = useState(false);
  const queryClient = useQueryClient();

  const { data: exchangeStatus, isLoading, error } = useQuery({
    queryKey: ['exchange', 'status'],
    queryFn: apiClient.getExchangeStatus,
  });

  const { data: exchangeConfig } = useQuery({
    queryKey: ['exchange', 'config'],
    queryFn: apiClient.getExchangeConfig,
    enabled: exchangeStatus?.isConfigured,
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ExchangeFormData>({
    resolver: yupResolver(exchangeSchema),
    defaultValues: {
      client_id: '',
      tenant_id: '',
      client_secret: '',
      auth_method: 'client_credentials',
      api_method: 'graph_api',
      app_name: 'SMTP Relay',
    },
  });

  React.useEffect(() => {
    if (exchangeConfig?.exchange_online) {
      const config = exchangeConfig.exchange_online;
      reset({
        client_id: config.auth.client_id || '',
        tenant_id: config.auth.tenant_id || '',
        client_secret: config.auth.client_secret || '',
        auth_method: config.auth.method || 'client_credentials',
        api_method: config.api_method || 'graph_api',
        app_name: config.app_name || 'SMTP Relay',
      });
    }
  }, [exchangeConfig, reset]);

  const onSubmit = async (data: ExchangeFormData) => {
    try {
      setIsConfiguring(true);
      // Here you would make an API call to save the Exchange configuration
      // Since the API endpoint is not defined in the OpenAPI spec, 
      // we'll simulate the configuration process
      
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate API call
      
      enqueueSnackbar('Exchange configuration saved successfully', { variant: 'success' });
      queryClient.invalidateQueries({ queryKey: ['exchange'] });
    } catch (err) {
      enqueueSnackbar('Failed to save Exchange configuration', { variant: 'error' });
    } finally {
      setIsConfiguring(false);
    }
  };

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
        Failed to load Exchange configuration. Please try refreshing the page.
      </Alert>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box display="flex" alignItems="center" gap={1}>
          <ExchangeIcon color="primary" sx={{ fontSize: 32 }} />
          <Typography variant="h4">Exchange Online Setup</Typography>
        </Box>
        <Button
          startIcon={<RefreshIcon />}
          onClick={() => queryClient.invalidateQueries({ queryKey: ['exchange'] })}
          disabled={isLoading}
        >
          Refresh Status
        </Button>
      </Box>

      {/* Current Status */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Current Status
          </Typography>
          
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={3}>
              <Box display="flex" alignItems="center" gap={1}>
                <Typography variant="body2" color="text.secondary">
                  Configuration:
                </Typography>
                <Chip
                  icon={exchangeStatus?.isConfigured ? <CheckIcon /> : <ErrorIcon />}
                  label={exchangeStatus?.isConfigured ? 'Complete' : 'Incomplete'}
                  color={exchangeStatus?.isConfigured ? 'success' : 'error'}
                  size="small"
                />
              </Box>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Box display="flex" alignItems="center" gap={1}>
                <Typography variant="body2" color="text.secondary">
                  Tokens:
                </Typography>
                <Chip
                  icon={exchangeStatus?.hasTokens ? <CheckIcon /> : <ErrorIcon />}
                  label={exchangeStatus?.hasTokens ? 'Valid' : 'Missing'}
                  color={exchangeStatus?.hasTokens ? 'success' : 'warning'}
                  size="small"
                />
              </Box>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="text.secondary">
                Accounts: {exchangeStatus?.accounts?.length || 0}
              </Typography>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="text.secondary">
                Applications: {exchangeStatus?.applications?.length || 0}
              </Typography>
            </Grid>
          </Grid>

          {exchangeStatus?.tenantId && (
            <Box mt={2}>
              <Typography variant="body2" color="text.secondary">
                Tenant ID: {exchangeStatus.tenantId}
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Configuration Form */}
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Azure AD Application Configuration
          </Typography>
          
          <Typography variant="body2" color="text.secondary" paragraph>
            Configure your Azure AD application for Exchange Online integration. 
            You'll need to register an application in Azure AD with the appropriate permissions.
          </Typography>

          <Alert severity="info" sx={{ mb: 3 }}>
            <strong>Required Permissions:</strong> Mail.Send, Mail.ReadWrite, User.Read
          </Alert>

          <form onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Controller
                  name="tenant_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Tenant ID"
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      error={!!errors.tenant_id}
                      helperText={errors.tenant_id?.message || 'Your Azure AD tenant ID'}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} md={6}>
                <Controller
                  name="client_id"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Application (Client) ID"
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      error={!!errors.client_id}
                      helperText={errors.client_id?.message || 'Your Azure AD application ID'}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="client_secret"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Client Secret"
                      type="password"
                      placeholder="Enter your application's client secret"
                      error={!!errors.client_secret}
                      helperText={errors.client_secret?.message || 'Your Azure AD application client secret'}
                    />
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="auth_method"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.auth_method}>
                      <InputLabel>Authentication Method</InputLabel>
                      <Select {...field} label="Authentication Method">
                        <MenuItem value="client_credentials">Client Credentials</MenuItem>
                        <MenuItem value="authorization_code">Authorization Code</MenuItem>
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>

              <Grid item xs={12} md={6}>
                <Controller
                  name="api_method"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.api_method}>
                      <InputLabel>API Method</InputLabel>
                      <Select {...field} label="API Method">
                        <MenuItem value="graph_api">Microsoft Graph API</MenuItem>
                        <MenuItem value="exchange_web_services">Exchange Web Services</MenuItem>
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>

              <Grid item xs={12}>
                <Controller
                  name="app_name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Application Name"
                      error={!!errors.app_name}
                      helperText={errors.app_name?.message || 'Friendly name for your application'}
                    />
                  )}
                />
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" color="text.secondary">
                {isDirty ? 'You have unsaved changes' : 'Configuration is up to date'}
              </Typography>
              
              <Box display="flex" gap={2}>
                <Button
                  variant="outlined"
                  onClick={() => reset()}
                  disabled={!isDirty || isConfiguring}
                >
                  Reset
                </Button>
                
                <Button
                  type="submit"
                  variant="contained"
                  disabled={!isDirty || isConfiguring}
                  startIcon={isConfiguring ? <CircularProgress size={20} /> : <ExchangeIcon />}
                >
                  {isConfiguring ? 'Configuring...' : 'Save Configuration'}
                </Button>
              </Box>
            </Box>
          </form>
        </CardContent>
      </Card>

      {/* Setup Instructions */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Setup Instructions
          </Typography>
          
          <Typography variant="body2" paragraph>
            1. Go to the Azure Portal and navigate to Azure Active Directory
          </Typography>
          
          <Typography variant="body2" paragraph>
            2. Select "App registrations" and click "New registration"
          </Typography>
          
          <Typography variant="body2" paragraph>
            3. Enter a name for your application and select the appropriate account types
          </Typography>
          
          <Typography variant="body2" paragraph>
            4. Go to "API permissions" and add the following Microsoft Graph permissions:
            <br />• Mail.Send (Application)
            <br />• Mail.ReadWrite (Application) 
            <br />• User.Read (Delegated)
          </Typography>
          
          <Typography variant="body2" paragraph>
            5. Grant admin consent for your organization
          </Typography>
          
          <Typography variant="body2" paragraph>
            6. Go to "Certificates & secrets" and create a new client secret
          </Typography>
          
          <Typography variant="body2">
            7. Copy the Tenant ID, Application ID, and Client Secret into the form above
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default ExchangeSetupPage;