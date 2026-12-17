import '../../src/standalone.css';
import { createRoot } from 'react-dom/client';
import { BusinessResultPreview } from '../../src/components/reports/BusinessResultPreview';

if (import.meta.env.DEV) createRoot(document.getElementById('root')!).render(<BusinessResultPreview />);
