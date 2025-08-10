import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  IconButton,
  Tooltip,
  Grid,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  Computer as ComputerIcon,
  Print as PrintIcon,
  Scanner as ScannerIcon,
  Storage as StorageIcon,
  Camera as CameraIcon,
  Apps as AppsIcon,
} from '@mui/icons-material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';
import { Device, DeviceCreate } from '@/types';

const deviceSchema = yup.object({
  name: yup.string().required('Name is required').min(1).max(100),
  ip: yup.string().required('IP address is required').matches(
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
    'Invalid IP address'
  ),
  type: yup.string().required('Device type is required'),
  auth: yup.string().required('Authentication method is required'),
  port: yup.number().min(1).max(65535).required('Port is required'),
  description: yup.string().max(500),
});

type DeviceFormData = yup.InferType<typeof deviceSchema>;

const getDeviceIcon = (type: string) => {
  switch (type) {
    case 'printer': return <PrintIcon />;
    case 'scanner': return <ScannerIcon />;
    case 'nas': return <StorageIcon />;
    case 'camera': return <CameraIcon />;
    case 'application': return <AppsIcon />;
    default: return <ComputerIcon />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active': return 'success';
    case 'inactive': return 'default';
    case 'error': return 'error';
    default: return 'default';
  }
};

const DevicesPage: React.FC = () => {
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  const queryClient = useQueryClient();

  const { data: devices = [], isLoading, error } = useQuery({
    queryKey: ['devices'],
    queryFn: apiClient.getDevices,
  });

  const createMutation = useMutation({
    mutationFn: apiClient.createDevice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
      enqueueSnackbar('Device created successfully', { variant: 'success' });
      handleCloseDialog();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, device }: { id: string; device: Partial<DeviceCreate> }) =>
      apiClient.updateDevice(id, device),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
      enqueueSnackbar('Device updated successfully', { variant: 'success' });
      handleCloseDialog();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiClient.deleteDevice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
      enqueueSnackbar('Device deleted successfully', { variant: 'success' });
      setDeleteConfirmId(null);
    },
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DeviceFormData>({
    resolver: yupResolver(deviceSchema),
    defaultValues: {
      name: '',
      ip: '',
      type: 'other',
      auth: 'none',
      port: 25,
      description: '',
    },
  });

  const handleOpenDialog = (device?: Device) => {
    if (device) {
      setSelectedDevice(device);
      reset({
        name: device.name,
        ip: device.ip,
        type: device.type,
        auth: device.auth,
        port: device.port,
        description: '',
      });
    } else {
      setSelectedDevice(null);
      reset();
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setSelectedDevice(null);
    reset();
  };

  const onSubmit = (data: DeviceFormData) => {
    if (selectedDevice) {
      updateMutation.mutate({ id: selectedDevice.id, device: data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id);
  };

  const columns: GridColDef[] = [
    {
      field: 'type',
      headerName: 'Type',
      width: 80,
      renderCell: (params: GridRenderCellParams) => (
        <Tooltip title={params.value}>
          <Box display="flex" alignItems="center" justifyContent="center" height="100%">
            {getDeviceIcon(params.value)}
          </Box>
        </Tooltip>
      ),
    },
    {
      field: 'name',
      headerName: 'Name',
      flex: 1,
      minWidth: 150,
    },
    {
      field: 'ip',
      headerName: 'IP Address',
      width: 130,
    },
    {
      field: 'port',
      headerName: 'Port',
      width: 80,
      type: 'number',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={params.value}
          color={getStatusColor(params.value) as any}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'auth',
      headerName: 'Auth',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={params.value.toUpperCase()}
          size="small"
          variant="filled"
          color="default"
        />
      ),
    },
    {
      field: 'emailsSent',
      headerName: 'Emails Sent',
      width: 120,
      type: 'number',
      renderCell: (params: GridRenderCellParams) => params.value?.toLocaleString(),
    },
    {
      field: 'lastSeen',
      headerName: 'Last Seen',
      width: 150,
      renderCell: (params: GridRenderCellParams) => {
        if (!params.value) return 'Never';
        const date = new Date(params.value);
        return date.toLocaleString();
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 120,
      sortable: false,
      renderCell: (params: GridRenderCellParams) => (
        <Box>
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={() => handleOpenDialog(params.row)}
            >
              <EditIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={() => setDeleteConfirmId(params.row.id)}
            >
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  if (error) {
    return (
      <Alert severity="error">
        Failed to load devices. Please try refreshing the page.
      </Alert>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Devices</Typography>
        <Box display="flex" gap={1}>
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['devices'] })}
            disabled={isLoading}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
          >
            Add Device
          </Button>
        </Box>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Total Devices
              </Typography>
              <Typography variant="h4">
                {devices.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Active
              </Typography>
              <Typography variant="h4" color="success.main">
                {devices.filter(d => d.status === 'active').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Inactive
              </Typography>
              <Typography variant="h4" color="text.secondary">
                {devices.filter(d => d.status === 'inactive').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom>
                Errors
              </Typography>
              <Typography variant="h4" color="error.main">
                {devices.filter(d => d.status === 'error').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Devices DataGrid */}
      <Card>
        <Box height={600}>
          <DataGrid
            rows={devices}
            columns={columns}
            loading={isLoading}
            disableRowSelectionOnClick
            pageSizeOptions={[25, 50, 100]}
            initialState={{
              pagination: {
                paginationModel: { pageSize: 25 },
              },
            }}
            sx={{
              '& .MuiDataGrid-row:hover': {
                backgroundColor: 'action.hover',
              },
            }}
          />
        </Box>
      </Card>

      {/* Add/Edit Device Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {selectedDevice ? 'Edit Device' : 'Add New Device'}
        </DialogTitle>
        
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Device Name"
                      error={!!errors.name}
                      helperText={errors.name?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={8}>
                <Controller
                  name="ip"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="IP Address"
                      placeholder="192.168.1.100"
                      error={!!errors.ip}
                      helperText={errors.ip?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={4}>
                <Controller
                  name="port"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Port"
                      type="number"
                      error={!!errors.port}
                      helperText={errors.port?.message}
                    />
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.type}>
                      <InputLabel>Device Type</InputLabel>
                      <Select {...field} label="Device Type">
                        <MenuItem value="printer">Printer</MenuItem>
                        <MenuItem value="scanner">Scanner</MenuItem>
                        <MenuItem value="nas">NAS</MenuItem>
                        <MenuItem value="camera">Camera</MenuItem>
                        <MenuItem value="application">Application</MenuItem>
                        <MenuItem value="other">Other</MenuItem>
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Controller
                  name="auth"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth error={!!errors.auth}>
                      <InputLabel>Authentication</InputLabel>
                      <Select {...field} label="Authentication">
                        <MenuItem value="none">None</MenuItem>
                        <MenuItem value="basic">Basic</MenuItem>
                        <MenuItem value="ntlm">NTLM</MenuItem>
                      </Select>
                    </FormControl>
                  )}
                />
              </Grid>
              
              <Grid item xs={12}>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Description (optional)"
                      multiline
                      rows={2}
                      error={!!errors.description}
                      helperText={errors.description?.message}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </DialogContent>
          
          <DialogActions>
            <Button onClick={handleCloseDialog}>Cancel</Button>
            <Button 
              type="submit" 
              variant="contained"
              disabled={isSubmitting}
            >
              {isSubmitting ? <CircularProgress size={20} /> : selectedDevice ? 'Update' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
      >
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete this device? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DevicesPage;