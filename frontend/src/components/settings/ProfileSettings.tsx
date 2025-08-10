import React from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Avatar,
  Chip,
  Grid,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  Person as PersonIcon,
  Badge as BadgeIcon,
  Schedule as ScheduleIcon,
  Security as SecurityIcon,
} from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';

const ProfileSettings: React.FC = () => {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'error';
      case 'operator': return 'warning'; 
      case 'viewer': return 'info';
      default: return 'default';
    }
  };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={3}>
        <PersonIcon />
        <Typography variant="h5">Profile</Typography>
      </Box>

      <Grid container spacing={3}>
        {/* User Info Card */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" gap={2} mb={3}>
                <Avatar
                  sx={{
                    width: 80,
                    height: 80,
                    bgcolor: 'primary.main',
                    fontSize: '2rem',
                  }}
                >
                  {user.username.charAt(0).toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="h5" gutterBottom>
                    {user.username}
                  </Typography>
                  <Chip
                    label={user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                    color={getRoleColor(user.role) as any}
                    icon={<BadgeIcon />}
                  />
                </Box>
              </Box>

              <Divider sx={{ mb: 2 }} />

              <List dense>
                <ListItem>
                  <ListItemText 
                    primary="User ID" 
                    secondary={user.id}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary="Email" 
                    secondary={user.email || 'Not configured'}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText 
                    primary="Role" 
                    secondary={user.role}
                  />
                </ListItem>
              </List>
            </CardContent>
          </Card>
        </Grid>

        {/* Security Card */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" gap={1} mb={2}>
                <SecurityIcon />
                <Typography variant="h6">Security</Typography>
              </Box>

              <List dense>
                <ListItem>
                  <ListItemText 
                    primary="Two-Factor Authentication" 
                    secondary={
                      <Chip
                        label={user.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                        color={user.twoFactorEnabled ? 'success' : 'default'}
                        size="small"
                        variant={user.twoFactorEnabled ? 'filled' : 'outlined'}
                      />
                    }
                  />
                </ListItem>
              </List>
            </CardContent>
          </Card>
        </Grid>

        {/* Permissions Card */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Permissions
              </Typography>
              
              {user.permissions && user.permissions.length > 0 ? (
                <Box display="flex" flexWrap="wrap" gap={1}>
                  {user.permissions.map((permission, index) => (
                    <Chip
                      key={index}
                      label={permission}
                      variant="outlined"
                      size="small"
                    />
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary">
                  No specific permissions configured. Access is based on role.
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Account Activity */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" gap={1} mb={2}>
                <ScheduleIcon />
                <Typography variant="h6">Account Activity</Typography>
              </Box>
              
              <Typography variant="body2" color="text.secondary">
                Account activity tracking is not yet implemented in this version.
                Future updates will include login history, session management,
                and security audit logs.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ProfileSettings;