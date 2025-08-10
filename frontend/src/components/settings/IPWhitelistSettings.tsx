import React, { useState } from 'react';
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  Button,
  TextField,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  CircularProgress,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  NetworkCheck as NetworkIcon,
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';

const ipSchema = yup.object({
  ip: yup
    .string()
    .required('IP address is required')
    .matches(
      /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)(?:\/(?:[0-9]|[1-2][0-9]|3[0-2]))?$/,
      'Invalid IP address or CIDR notation'
    ),
  description: yup.string().max(200, 'Description must be less than 200 characters'),
});

type IPFormData = yup.InferType<typeof ipSchema>;

const IPWhitelistSettings: React.FC = () => {
  const [openDialog, setOpenDialog] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  
  const queryClient = useQueryClient();

  const { data: whitelist, isLoading, error } = useQuery({
    queryKey: ['ip-whitelist'],
    queryFn: apiClient.getIPWhitelist,
  });

  const updateMutation = useMutation({
    mutationFn: apiClient.updateIPWhitelist,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ip-whitelist'] });
      enqueueSnackbar('IP whitelist updated successfully', { variant: 'success' });
      handleCloseDialog();
    },
    onError: () => {
      enqueueSnackbar('Failed to update IP whitelist', { variant: 'error' });
    },
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IPFormData>({
    resolver: yupResolver(ipSchema),
    defaultValues: {
      ip: '',
      description: '',
    },
  });

  const handleToggleWhitelist = (enabled: boolean) => {
    if (whitelist) {
      updateMutation.mutate({
        enabled,
        addresses: whitelist.addresses,
      });
    }
  };

  const handleOpenDialog = (index?: number) => {
    if (index !== undefined && whitelist?.addresses[index]) {
      setEditingIndex(index);
      const address = whitelist.addresses[index];
      reset({
        ip: address.ip,
        description: address.description,
      });
    } else {
      setEditingIndex(null);
      reset({
        ip: '',
        description: '',
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingIndex(null);
    reset();
  };

  const onSubmit = (data: IPFormData) => {
    if (!whitelist) return;

    const newAddresses = [...whitelist.addresses];
    
    if (editingIndex !== null) {
      newAddresses[editingIndex] = {
        ip: data.ip,
        description: data.description || '',
        createdAt: newAddresses[editingIndex].createdAt,
      };
    } else {
      newAddresses.push({
        ip: data.ip,
        description: data.description || '',
        createdAt: new Date().toISOString(),
      });
    }

    updateMutation.mutate({
      enabled: whitelist.enabled,
      addresses: newAddresses,
    });
  };

  const handleDelete = (index: number) => {
    if (!whitelist) return;

    const newAddresses = whitelist.addresses.filter((_, i) => i !== index);
    
    updateMutation.mutate({
      enabled: whitelist.enabled,
      addresses: newAddresses,
    });
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        Failed to load IP whitelist settings. Please try refreshing the page.
      </Alert>
    );
  }

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={3}>
        <NetworkIcon />
        <Typography variant="h5">IP Whitelist</Typography>
      </Box>

      <Typography variant="body2" color="text.secondary" paragraph>
        Control which IP addresses can connect to the SMTP relay server. 
        When enabled, only listed IP addresses will be allowed to send emails.
      </Typography>

      <Box mb={3}>
        <FormControlLabel
          control={
            <Switch
              checked={whitelist?.enabled || false}
              onChange={(e) => handleToggleWhitelist(e.target.checked)}
              disabled={updateMutation.isPending}
            />
          }
          label={`IP Whitelist ${whitelist?.enabled ? 'Enabled' : 'Disabled'}`}
        />
      </Box>

      {whitelist?.enabled && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          <strong>Warning:</strong> Make sure to add your current IP address before enabling 
          the whitelist, or you may lose access to the system.
        </Alert>
      )}

      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">
          Allowed IP Addresses ({whitelist?.addresses.length || 0})
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
          disabled={updateMutation.isPending}
        >
          Add IP Address
        </Button>
      </Box>

      {whitelist?.addresses.length === 0 ? (
        <Alert severity="info">
          No IP addresses configured. Click "Add IP Address" to add your first entry.
        </Alert>
      ) : (
        <List>
          {whitelist?.addresses.map((address, index) => (
            <React.Fragment key={index}>
              <ListItem>
                <ListItemText
                  primary={address.ip}
                  secondary={address.description || 'No description'}
                />
                <ListItemSecondaryAction>
                  <IconButton
                    edge="end"
                    onClick={() => handleOpenDialog(index)}
                    disabled={updateMutation.isPending}
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    edge="end"
                    color="error"
                    onClick={() => handleDelete(index)}
                    disabled={updateMutation.isPending}
                  >
                    <DeleteIcon />
                  </IconButton>
                </ListItemSecondaryAction>
              </ListItem>
              {index < whitelist.addresses.length - 1 && <Divider />}
            </React.Fragment>
          ))}
        </List>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingIndex !== null ? 'Edit IP Address' : 'Add IP Address'}
        </DialogTitle>
        
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Controller
              name="ip"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="IP Address"
                  placeholder="192.168.1.100 or 192.168.1.0/24"
                  error={!!errors.ip}
                  helperText={errors.ip?.message || 'Single IP or CIDR notation (e.g., 192.168.1.0/24)'}
                  sx={{ mb: 2 }}
                />
              )}
            />
            
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  label="Description (optional)"
                  placeholder="e.g., Office network, John's workstation"
                  error={!!errors.description}
                  helperText={errors.description?.message}
                  multiline
                  rows={2}
                />
              )}
            />
          </DialogContent>
          
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={isSubmitting}
            >
              {isSubmitting ? <CircularProgress size={20} /> : 
               editingIndex !== null ? 'Update' : 'Add'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default IPWhitelistSettings;