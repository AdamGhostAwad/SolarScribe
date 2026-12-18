/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './fonts';
import './index.css';
import { installSpringVars } from './utils/springs';
import { installPressFeedback } from './utils/motion';
import { startChristmas } from './utils/christmas';

{
  const lang = /^ar/i.test(navigator.language) ? 'ar' : 'en';
  document.documentElement.lang = lang;
}
installSpringVars();
installPressFeedback();

createRoot(document.getElementById('root')!).render(<App />);
startChristmas();

(window as unknown as Record<string, string>).__solarscribe = 'by AdamGhostAwad · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46';
