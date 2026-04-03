import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import Dashboard from '@/pages/Dashboard';
import Analysis from '@/pages/Analysis';
import Alerts from '@/pages/Alerts';
import DataManagement from '@/pages/DataManagement';
import Settings from '@/pages/Settings';
import Documentation from '@/pages/Documentation';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="analysis" element={<Analysis />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="data" element={<DataManagement />} />
          <Route path="settings" element={<Settings />} />
          <Route path="docs" element={<Documentation />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
