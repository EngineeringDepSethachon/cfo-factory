import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './ui/tokens/tokens.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PlantSummaryScreen } from './ui/features/plant-summary/PlantSummaryScreen.tsx';
import { AppStoreProvider } from './ui/state/AppStore.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppStoreProvider>
      <PlantSummaryScreen />
    </AppStoreProvider>
  </StrictMode>,
);
