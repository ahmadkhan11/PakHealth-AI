import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/css/globals.css';
import App from './App.tsx';
import Spinner from './views/spinner/Spinner.tsx';
import { ThemeProvider } from './context/shadcntheme/ThemeContext.tsx';
import { PakHealthProvider } from './context/pakhealth/PakHealthProvider.tsx';
import { Toaster } from './components/ui/sonner.tsx';

async function deferRender() {
  const { worker } = await import('./api/mocks/browser.ts');
  return worker.start({
    onUnhandledRequest: 'bypass',
  });
}

deferRender().then(() => {
  createRoot(document.getElementById('root')!).render(
    <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
      <PakHealthProvider>
        <Suspense fallback={<Spinner />}>
          <App />
        </Suspense>
        <Toaster />
      </PakHealthProvider>
    </ThemeProvider>,
  );
});
