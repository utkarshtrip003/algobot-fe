import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import Login           from "@/pages/Login";
import Landing         from "@/pages/Landing";
import Onboarding      from "@/pages/Onboarding";
import Dashboard       from "@/pages/Dashboard";
import ChartPage       from "@/pages/Chart";
import StrategiesPage  from "@/pages/Strategies";
import StrategyBuilder from "@/pages/StrategyBuilder";
import AlertsPage      from "@/pages/Alerts";
import MarketIntelligence    from "@/pages/MarketIntelligence";
import { Layout }            from "@/components/Layout";

function ProtectedRoutes() {
  const session = useAuthStore((s) => s.session);
  const loading = useAuthStore((s) => s.loading);
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => init(), []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Landing />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/dashboard"         element={<ErrorBoundary><Dashboard /></ErrorBoundary>} />
            <Route path="/onboarding"        element={<ErrorBoundary><Onboarding /></ErrorBoundary>} />
            <Route path="/portfolio"         element={<Navigate to="/dashboard" replace />} />
            <Route path="/chart"             element={<ErrorBoundary><ChartPage /></ErrorBoundary>} />
            <Route path="/strategies"        element={<ErrorBoundary><StrategiesPage /></ErrorBoundary>} />
            <Route path="/strategies/new"    element={<ErrorBoundary><StrategyBuilder /></ErrorBoundary>} />
            <Route path="/strategies/:id"    element={<ErrorBoundary><StrategyBuilder /></ErrorBoundary>} />
            <Route path="/alerts"            element={<ErrorBoundary><AlertsPage /></ErrorBoundary>} />
            <Route path="/intel"             element={<ErrorBoundary><MarketIntelligence /></ErrorBoundary>} />
            <Route path="/library"           element={<Navigate to="/strategies" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
