import { useAuth } from '../../context/AuthContext';
import { useOptionalModules } from '../../context/ModulesContext';
import { useFelixGreeting } from '../../hooks/useFelixGreeting';
import { AccountGreeting } from '../AccountGreeting';

export function PersonalFelix() {
  const modules = useOptionalModules();
  if (!modules?.ready || modules.error) return null;
  return <SignedInGreeting />;
}

function SignedInGreeting() {
  const { user, fullName } = useAuth();
  const { greeting } = useFelixGreeting();
  return user ? <AccountGreeting greeting={greeting} fullName={fullName} /> : null;
}
