import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enqueueSnackbar } from 'notistack';
import { apiClient } from '@/services';
import { UserProfile, LoginRequest, LoginResponse } from '@/types';

interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  requiresMFA: boolean;
  mfaMethods: Array<'totp' | 'fido2'>;
}

interface AuthContextType extends AuthState {
  login: (credentials: LoginRequest) => Promise<LoginResponse>;
  logout: () => Promise<void>;
  refreshAuth: () => void;
}

type AuthAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_USER'; payload: UserProfile | null }
  | { type: 'SET_MFA_REQUIRED'; payload: { requiresMFA: boolean; mfaMethods: Array<'totp' | 'fido2'> } }
  | { type: 'LOGOUT' };

const initialState: AuthState = {
  user: null,
  isLoading: true,
  isAuthenticated: false,
  requiresMFA: false,
  mfaMethods: [],
};

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_USER':
      return {
        ...state,
        user: action.payload,
        isAuthenticated: !!action.payload,
        isLoading: false,
        requiresMFA: false,
        mfaMethods: [],
      };
    case 'SET_MFA_REQUIRED':
      return {
        ...state,
        requiresMFA: action.payload.requiresMFA,
        mfaMethods: action.payload.mfaMethods,
        isLoading: false,
      };
    case 'LOGOUT':
      return {
        ...initialState,
        isLoading: false,
      };
    default:
      return state;
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const queryClient = useQueryClient();

  // Check session on mount
  const { data: sessionData, isError: sessionError } = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: apiClient.checkSession,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  useEffect(() => {
    if (sessionData?.success && sessionData.data?.user) {
      dispatch({ type: 'SET_USER', payload: sessionData.data.user });
    } else if (sessionError) {
      dispatch({ type: 'LOGOUT' });
    }
  }, [sessionData, sessionError]);

  const loginMutation = useMutation({
    mutationFn: apiClient.login,
    onSuccess: (response) => {
      if ('user' in response && response.success) {
        dispatch({ type: 'SET_USER', payload: response.user });
        queryClient.invalidateQueries({ queryKey: ['auth'] });
        enqueueSnackbar('Login successful', { variant: 'success' });
      } else if ('requiresTwoFactor' in response) {
        dispatch({
          type: 'SET_MFA_REQUIRED',
          payload: {
            requiresMFA: response.requiresTwoFactor,
            mfaMethods: response.mfaMethods,
          },
        });
      }
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Login failed';
      enqueueSnackbar(message, { variant: 'error' });
      dispatch({ type: 'SET_LOADING', payload: false });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: apiClient.logout,
    onSuccess: () => {
      dispatch({ type: 'LOGOUT' });
      queryClient.clear();
      enqueueSnackbar('Logged out successfully', { variant: 'info' });
    },
    onError: () => {
      // Force logout even if API call fails
      dispatch({ type: 'LOGOUT' });
      queryClient.clear();
    },
  });

  const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
    dispatch({ type: 'SET_LOADING', payload: true });
    return loginMutation.mutateAsync(credentials);
  };

  const logout = async (): Promise<void> => {
    await logoutMutation.mutateAsync();
  };

  const refreshAuth = () => {
    queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
  };

  const contextValue: AuthContextType = {
    ...state,
    login,
    logout,
    refreshAuth,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};