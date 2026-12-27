import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { StoreProvider, useStore } from './contexts/StoreContext';
import { PromotionProvider } from './contexts/PromotionContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { SplashScreen } from './components/brand/SplashScreen';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { SearchPage } from './pages/SearchPage';
import { AppDetailsPage } from './pages/AppDetailsPage';
import { OutboundRedirectPage } from './pages/OutboundRedirectPage';
import { AuthPage } from './pages/AuthPage';
import { AccountPage } from './pages/AccountPage';
import { PolicyPage } from './pages/PolicyPage';
import { DeveloperDashboardPage } from './pages/developer/DeveloperDashboardPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { ComparePage } from './pages/ComparePage';
import { CollectionsPage } from './pages/CollectionsPage';
import { TimelinePage } from './pages/TimelinePage';
import { FeatureRequestsPage } from './pages/FeatureRequestsPage';
import { DeveloperPortfolioPage } from './pages/DeveloperPortfolioPage';

function AppShell() {
  const { settings } = useStore();
  const { user } = useAuth();
  const { pathname } = useLocation();

  const isBypassedRoute = pathname.startsWith('/admin') || pathname.startsWith('/auth');
  if (settings.maintenanceMode && user?.role !== 'admin' && !isBypassedRoute) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="gold-rimmed-panel rounded-3xl p-8 sm:p-10 max-w-md w-full text-center space-y-4">
          <Wrench className="w-10 h-10 text-[#F4CF6A] mx-auto" />
          <h1 className="text-2xl font-semibold text-[#F7F7FA]">Stay Tuned!</h1>
          <p className="text-sm text-[#A8A8B3] leading-relaxed">
            {settings.announcementBanner?.trim() ||
              'MARUF APP STORE is temporarily paused for updates. Something amazing is coming shortly.'}
          </p>
          <Link to="/auth" className="gold-button inline-flex px-5 py-2.5 rounded-full text-xs font-semibold">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (pathname === '/admin' && user?.role === 'admin') {
    return (
      <ErrorBoundary variant="route" resetKey={pathname}>
        <AdminDashboardPage />
      </ErrorBoundary>
    );
  }

  const hideFooter =
    pathname === '/' ||
    pathname.startsWith('/explore') ||
    pathname.startsWith('/games') ||
    pathname === '/apps' ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/you') ||
    pathname.startsWith('/account');

  return (
    <div className="min-h-screen flex flex-col">
      <SplashScreen />
      <Navbar />
      <main className="flex-1 pb-20 md:pb-8">
        <ErrorBoundary variant="route" resetKey={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/games" element={<ExplorePage />} />
            <Route path="/apps" element={<ExplorePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/profile" element={<AccountPage />} />
            <Route path="/you" element={<AccountPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/apps/:slug" element={<AppDetailsPage />} />
            <Route path="/go/:slug" element={<OutboundRedirectPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/policy" element={<PolicyPage />} />
            <Route path="/privacy" element={<PolicyPage />} />
            <Route path="/developer" element={<DeveloperDashboardPage />} />
            <Route path="/developer/:uid" element={<DeveloperPortfolioPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/requests" element={<FeatureRequestsPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <StoreProvider>
                <PromotionProvider>
                  <AppShell />
                </PromotionProvider>
              </StoreProvider>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
