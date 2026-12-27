import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installErrorDiagnostics} from './utils/errorDiagnostics';

installErrorDiagnostics();

createRoot(document.getElementById('root')!).render(<App />);
