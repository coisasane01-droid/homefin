import React from 'react';
import SosDevice from './pages/SosDevice';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';

import Layout from './components/Layout';
import NotificationModal from './components/NotificationModal';
import LoadingScreen from './components/LoadingScreen';

import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Bills from './pages/Bills';
import Shopping from './pages/Shopping';
import Goals from './pages/Goals';
import Assets from './pages/Assets';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Calendar from './pages/Calendar';
import Ranking from './pages/Ranking';
import Debts from './pages/Debts';
import Wallets from './pages/Wallets';
import LandingHomeFin from './pages/LandingHomeFin';
import PreConfiguracaoFamilia from './pages/PreConfiguracaoFamilia';
import Planos from './pages/Planos';
import MeusPlanos from './pages/MeusPlanos';
import Share from './pages/Share';
import Support from './pages/Support';
import SuperAdmin from './pages/SuperAdmin';
import AdminLogin from './pages/AdminLogin';
import AdminPanelGuard from './components/AdminPanelGuard';
import FamilySessionGuard from './components/FamilySessionGuard';
import Spreadsheets from './pages/Spreadsheets';
import InventoryAIStudio from './pages/InventoryAIStudio';
import { saasDb } from './services/saasDb';
import VirtualCards, { PublicVirtualCard } from './pages/VirtualCards';
import Connect from './pages/Connect';
import NfcLocator, { PublicNfcLocator } from './pages/NfcLocator';
import StartupSplash from './components/StartupSplash';

const MainApp: React.FC = () => {
  const [isLoading, setIsLoading] = React.useState(true);
  const [showStartupSplash, setShowStartupSplash] = React.useState(!window.location.hash.startsWith('#/sos-device'));

 React.useEffect(() => {
  const familyId = localStorage.getItem('homefin_current_family_id');
  const hashPath = window.location.hash.split('?')[0];

  if (
    familyId &&
    familyId !== 'v1' &&
    (hashPath === '' || hashPath === '#' || hashPath === '#/')
  ) {
    window.location.hash = `/login?family=${familyId}`;
  }

  // Mostra a tela imediatamente usando os dados locais.
  setIsLoading(false);

  // Sincroniza em segundo plano, sem bloquear a abertura do aplicativo.
  const syncInBackground = async () => {
    try {
      await saasDb.syncFromSupabase();
      window.dispatchEvent(new Event('homefin-saas-synced'));
    } catch (error) {
      console.error('Erro ao sincronizar dados SaaS:', error);
    }
  };

  void syncInBackground();
}, []);

  React.useEffect(() => {
    const skipSplashForSos = () => { if (window.location.hash.split('?')[0] === '#/sos-device') setShowStartupSplash(false); };
    window.addEventListener('hashchange', skipSplashForSos);
    skipSplashForSos();
    return () => window.removeEventListener('hashchange', skipSplashForSos);
  }, []);

  React.useEffect(() => {
    const skipSosSplash = () => {
      if (window.location.hash.startsWith('#/sos-device')) setShowStartupSplash(false);
    };
    window.addEventListener('hashchange', skipSosSplash);
    skipSosSplash();
    return () => window.removeEventListener('hashchange', skipSosSplash);
  }, []);

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (showStartupSplash && !window.location.hash.startsWith('#/sos-device')) {
    return <StartupSplash onComplete={() => setShowStartupSplash(false)} />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<LandingHomeFin />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/sos-device" element={<SosDevice />} />
        <Route path="/setup" element={<PreConfiguracaoFamilia />} />
        <Route path="/plans" element={<Planos />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/panel" element={<AdminPanelGuard />} />
        <Route element={<FamilySessionGuard />}>
        <Route path="/nfc-locator" element={<Layout><NfcLocator /></Layout>} />
        <Route path="/connect" element={<Layout><Connect /></Layout>} /><Route path="/convites" element={<Layout><VirtualCards invites /></Layout>} />
        <Route path="/family-protection" element={<Layout><NfcLocator protection /></Layout>} />
        <Route path="/pets" element={<Layout><VirtualCards pets /></Layout>} /><Route path="/virtual-cards" element={<Layout><VirtualCards /></Layout>} />
        <Route path="/support" element={<Layout><Support /></Layout>} />

        <Route
          path="/dashboard"
          element={
            <Layout>
              <Dashboard />
            </Layout>
          }
        />

        <Route
          path="/bills"
          element={
            <Layout>
              <Bills />
            </Layout>
          }
        />

        <Route
          path="/shopping"
          element={
            <Layout>
              <Shopping />
            </Layout>
          }
        />

        <Route
          path="/calendar"
          element={
            <Layout>
              <Calendar />
            </Layout>
          }
        />

        <Route
          path="/wallets"
          element={
            <Layout>
              <Wallets />
            </Layout>
          }
        />

        <Route
          path="/goals"
          element={
            <Layout>
              <Goals />
            </Layout>
          }
        />

        <Route
          path="/assets"
          element={
            <Layout>
              <Assets />
            </Layout>
          }
        />

        <Route
          path="/reports"
          element={
            <Layout>
              <Reports />
            </Layout>
          }
        />

        <Route
          path="/inventory"
          element={
            <Layout>
              <InventoryAIStudio />
            </Layout>
          }
        />

        <Route
          path="/spreadsheets"
          element={
            <Layout>
              <Spreadsheets />
            </Layout>
          }
        />

        <Route
          path="/ranking"
          element={
            <Layout>
              <Ranking />
            </Layout>
          }
        />

        <Route
          path="/debts"
          element={
            <Layout>
              <Debts />
            </Layout>
          }
        />

        <Route
          path="/settings"
          element={
            <Layout>
              <Settings />
            </Layout>
          }
        />

        <Route
          path="/my-plan"
          element={
            <Layout>
              <MeusPlanos />
            </Layout>
          }
        />

        <Route
          path="/share"
          element={
            <Layout>
              <Share />
            </Layout>
          }
        />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Sistema global de notificações */}
      <NotificationModal />
    </HashRouter>
  );
};

const App: React.FC = () => {
  const nfc = window.location.pathname.match(/^\/nfc\/([0-9a-f-]{36})\/?$/i);
  if(nfc) return <PublicNfcLocator token={nfc[1]} />;
  const match = window.location.pathname.match(/^\/c\/([a-z0-9-]+)\/?$/);
  if (match) return <HashRouter><PublicVirtualCard slugOverride={match[1]} /></HashRouter>;
  if (['meuslinkss.xyz','www.meuslinkss.xyz'].includes(window.location.hostname)) {
    const short = window.location.pathname.match(/^\/([a-z0-9][a-z0-9-]{2,39})\/?$/);
    if(short) return <HashRouter><PublicVirtualCard slugOverride={short[1]} /></HashRouter>;
    return <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center gap-4"><h1 className="text-3xl font-bold">Meus Links</h1><p>Cartões virtuais e etiquetas NFC.</p><a className="rounded-xl bg-sky-600 px-5 py-3" href="https://homefinapp.vercel.app/">Criar meu cartão</a></main>;
  }
  return <MainApp />;
};
export default App;