import { createContext, useContext } from 'react';
import { SCOPE_ALL, type ManagedUserItem, type OwnerScope } from '../lib/ownerScope';

export type { ManagedUserItem };

export interface UserScopeContextType {
  managedUsers: ManagedUserItem[];
  /** Id phạm vi hiệu lực: 'all', 'unassigned' hoặc UUID tài khoản. */
  selectedUserId: string;
  setSelectedUserId: (id: string) => void;
  selectedUser: ManagedUserItem | null;
  ownerScope: OwnerScope;
  /** Đổi giá trị khi phạm vi đổi; dùng làm key để remount vùng nội dung. */
  scopeKey: string;
  /** Đã biết vai trò và phạm vi; các màn dữ liệu mới được phép nạp. */
  ready: boolean;
  loading: boolean;
  error: string | null;
  refreshUsers: () => Promise<void>;
}

export const UserScopeContext = createContext<UserScopeContextType | undefined>(undefined);

const FALLBACK: UserScopeContextType = {
  managedUsers: [],
  selectedUserId: SCOPE_ALL,
  setSelectedUserId: () => {},
  selectedUser: null,
  ownerScope: { kind: 'all' },
  scopeKey: SCOPE_ALL,
  ready: true,
  loading: false,
  error: null,
  refreshUsers: async () => {},
};

export function useUserScope(): UserScopeContextType {
  return useContext(UserScopeContext) ?? FALLBACK;
}
