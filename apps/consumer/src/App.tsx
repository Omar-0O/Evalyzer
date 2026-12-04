import { useState } from 'react';
import { Switch, Route } from 'wouter';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from './lib/queryClient';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import HomeDashboard from './pages/HomeDashboard';
import WelcomePage from './pages/WelcomePage';
import GenderSelection from './pages/GenderSelection';
import SkincareWizard from './pages/SkincareWizard';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import BoothSyncPage from './pages/BoothSyncPage';
import ProfilePage from './pages/ProfilePage';
import AuthPage from './pages/AuthPage';
import PharmacyStandPage from './pages/PharmacyStandPage';
import NotFound from './pages/not-found';

function ConsultFlow() {
  const [stage, setStage] = useState<'welcome' | 'gender' | 'wizard'>('welcome');

  if (stage === 'welcome') {
    return <WelcomePage onNext={() => setStage('gender')} />;
  }
  if (stage === 'gender') {
    return <GenderSelection onSelect={() => setStage('wizard')} />;
  }
  return <SkincareWizard />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <Toaster position="top-center" richColors />
        <Switch>
          {/* Public Pharmacy Kiosk Host Routes — ZERO AppBar, Unique Link per Pharmacy Branch */}
          <Route path="/kiosk" component={PharmacyStandPage} />
          <Route path="/kiosk/:pharmacyCode" component={PharmacyStandPage} />
          <Route path="/pharmacy" component={PharmacyStandPage} />
          <Route path="/pharmacy/:pharmacyCode" component={PharmacyStandPage} />
          <Route path="/pharmacy-booth" component={PharmacyStandPage} />

          {/* Main Consumer Experience */}
          <Route>
            <AppShell>
              <Switch>
                <Route path="/" component={HomeDashboard} />
                <Route path="/consult" component={ConsultFlow} />
                <Route path="/shop" component={ShopPage} />
                <Route path="/product/:id" component={ProductDetailPage} />
                <Route path="/booth-sync" component={BoothSyncPage} />
                <Route path="/auth" component={AuthPage} />
                <Route path="/login" component={AuthPage} />
                <Route path="/profile">
                  <ProtectedRoute allowedRoles={['CONSUMER', 'ADMIN']}>
                    <ProfilePage />
                  </ProtectedRoute>
                </Route>
                <Route component={NotFound} />
              </Switch>
            </AppShell>
          </Route>
        </Switch>
      </AppProvider>
    </QueryClientProvider>
  );
}
