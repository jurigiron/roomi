import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';
import { Isotipo } from './components/brand';
import { repository } from './repositories';
import { useApp } from './stores/appStore';
import App from './App';

function Boot() {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  useEffect(() => {
    repository.loadSeed().then((seed) => { useApp.getState().bootstrap(seed); setState('ready'); }).catch((e: Error) => { setError(e.message); setState('error'); });
  }, []);
  useEffect(() => {
    const sync = () => useApp.getState().initialized && useApp.getState().syncClock();
    const t = setInterval(sync, 30000);
    window.addEventListener('pagehide', sync);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && sync());
    return () => { clearInterval(t); window.removeEventListener('pagehide', sync); };
  }, []);
  if (state === 'error') return <div className="mx-auto max-w-md p-10 text-center"><h1 className="text-xl font-bold">No pudimos cargar los datos de demostración</h1><p className="mt-2 text-sm text-muted">{error}</p></div>;
  if (state === 'loading') return <div className="flex min-h-dvh items-center justify-center"><Isotipo size={56} className="animate-pulse" /></div>;
  return <BrowserRouter><App /></BrowserRouter>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Boot /></StrictMode>);
