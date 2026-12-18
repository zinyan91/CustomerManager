import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { type AppRole, type Capability } from '../lib/permissions';

export type { AppRole };

export interface AuthContextType {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  fullName: string | null;
  isMasterAdmin: boolean;
  isUserAdmin: boolean;
  isAdmin: boolean;
  isUser: boolean;
  can: (capability: Capability) => boolean;
  /** Đã đăng nhập nhưng chưa tra xong vai trò; các màn dữ liệu chưa nên nạp. */
  roleLoading: boolean;

  loading: boolean;
  signIn: (usernameOrEmail: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
