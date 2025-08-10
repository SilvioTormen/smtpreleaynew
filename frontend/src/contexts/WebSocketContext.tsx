import React, { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { enqueueSnackbar } from 'notistack';
import { useAuth } from './AuthContext';

interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: string;
}

interface WebSocketContextType {
  lastMessage: WebSocketMessage | null;
  isConnected: boolean;
  sendMessage: (message: any) => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export const useWebSocket = (): WebSocketContextType => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
};

interface WebSocketProviderProps {
  children: ReactNode;
}

export const WebSocketProvider: React.FC<WebSocketProviderProps> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    // Initialize socket connection
    const socket = io('/', {
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      enqueueSnackbar('Real-time connection established', { variant: 'success' });
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
      enqueueSnackbar('Real-time connection lost', { variant: 'warning' });
    });

    socket.on('error', (error) => {
      console.error('WebSocket error:', error);
      enqueueSnackbar('Connection error', { variant: 'error' });
    });

    // Handle incoming messages
    socket.on('message', (message: WebSocketMessage) => {
      setLastMessage(message);
    });

    // Handle specific event types
    socket.on('stats:update', (data) => {
      setLastMessage({
        type: 'stats:update',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('devices:update', (data) => {
      setLastMessage({
        type: 'devices:update',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('queue:update', (data) => {
      setLastMessage({
        type: 'queue:update',
        data,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('email:sent', (data) => {
      setLastMessage({
        type: 'email:sent',
        data,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar('Email sent successfully', { variant: 'success' });
    });

    socket.on('email:failed', (data) => {
      setLastMessage({
        type: 'email:failed',
        data,
        timestamp: new Date().toISOString(),
      });
      enqueueSnackbar('Email delivery failed', { variant: 'error' });
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated]);

  const sendMessage = (message: any) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('message', message);
    } else {
      console.warn('WebSocket is not connected');
    }
  };

  const value: WebSocketContextType = {
    lastMessage,
    isConnected,
    sendMessage,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
};