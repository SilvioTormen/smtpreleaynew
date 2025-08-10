import React, { memo } from 'react';
import { TableRow, TableCell, Chip } from '@mui/material';

interface EmailRowProps {
  email: {
    id: string;
    messageId: string;
    from: string;
    to: string[];
    subject: string;
    status: string;
    queuedAt: string;
    size: number;
  };
  onSelect: (id: string) => void;
  isSelected: boolean;
}

const EmailRow = memo<EmailRowProps>(({ email, onSelect, isSelected }) => {
  const handleClick = () => onSelect(email.id);
  
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + 'KB';
    return Math.round(bytes / (1024 * 1024)) + 'MB';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered': return 'success';
      case 'processing': return 'info';
      case 'queued': return 'warning';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  return (
    <TableRow 
      hover 
      selected={isSelected} 
      onClick={handleClick}
      sx={{ cursor: 'pointer' }}
    >
      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
        {email.messageId.substring(0, 12)}...
      </TableCell>
      <TableCell>{email.from}</TableCell>
      <TableCell>{email.to.join(', ')}</TableCell>
      <TableCell>{email.subject}</TableCell>
      <TableCell>
        <Chip
          label={email.status}
          color={getStatusColor(email.status) as any}
          size="small"
          variant="outlined"
        />
      </TableCell>
      <TableCell>{formatSize(email.size)}</TableCell>
      <TableCell>{new Date(email.queuedAt).toLocaleString()}</TableCell>
    </TableRow>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.email.id === nextProps.email.id &&
    prevProps.email.status === nextProps.email.status &&
    prevProps.isSelected === nextProps.isSelected
  );
});

export default EmailRow;
ENDFILE < /dev/null
