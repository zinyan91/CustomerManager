import './standalone.css';
import './components/reports/reports.css';
import { mountApp } from './mountApp';
import { ReportsApp } from './components/reports/ReportsApp';

document.title = 'Trung tâm điều hành · FelixHome';
mountApp(<ReportsApp />);
