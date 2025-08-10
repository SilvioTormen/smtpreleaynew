import React, { useState } from 'react';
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
  Tabs,
  Tab,
  InputAdornment,
} from '@mui/material';
import {
  Security as SecurityIcon,
  Smartphone as SmartphoneIcon,
  Fingerprint as FingerprintIcon,
} from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';
import { LoginRequest } from '@/types';

interface MFADialogProps {
  open: boolean;
  username: string;
  password: string;
  mfaMethods: Array<'totp' | 'fido2'>;
  onComplete: () => void;
  onCancel: () => void;
}

const MFADialog: React.FC<MFADialogProps> = ({
  open,
  username,
  password,
  mfaMethods,
  onComplete,
  onCancel,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'totp' | 'fido2'>(mfaMethods[0]);
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { login } = useAuth();

  const handleSubmit = async () => {
    try {
      setError('');
      setIsSubmitting(true);

      const credentials: LoginRequest = {
        username,
        password,
      };

      if (selectedMethod === 'totp') {
        if (!totpCode || totpCode.length !== 6) {
          setError('Please enter a valid 6-digit code');
          return;
        }
        credentials.totpToken = totpCode;
      } else if (selectedMethod === 'fido2') {
        // Handle FIDO2/WebAuthn authentication
        // This would require WebAuthn API integration
        setError('FIDO2 authentication not yet implemented');
        return;
      }

      await login(credentials);
      onComplete();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Authentication failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMethodChange = (_event: React.SyntheticEvent, newValue: 'totp' | 'fido2') => {
    setSelectedMethod(newValue);
    setError('');
    setTotpCode('');
  };

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      maxWidth="sm"
      fullWidth
      disableEscapeKeyDown
    >
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <SecurityIcon color="primary" />
          <Typography variant="h6">Two-Factor Authentication</Typography>
        </Box>
      </DialogTitle>
      
      <DialogContent>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Please complete two-factor authentication to continue.
        </Typography>

        {mfaMethods.length > 1 && (
          <Tabs
            value={selectedMethod}
            onChange={handleMethodChange}
            sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
          >
            {mfaMethods.includes('totp') && (
              <Tab
                value="totp"
                label="Authenticator App"
                icon={<SmartphoneIcon />}
                iconPosition="start"
              />
            )}
            {mfaMethods.includes('fido2') && (
              <Tab
                value="fido2"
                label="Security Key"
                icon={<FingerprintIcon />}
                iconPosition="start"
              />
            )}
          </Tabs>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {selectedMethod === 'totp' && (
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Enter the 6-digit code from your authenticator app:
            </Typography>
            <TextField
              fullWidth
              label="Authentication Code"
              value={totpCode}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                setTotpCode(value);
              }}
              placeholder="123456"
              inputProps={{
                maxLength: 6,
                style: { textAlign: 'center', fontSize: '1.2rem', letterSpacing: '0.5rem' },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SmartphoneIcon color="action" />
                  </InputAdornment>
                ),
              }}
              autoComplete="one-time-code"
              autoFocus
              helperText="Enter the 6-digit code from your authenticator app (Google Authenticator, Authy, etc.)"
            />
          </Box>
        )}

        {selectedMethod === 'fido2' && (
          <Box textAlign="center" py={3}>
            <FingerprintIcon sx={{ fontSize: 64, color: 'primary.main', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              Touch your security key
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Insert your security key and touch it when it blinks.
            </Typography>
            <Button
              variant="outlined"
              startIcon={<FingerprintIcon />}
              onClick={handleSubmit}
              disabled={isSubmitting}
              sx={{ mt: 2 }}
            >
              Authenticate with Security Key
            </Button>
          </Box>
        )}
      </DialogContent>
      
      <DialogActions>
        <Button onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        {selectedMethod === 'totp' && (
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={isSubmitting || totpCode.length !== 6}
          >
            {isSubmitting ? <CircularProgress size={20} /> : 'Verify'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default MFADialog;