import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAiProvider } from '../../hooks/useAiProvider';
import { AdminPageHeader } from '../admin/AdminPageHeader';
import { ConfigCard } from '../storage/ConfigCard';

function AiConfigBody({ userId }: { userId: string | null }) {
  const { status, error } = useAiProvider(userId);

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Trợ lý AI" />
      <div className="max-w-xl">
        <ConfigCard title="Antigravity">
          {error ? <p role="alert" className="text-sm text-neg">{error}</p> : (
            <p role="status" className="text-sm text-ink">
              {!status ? 'Đang kiểm tra quyền truy cập…' : status.shared ? 'Toàn hệ thống' :
                status.provider === 'antigravity' ? 'Đã cấp quyền cho tài khoản hiện tại' : 'Tài khoản hiện tại chưa được cấp quyền'}
            </p>
          )}
        </ConfigCard>
      </div>
    </div>
  );
}

export function AiConfigView() {
  const { can, user } = useAuth();
  if (!can('ai.configure')) {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm text-ink">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>Chỉ Master Admin xem được cấu hình Trợ lý AI.</span>
      </div>
    );
  }
  return <AiConfigBody userId={user?.id ?? null} />;
}
