import { Navigate, useLocation } from 'react-router';
import { useModules } from '../../context/ModulesContext';
import { legacyHubDestination } from '../../lib/workspaceNavigation';

export function LegacyHubRedirect() {
  const { allowed, disabledFeatures } = useModules();
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: legacyHubDestination(allowed, disabledFeatures), search, hash }} replace />;
}
