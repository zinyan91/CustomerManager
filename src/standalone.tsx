import './standalone.css';
import { mountApp } from './mountApp';
import { SidebarCollapseProvider } from './context/SidebarCollapseContext';
import { StandaloneApp } from './components/StandaloneApp';

mountApp(<SidebarCollapseProvider><StandaloneApp /></SidebarCollapseProvider>);
