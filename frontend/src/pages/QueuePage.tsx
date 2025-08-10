import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  Chip,
  IconButton,
  Tooltip,
  Grid,
  Alert,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  PlayArrow as RetryIcon,
  Delete as DeleteIcon,
  Pause as PauseIcon,
  PlayCircle as PlayIcon,
  DeleteSweep as ClearIcon,
} from '@mui/icons-material';
import { DataGrid, GridColDef, GridRenderCellParams, GridRowSelectionModel } from '@mui/x-data-grid';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';
import { QueueItem } from '@/types';

const getStatusColor = (status: string) => {
  switch (status) {
    case 'completed': return 'success';
    case 'processing': return 'info';
    case 'pending': return 'warning';
    case 'failed': return 'error';
    default: return 'default';
  }
};

const QueuePage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedRows, setSelectedRows] = useState<GridRowSelectionModel>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  
  const queryClient = useQueryClient();

  const { data: queueData, isLoading, error } = useQuery({
    queryKey: ['queue', statusFilter],
    queryFn: () => apiClient.getQueue({ 
      status: statusFilter as any,
      limit: 100,
      offset: 0
    }),
    refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
  });

  const retryMutation = useMutation({
    mutationFn: apiClient.retryQueueItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      enqueueSnackbar('Item queued for retry', { variant: 'success' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiClient.deleteQueueItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      enqueueSnackbar('Item deleted', { variant: 'success' });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: apiClient.bulkQueueOperation,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      enqueueSnackbar(`${data.data?.processed} items processed`, { variant: 'success' });
      setSelectedRows([]);
    },
  });

  const controlMutation = useMutation({
    mutationFn: apiClient.controlQueue,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      enqueueSnackbar(`Queue ${data.data?.status}`, { variant: 'info' });
    },
  });

  const clearMutation = useMutation({
    mutationFn: apiClient.clearQueue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      enqueueSnackbar('Queue cleared', { variant: 'success' });
      setConfirmClear(false);
    },
  });

  const handleRetry = (id: string) => {
    retryMutation.mutate(id);
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id);
  };

  const handleBulkRetry = () => {
    if (selectedRows.length > 0) {
      bulkMutation.mutate({
        action: 'retry',
        ids: selectedRows as string[],
      });
    }
  };

  const handleBulkDelete = () => {
    if (selectedRows.length > 0) {
      bulkMutation.mutate({
        action: 'delete',
        ids: selectedRows as string[],
      });
    }
  };

  const handleToggleQueue = () => {
    const newStatus = queueData?.status === 'running' ? 'paused' : 'running';
    controlMutation.mutate(newStatus);
  };

  const columns: GridColDef[] = [
    {
      field: 'messageId',
      headerName: 'Message ID',
      width: 150,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
          {params.value?.substring(0, 12)}...
        </Typography>
      ),
    },
    {
      field: 'from',
      headerName: 'From',
      flex: 1,
      minWidth: 200,
    },
    {
      field: 'to',
      headerName: 'To',
      flex: 1,
      minWidth: 200,
    },
    {
      field: 'subject',
      headerName: 'Subject',
      flex: 1,
      minWidth: 200,
      renderCell: (params: GridRenderCellParams) => (
        <Tooltip title={params.value || ''}>
          <Typography variant="body2" noWrap>
            {params.value || '(No subject)'}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: 'size',
      headerName: 'Size',
      width: 80,
      renderCell: (params: GridRenderCellParams) => {
        const size = params.value as number;
        if (size < 1024) return `${size}B`;
        if (size < 1024 * 1024) return `${Math.round(size / 1024)}KB`;
        return `${Math.round(size / (1024 * 1024))}MB`;
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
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
      field: 'attempts',
      headerName: 'Attempts',
      width: 80,
      type: 'number',
    },
    {
      field: 'queuedAt',
      headerName: 'Queued',
      width: 130,
      renderCell: (params: GridRenderCellParams) => {
        const date = new Date(params.value);
        return date.toLocaleString();
      },
    },
    {
      field: 'nextRetry',
      headerName: 'Next Retry',
      width: 130,
      renderCell: (params: GridRenderCellParams) => {
        if (!params.value) return '-';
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
          {params.row.status === 'failed' && (
            <Tooltip title="Retry">
              <IconButton
                size="small"
                color="primary"
                onClick={() => handleRetry(params.row.id)}
              >
                <RetryIcon />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={() => handleDelete(params.row.id)}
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
        Failed to load queue data. Please try refreshing the page.
      </Alert>
    );
  }

  const stats = queueData?.stats;
  const items = queueData?.items || [];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Email Queue</Typography>
        <Box display="flex" gap={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Filter Status</InputLabel>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              label="Filter Status"
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="processing">Processing</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
              <MenuItem value="failed">Failed</MenuItem>
            </Select>
          </FormControl>
          
          <Button
            startIcon={<RefreshIcon />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['queue'] })}
            disabled={isLoading}
          >
            Refresh
          </Button>
          
          <Button
            startIcon={queueData?.status === 'running' ? <PauseIcon /> : <PlayIcon />}
            variant="outlined"
            color={queueData?.status === 'running' ? 'warning' : 'success'}
            onClick={handleToggleQueue}
            disabled={controlMutation.isPending}
          >
            {queueData?.status === 'running' ? 'Pause Queue' : 'Start Queue'}
          </Button>
          
          <Button
            startIcon={<ClearIcon />}
            variant="outlined"
            color="error"
            onClick={() => setConfirmClear(true)}
          >
            Clear Queue
          </Button>
        </Box>
      </Box>

      {/* Queue Stats */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <Box p={2} textAlign="center">
              <Typography variant="h4" color="primary">
                {stats?.total || 0}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Total Items
              </Typography>
            </Box>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <Box p={2} textAlign="center">
              <Typography variant="h4" color="warning.main">
                {stats?.pending || 0}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Pending
              </Typography>
            </Box>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <Box p={2} textAlign="center">
              <Typography variant="h4" color="info.main">
                {stats?.processing || 0}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Processing
              </Typography>
            </Box>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <Box p={2} textAlign="center">
              <Typography variant="h4" color="success.main">
                {stats?.completed || 0}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Completed
              </Typography>
            </Box>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2.4}>
          <Card>
            <Box p={2} textAlign="center">
              <Typography variant="h4" color="error.main">
                {stats?.failed || 0}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Failed
              </Typography>
            </Box>
          </Card>
        </Grid>
      </Grid>

      {/* Bulk Actions */}
      {selectedRows.length > 0 && (
        <Card sx={{ mb: 2, p: 2 }}>
          <Box display="flex" alignItems="center" gap={2}>
            <Typography variant="body2">
              {selectedRows.length} items selected
            </Typography>
            <Button
              size="small"
              startIcon={<RetryIcon />}
              onClick={handleBulkRetry}
              disabled={bulkMutation.isPending}
            >
              Retry Selected
            </Button>
            <Button
              size="small"
              startIcon={<DeleteIcon />}
              color="error"
              onClick={handleBulkDelete}
              disabled={bulkMutation.isPending}
            >
              Delete Selected
            </Button>
          </Box>
        </Card>
      )}

      {/* Queue Items DataGrid */}
      <Card>
        <Box height={600}>
          <DataGrid
            rows={items}
            columns={columns}
            loading={isLoading}
            checkboxSelection
            disableRowSelectionOnClick
            rowSelectionModel={selectedRows}
            onRowSelectionModelChange={setSelectedRows}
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

      {/* Clear Queue Confirmation */}
      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>Clear Queue</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to clear the entire queue? This will remove all pending,
            processing, and failed items. This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => clearMutation.mutate()}
            disabled={clearMutation.isPending}
          >
            Clear Queue
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default QueuePage;