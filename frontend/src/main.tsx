import { createRoot } from 'react-dom/client';
import App from './App';
import { CargandoGlobal } from './comp';
import './styles.css';
import { aplicarTema } from './tema';

aplicarTema();

createRoot(document.getElementById('root')!).render(<><App /><CargandoGlobal /></>);
