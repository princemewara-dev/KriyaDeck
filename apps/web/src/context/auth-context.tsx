'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile, WorkspaceSummary } from '@autopilot/shared';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  isLoading: boolean;
  login: (token: string, user: UserProfile, workspaces: WorkspaceSummary[]) => void;
  logout: () => void;
  switchWorkspace: (workspaceId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Restore session from localStorage if available
    try {
      const storedToken = localStorage.getItem('autopilot_token');
      const storedUser = localStorage.getItem('autopilot_user');
      const storedWorkspaces = localStorage.getItem('autopilot_workspaces');
      const storedActiveWs = localStorage.getItem('autopilot_active_ws');

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        const parsedWorkspaces = storedWorkspaces ? JSON.parse(storedWorkspaces) : [];
        setWorkspaces(parsedWorkspaces);

        if (storedActiveWs) {
          const current = parsedWorkspaces.find((w: WorkspaceSummary) => w.id === storedActiveWs);
          setActiveWorkspace(current || parsedWorkspaces[0] || null);
        } else {
          setActiveWorkspace(parsedWorkspaces[0] || null);
        }
      } else {
        // Local preview profile so users can explore workflows and Testing Lab before signing in
        const localUser: UserProfile = {
          id: 'local-preview-user',
          email: 'local@autopilot.ai',
          name: 'Local User',
          createdAt: new Date().toISOString(),
        };
        const localWorkspace: WorkspaceSummary = {
          id: 'default-workspace',
          name: 'My Workspace',
          slug: 'default-workspace',
          role: 'OWNER',
          isDefault: true,
        };
        setUser(localUser);
        setWorkspaces([localWorkspace]);
        setActiveWorkspace(localWorkspace);
      }
    } catch (e) {
      console.warn('Session restoration error', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = (newToken: string, newUser: UserProfile, newWorkspaces: WorkspaceSummary[]) => {
    setToken(newToken);
    setUser(newUser);
    setWorkspaces(newWorkspaces);
    setActiveWorkspace(newWorkspaces[0] || null);

    localStorage.setItem('autopilot_token', newToken);
    localStorage.setItem('autopilot_user', JSON.stringify(newUser));
    localStorage.setItem('autopilot_workspaces', JSON.stringify(newWorkspaces));
    if (newWorkspaces[0]) {
      localStorage.setItem('autopilot_active_ws', newWorkspaces[0].id);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
    localStorage.removeItem('autopilot_token');
    localStorage.removeItem('autopilot_user');
    localStorage.removeItem('autopilot_workspaces');
    localStorage.removeItem('autopilot_active_ws');
  };

  const switchWorkspace = (workspaceId: string) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target) {
      setActiveWorkspace(target);
      localStorage.setItem('autopilot_active_ws', target.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        workspaces,
        activeWorkspace,
        isLoading,
        login,
        logout,
        switchWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
