import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Tab,
  Tabs,
  Alert,
} from '@mui/material';
import {
  Security as SecurityIcon,
  People as UsersIcon,
  NetworkCheck as NetworkIcon,
  Person as ProfileIcon,
} from '@mui/icons-material';
import { useAuth } from '@/contexts/AuthContext';
import IPWhitelistSettings from '@/components/settings/IPWhitelistSettings';
import SecuritySettings from '@/components/settings/SecuritySettings';
import UserManagementSettings from '@/components/settings/UserManagementSettings';
import ProfileSettings from '@/components/settings/ProfileSettings';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index, ...other }) => {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`settings-tabpanel-${index}`}
      aria-labelledby={`settings-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
};

const SettingsPage: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const { user } = useAuth();
  
  const isAdmin = user?.role === 'admin';

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const tabs = [
    { label: 'Profile', icon: <ProfileIcon />, component: ProfileSettings },
    { label: 'Security', icon: <SecurityIcon />, component: SecuritySettings },
    ...(isAdmin ? [
      { label: 'IP Whitelist', icon: <NetworkIcon />, component: IPWhitelistSettings },
      { label: 'Users', icon: <UsersIcon />, component: UserManagementSettings },
    ] : []),
  ];

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Settings
      </Typography>

      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            aria-label="settings tabs"
            variant="scrollable"
            scrollButtons="auto"
          >
            {tabs.map((tab, index) => (
              <Tab
                key={index}
                icon={tab.icon}
                label={tab.label}
                iconPosition="start"
                id={`settings-tab-${index}`}
                aria-controls={`settings-tabpanel-${index}`}
              />
            ))}
          </Tabs>
        </Box>

        <CardContent sx={{ p: 3 }}>
          {tabs.map((tab, index) => (
            <TabPanel key={index} value={tabValue} index={index}>
              <tab.component />
            </TabPanel>
          ))}
        </CardContent>
      </Card>
    </Box>
  );
};

export default SettingsPage;