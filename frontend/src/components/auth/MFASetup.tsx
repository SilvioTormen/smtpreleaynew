import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Chip,
} from '@mui/material';
import {
  QrCode as QrCodeIcon,
  Smartphone as SmartphoneIcon,
  Security as SecurityIcon,
  CheckCircle as CheckCircleIcon,
  ContentCopy as ContentCopyIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';

interface MFASetupProps {
  open: boolean;
  onClose: () => void;
}

const MFASetup: React.FC<MFASetupProps> = ({ open, onClose }) => {
  const [activeStep, setActiveStep] = useState(0);
  const [verificationCode, setVerificationCode] = useState('');
  const [error, setError] = useState('');
  
  const queryClient = useQueryClient();

  const { data: totpSetup, isLoading: setupLoading, refetch } = useQuery({
    queryKey: ['mfa', 'totp', 'setup'],
    queryFn: () => apiClient.setupTOTP(),
    enabled: open,
  });

  const verifyMutation = useMutation({
    mutationFn: (token: string) => apiClient.verifyTOTP(token),
    onSuccess: () => {
      enqueueSnackbar('Two-factor authentication enabled successfully!', { 
        variant: 'success' 
      });
      queryClient.invalidateQueries({ queryKey: ['mfa'] });
      onClose();
    },
    onError: (error: any) => {
      setError(error?.response?.data?.error || 'Verification failed');
    },
  });

  const handleCopySecret = () => {
    if (totpSetup?.data?.manualEntryKey) {
      navigator.clipboard.writeText(totpSetup.data.manualEntryKey);
      enqueueSnackbar('Secret copied to clipboard', { variant: 'success' });
    }
  };

  const handleVerify = () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setError('Please enter a valid 6-digit code');
      return;
    }
    setError('');
    verifyMutation.mutate(verificationCode);
  };

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
    setError('');
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
    setError('');
  };

  const handleReset = () => {
    setActiveStep(0);
    setVerificationCode('');
    setError('');
    refetch();
  };

  const steps = [
    'Install Authenticator App',
    'Scan QR Code',
    'Verify Setup',
  ];

  useEffect(() => {
    if (open) {
      setActiveStep(0);
      setVerificationCode('');
      setError('');
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <SecurityIcon color="primary" />
          <Typography variant="h6">Set up Two-Factor Authentication</Typography>
        </Box>
      </DialogTitle>
      
      <DialogContent>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Enhance your account security by enabling two-factor authentication.
        </Typography>

        <Stepper activeStep={activeStep} orientation="vertical" sx={{ mt: 2 }}>
          <Step>
            <StepLabel>Install Authenticator App</StepLabel>
            <StepContent>
              <Typography variant="body2" gutterBottom>
                Install an authenticator app on your mobile device:
              </Typography>
              <List dense>
                <ListItem>
                  <ListItemIcon>
                    <SmartphoneIcon />
                  </ListItemIcon>
                  <ListItemText 
                    primary="Google Authenticator" 
                    secondary="Free app by Google"
                  />
                </ListItem>
                <ListItem>
                  <ListItemIcon>
                    <SmartphoneIcon />
                  </ListItemIcon>
                  <ListItemText 
                    primary="Microsoft Authenticator" 
                    secondary="Free app by Microsoft"
                  />
                </ListItem>
                <ListItem>
                  <ListItemIcon>
                    <SmartphoneIcon />
                  </ListItemIcon>
                  <ListItemText 
                    primary="Authy" 
                    secondary="Multi-device support"
                  />
                </ListItem>
              </List>
              <Box sx={{ mb: 1 }}>
                <Button
                  variant="contained"
                  onClick={handleNext}
                  sx={{ mt: 1, mr: 1 }}
                >
                  Continue
                </Button>
              </Box>
            </StepContent>
          </Step>

          <Step>
            <StepLabel>Scan QR Code</StepLabel>
            <StepContent>
              {setupLoading ? (
                <Box display="flex" justifyContent="center" py={3}>
                  <CircularProgress />
                </Box>
              ) : (
                <>
                  <Typography variant="body2" gutterBottom>
                    Open your authenticator app and scan this QR code:
                  </Typography>
                  
                  {totpSetup?.data?.qrCode && (
                    <Paper 
                      elevation={0} 
                      sx={{ 
                        p: 2, 
                        textAlign: 'center', 
                        bgcolor: 'background.default',
                        mb: 2 
                      }}
                    >
                      <img 
                        src={`data:image/png;base64,${totpSetup.data.qrCode}`} 
                        alt="QR Code"
                        style={{ maxWidth: '200px', maxHeight: '200px' }}
                      />
                    </Paper>
                  )}

                  <Typography variant="body2" gutterBottom>
                    Can't scan? Enter this code manually:
                  </Typography>
                  
                  <Box display="flex" alignItems="center" gap={1} mb={2}>
                    <Chip
                      label={totpSetup?.data?.manualEntryKey || ''}
                      variant="outlined"
                      size="small"
                      sx={{ fontFamily: 'monospace' }}
                    />
                    <Button
                      size="small"
                      startIcon={<ContentCopyIcon />}
                      onClick={handleCopySecret}
                    >
                      Copy
                    </Button>
                  </Box>

                  <Box sx={{ mb: 1 }}>
                    <Button
                      variant="contained"
                      onClick={handleNext}
                      sx={{ mt: 1, mr: 1 }}
                    >
                      Continue
                    </Button>
                    <Button onClick={handleBack} sx={{ mt: 1, mr: 1 }}>
                      Back
                    </Button>
                  </Box>
                </>
              )}
            </StepContent>
          </Step>

          <Step>
            <StepLabel>Verify Setup</StepLabel>
            <StepContent>
              <Typography variant="body2" gutterBottom>
                Enter the 6-digit code from your authenticator app to complete setup:
              </Typography>
              
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <TextField
                fullWidth
                label="Verification Code"
                value={verificationCode}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setVerificationCode(value);
                }}
                placeholder="123456"
                inputProps={{
                  maxLength: 6,
                  style: { textAlign: 'center', fontSize: '1.2rem', letterSpacing: '0.5rem' },
                }}
                autoComplete="one-time-code"
                autoFocus
                sx={{ mb: 2 }}
              />

              <Box sx={{ mb: 1 }}>
                <Button
                  variant="contained"
                  onClick={handleVerify}
                  disabled={verificationCode.length !== 6 || verifyMutation.isPending}
                  sx={{ mt: 1, mr: 1 }}
                  startIcon={verifyMutation.isPending ? 
                    <CircularProgress size={20} /> : 
                    <CheckCircleIcon />
                  }
                >
                  {verifyMutation.isPending ? 'Verifying...' : 'Verify & Enable'}
                </Button>
                <Button onClick={handleBack} sx={{ mt: 1, mr: 1 }}>
                  Back
                </Button>
              </Box>
            </StepContent>
          </Step>
        </Stepper>

        {activeStep === steps.length && (
          <Paper square elevation={0} sx={{ p: 3 }}>
            <Typography>All steps completed - you&apos;re ready!</Typography>
            <Button onClick={handleReset} sx={{ mt: 1, mr: 1 }}>
              Reset
            </Button>
          </Paper>
        )}
      </DialogContent>
      
      <DialogActions>
        <Button onClick={onClose}>
          {activeStep === steps.length ? 'Finish' : 'Cancel'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MFASetup;