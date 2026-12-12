import './utils/console-warn-filters';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './i18n';
import '@mantine/core/styles.css';
import '@mantine/charts/styles.css';
import './styles/theme.css';
import { localStorageColorSchemeManager, MantineProvider } from '@mantine/core';
import App from './app/App';
import { COLOR_SCHEME_STORAGE_KEY, cssVariablesResolver, theme } from './lib/theme';

const colorSchemeManager = localStorageColorSchemeManager({ key: COLOR_SCHEME_STORAGE_KEY });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MantineProvider
      colorSchemeManager={colorSchemeManager}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="auto"
      theme={theme}
    >
      <App />
    </MantineProvider>
  </React.StrictMode>
);
