import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Switch,
  FormControlLabel,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
  Divider,
} from '@mui/material';
import {
  Security as SecurityIcon,
  Smartphone as SmartphoneIcon,
  VpnKey as KeyIcon,
  Delete as DeleteIcon,
  Add as AddIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';
import MFASetup from '@/components/auth/MFASetup';

const passwordSchema = yup.object({
  currentPassword: yup.string().required('Current password is required'),
  newPassword: yup
    .string()
    .required('New password is required')
    .min(8, 'Password must be at least 8 characters')
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      'Password must contain uppercase, lowercase, number, and special character'
    ),
  confirmPassword: yup
    .string()
    .required('Please confirm your password')
    .oneOf([yup.ref('newPassword')], 'Passwords must match'),
});

type PasswordFormData = yup.InferType<typeof passwordSchema>;

const SecuritySettings: React.FC = () => {
  const [openPasswordDialog, setOpenPasswordDialog] = useState(false);
  const [openMFASetup, setOpenMFASetup] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  
  const queryClient = useQueryClient();

  const { data: mfaStatus, isLoading } = useQuery({
    queryKey: ['mfa', 'status'],
    queryFn: () => apiClient.getMFAStatus(),
  });

  const { data: fido2Devices } = useQuery({
    queryKey: ['mfa', 'fido2', 'devices'],
    queryFn: () => apiClient.getFIDO2Devices(),
    enabled: mfaStatus?.data?.fido2?.enabled,
  });

  const changePasswordMutation = useMutation({
    mutationFn: apiClient.changePassword,
    onSuccess: () => {
      enqueueSnackbar('Password changed successfully', { variant: 'success' });
      setOpenPasswordDialog(false);
      reset();
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Failed to change password';
      enqueueSnackbar(message, { variant: 'error' });
    },
  });

  const disableTOTPMutation = useMutation({
    mutationFn: apiClient.disableTOTP,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mfa'] });
      enqueueSnackbar('TOTP disabled successfully', { variant: 'success' });
    },
  });

  const generateBackupCodesMutation = useMutation({
    mutationFn: apiClient.generateBackupCodes,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['mfa'] });
      setBackupCodes(data.data?.codes || []);
      setShowBackupCodes(true);
      enqueueSnackbar('New backup codes generated', { variant: 'success' });
    },
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordFormData>({
    resolver: yupResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmitPassword = (data: PasswordFormData) => {
    changePasswordMutation.mutate({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
  };

  const handleDisableTOTP = () => {
    disableTOTPMutation.mutate();
  };

  const handleGenerateBackupCodes = () => {
    generateBackupCodesMutation.mutate();
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={3}>
        <SecurityIcon />
        <Typography variant="h5">Security Settings</Typography>
      </Box>

      {/* Password Section */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Password
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Change your account password. Use a strong password with a mix of letters, 
            numbers, and symbols.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<KeyIcon />}
            onClick={() => setOpenPasswordDialog(true)}
          >
            Change Password
          </Button>
        </CardContent>
      </Card>

      {/* Two-Factor Authentication */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Two-Factor Authentication
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Add an extra layer of security to your account with two-factor authentication.
          </Typography>

          {/* TOTP Section */}
          <Box mb={3}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Box display="flex" alignItems="center" gap={1}>
                <SmartphoneIcon />
                <Typography variant="subtitle1">Authenticator App</Typography>
                {mfaStatus?.data?.totp?.enabled && (
                  <Chip label="Enabled" color="success" size="small" />
                )}
              </Box>
              <Box>
                {mfaStatus?.data?.totp?.enabled ? (
                  <Button
                    variant="outlined"
                    color="error"
                    onClick={handleDisableTOTP}
                    disabled={disableTOTPMutation.isPending}
                  >
                    Disable
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    onClick={() => setOpenMFASetup(true)}
                  >
                    Set Up
                  </Button>
                )}
              </Box>
            </Box>
            <Typography variant="body2" color="text.secondary">
              Use an authenticator app like Google Authenticator or Authy to generate 
              verification codes.
            </Typography>
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* FIDO2 Section */}
          <Box mb={3}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Box display="flex" alignItems="center" gap={1}>
                <KeyIcon />
                <Typography variant="subtitle1">Security Keys</Typography>
                {mfaStatus?.data?.fido2?.enabled && (
                  <Chip label="Enabled" color="success" size="small" />
                )}
              </Box>
              <Button variant="outlined" startIcon={<AddIcon />}>
                Add Security Key
              </Button>
            </Box>
            <Typography variant="body2" color="text.secondary" paragraph>
              Use hardware security keys (FIDO2/WebAuthn) for the strongest authentication.
            </Typography>

            {fido2Devices?.data && fido2Devices.data.length > 0 && (
              <List dense>
                {fido2Devices.data.map((device) => (
                  <ListItem key={device.id}>
                    <ListItemText
                      primary={device.name}
                      secondary={`Added ${new Date(device.createdAt).toLocaleDateString()}`}
                    />
                    <ListItemSecondaryAction>
                      <IconButton color="error" size="small">
                        <DeleteIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                ))}
              </List>
            )}
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* Backup Codes Section */}
          <Box>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Box display="flex" alignItems="center" gap={1}>
                <WarningIcon />
                <Typography variant="subtitle1">Backup Codes</Typography>
                {mfaStatus?.data?.backup?.enabled && (
                  <Chip 
                    label={`${mfaStatus.data.backup.remaining} remaining`} 
                    color={mfaStatus.data.backup.remaining < 3 ? 'warning' : 'success'} 
                    size="small" 
                  />
                )}
              </Box>
              <Button
                variant="outlined"
                onClick={handleGenerateBackupCodes}
                disabled={generateBackupCodesMutation.isPending}
              >
                Generate New Codes
              </Button>
            </Box>
            <Typography variant="body2" color="text.secondary">
              Backup codes can be used when you don't have access to your primary 
              authentication method. Store them in a safe place.
            </Typography>
            
            {mfaStatus?.data?.backup?.remaining !== undefined && 
             mfaStatus.data.backup.remaining < 3 && (
              <Alert severity="warning" sx={{ mt: 1 }}>
                You have {mfaStatus.data.backup.remaining} backup codes remaining. 
                Consider generating new ones.
              </Alert>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Change Password Dialog */}
      <Dialog open={openPasswordDialog} onClose={() => setOpenPasswordDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Change Password</DialogTitle>
        <form onSubmit={handleSubmit(onSubmitPassword)}>
          <DialogContent>
            <Controller
              name="currentPassword"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  type="password"
                  label="Current Password"
                  error={!!errors.currentPassword}
                  helperText={errors.currentPassword?.message}
                  sx={{ mb: 2 }}
                />
              )}
            />
            
            <Controller
              name="newPassword"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  type="password"
                  label="New Password"
                  error={!!errors.newPassword}
                  helperText={errors.newPassword?.message}
                  sx={{ mb: 2 }}
                />
              )}
            />
            
            <Controller
              name="confirmPassword"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  type="password"
                  label="Confirm New Password"
                  error={!!errors.confirmPassword}
                  helperText={errors.confirmPassword?.message}
                />
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenPasswordDialog(false)}>Cancel</Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={isSubmitting}
            >
              {isSubmitting ? <CircularProgress size={20} /> : 'Change Password'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* MFA Setup Dialog */}
      <MFASetup
        open={openMFASetup}
        onClose={() => setOpenMFASetup(false)}
      />

      {/* Backup Codes Dialog */}
      <Dialog open={showBackupCodes} onClose={() => setShowBackupCodes(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Your New Backup Codes</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            <strong>Save these codes now!</strong> They won't be shown again and will 
            replace any existing backup codes.
          </Alert>
          
          <Box
            component="pre"
            sx={{
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              p: 2,
              fontFamily: 'monospace',
              fontSize: '0.875rem',
              overflow: 'auto',
            }}
          >
            {backupCodes.map((code, index) => (
              <div key={index}>{code}</div>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowBackupCodes(false)} variant="contained">
            I've Saved These Codes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SecuritySettings;