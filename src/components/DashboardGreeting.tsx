import { PersonalFelix } from './ai/PersonalFelix';
import './dashboardGreeting.css';

export function DashboardGreeting() {
  return (
    <div className="dashboard-greeting bg-panel px-4 py-4 md:px-6 print:hidden">
      <PersonalFelix />
    </div>
  );
}
