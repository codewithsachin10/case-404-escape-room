import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { EventProvider } from './services/syncClient.js';
import { ScreenShareProvider } from './contexts/ScreenShareContext.js';
import { Navbar } from './components/Navbar.js';
import { BroadcastBanner } from './components/BroadcastBanner.js';
import { FullscreenGuard } from './components/FullscreenGuard.js';
import { LandingPortal } from './pages/LandingPortal.js';

export const preloadStudentLogin = () => import('./pages/StudentLogin.js');
export const preloadRulesPage = () => import('./pages/RulesPage.js');
export const preloadWorkbench = () => import('./pages/Workbench.js');
export const preloadLeaderboard = () => import('./pages/Leaderboard.js');
export const preloadAdminConsole = () => import('./pages/AdminConsole.js');
export const preloadDebrief = () => import('./pages/Debrief.js');

const StudentLogin = lazy(() =>
  preloadStudentLogin().then((m) => ({ default: m.StudentLogin }))
);
const RulesPage = lazy(() =>
  preloadRulesPage().then((m) => ({ default: m.RulesPage }))
);
const Workbench = lazy(() =>
  preloadWorkbench().then((m) => ({ default: m.Workbench }))
);
const Leaderboard = lazy(() =>
  preloadLeaderboard().then((m) => ({ default: m.Leaderboard }))
);
const AdminConsole = lazy(() =>
  preloadAdminConsole().then((m) => ({ default: m.AdminConsole }))
);
const Debrief = lazy(() =>
  preloadDebrief().then((m) => ({ default: m.Debrief }))
);

function RouteFallback() {
  return (
    <div className="corkboard-grid flex min-h-[60vh] items-center justify-center">
      <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-[#141923] px-5 py-3 font-mono text-xs text-amber-300">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        <span>DECRYPTING CRIME LAB MODULE...</span>
      </div>
    </div>
  );
}

function AnimatedRoutes() {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="page-enter flex-1 flex flex-col">
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<LandingPortal />} />
          <Route path="/login" element={<StudentLogin />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/play" element={<Workbench />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/admin" element={<AdminConsole />} />
          <Route path="/debrief" element={<Debrief />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <EventProvider>
        <ScreenShareProvider>
          <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
            <Navbar />
            <BroadcastBanner />
            <main className="flex-1 flex flex-col">
              <AnimatedRoutes />
            </main>
            <FullscreenGuard />
          </div>
        </ScreenShareProvider>
      </EventProvider>
    </BrowserRouter>
  );
}

export default App;
