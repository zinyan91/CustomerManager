import './standalone.css';
import { mountApp } from './mountApp';
import { ReportsApp } from './components/reports/ReportsApp';

document.title = 'Báo cáo · FelixHome';
mountApp(<ReportsApp />);
