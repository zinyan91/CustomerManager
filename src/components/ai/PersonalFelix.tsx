import { useAuth } from '../../context/AuthContext';
import { useOptionalModules } from '../../context/ModulesContext';
import { useFelixGreeting } from '../../hooks/useFelixGreeting';
import { FelixAiAvatar } from './FelixAiAvatar';

export function PersonalFelix({ dashboard = false }: { dashboard?: boolean }) {
  const modules = useOptionalModules();
  if (!modules?.ready || modules.error) return null;
  return <AccountGreeting dashboard={dashboard} />;
}

function AccountGreeting({ dashboard }: { dashboard: boolean }) {
  const { user, fullName } = useAuth();
  const { greeting } = useFelixGreeting();
  if (!user) return null;
  const name = fullName?.trim();
  const hello = !name ? greeting : greeting === 'Chào bạn' ? 'Chào ' + name : greeting + ', ' + name;
  return <p className="flex min-w-0 items-center gap-2 px-4 py-2 text-sm font-medium text-ink print:hidden">
    {dashboard && <FelixAiAvatar size="sm" showGlow={false} />}
    <span className="break-words">{hello}!</span>
  </p>;
}
