import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from './providers.jsx';
import { AppRouter } from './router.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </BrowserRouter>
  );
}
