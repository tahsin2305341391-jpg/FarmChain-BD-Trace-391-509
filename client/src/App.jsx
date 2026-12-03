import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import { GuestOnly, RequireAuth, RequireRole } from './routes/ProtectedRoute';
import LandingPage from './pages/public/LandingPage';
import AboutPage from './pages/public/AboutPage';
import HowItWorksPage from './pages/public/HowItWorksPage';
import TracePage from './pages/public/TracePage';
import NotFoundPage from './pages/public/NotFoundPage';
import CreditsPage from './pages/public/CreditsPage';
import { LoginPage, RegisterPage } from './pages/public/AuthPages';
import DashboardPage from './pages/app/DashboardPage';
import ProfilePage from './pages/app/ProfilePage';
import BatchDetailPage from './pages/app/BatchDetailPage';
import TransfersPage from './pages/app/TransfersPage';
import { AdminBatchesPage, FarmerBatchesPage, HistoryPage } from './pages/app/BatchListPage';
import ProductsPage from './pages/farmer/ProductsPage';
import NewBatchPage from './pages/farmer/NewBatchPage';
import {
  AvailabilityPage, InventoryPage, MovementsPage, QrCodesPage,
} from './pages/distributor/HandlerPages';
import {
  AdminProductsPage, AuditLogsPage, IntegrityPage, UsersPage,
} from './pages/admin/AdminPages';
import { useAuth } from './context/AuthContext';
import { PageLoader } from './components/ui';

// The QR scanner (html5-qrcode) is large, so it is loaded only when needed.
const ScanPage = lazy(() => import('./pages/public/ScanPage'));

const FARMER = ['FARMER'];
const DISTRIBUTOR = ['DISTRIBUTOR'];
const RETAILER = ['RETAILER'];
const HANDLERS = ['DISTRIBUTOR', 'RETAILER'];
const SENDERS = ['FARMER', 'DISTRIBUTOR'];
const PARTICIPANTS = ['FARMER', 'DISTRIBUTOR', 'RETAILER'];
const ADMIN = ['ADMIN'];

/** /app/batches is the farmer's batch management or the admin's monitoring view. */
function BatchesRoute() {
  const { user } = useAuth();
  if (user.role === 'ADMIN') return <AdminBatchesPage />;
  if (user.role === 'FARMER') return <FarmerBatchesPage />;
  return <InventoryPage />;
}

export default function App() {
  return (
    <Routes>
      {/* Public pages - no login required */}
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="scan" element={<Suspense fallback={<PageLoader />}><ScanPage /></Suspense>} />
        <Route path="trace/:traceId" element={<TracePage />} />
        <Route path="credits" element={<CreditsPage />} />
      </Route>
      <Route path="login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="register" element={<GuestOnly><RegisterPage /></GuestOnly>} />

      {/* Authenticated application */}
      <Route path="app" element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="forbidden" element={<NotFoundPage forbidden />} />

          <Route path="batches" element={<BatchesRoute />} />
          <Route path="batches/new" element={<RequireRole roles={FARMER}><NewBatchPage /></RequireRole>} />
          <Route path="batches/:id" element={<BatchDetailPage />} />
          <Route path="products" element={<RequireRole roles={FARMER}><ProductsPage /></RequireRole>} />

          <Route path="transfers/incoming" element={<RequireRole roles={HANDLERS}><TransfersPage key="incoming" view="incoming" /></RequireRole>} />
          <Route path="transfers/outgoing" element={<RequireRole roles={SENDERS}><TransfersPage key="outgoing" view="outgoing" /></RequireRole>} />
          <Route path="transfers/history" element={<RequireRole roles={PARTICIPANTS}><TransfersPage key="history" view="history" /></RequireRole>} />
          <Route path="transfers/all" element={<RequireRole roles={ADMIN}><TransfersPage key="all" view="all" /></RequireRole>} />

          <Route path="inventory" element={<RequireRole roles={HANDLERS}><InventoryPage /></RequireRole>} />
          <Route path="history" element={<RequireRole roles={HANDLERS}><HistoryPage /></RequireRole>} />
          <Route path="movements" element={<RequireRole roles={DISTRIBUTOR}><MovementsPage /></RequireRole>} />
          <Route path="availability" element={<RequireRole roles={RETAILER}><AvailabilityPage /></RequireRole>} />
          <Route path="qr-codes" element={<RequireRole roles={RETAILER}><QrCodesPage /></RequireRole>} />

          <Route path="admin/users" element={<RequireRole roles={ADMIN}><UsersPage /></RequireRole>} />
          <Route path="admin/products" element={<RequireRole roles={ADMIN}><AdminProductsPage /></RequireRole>} />
          <Route path="admin/audit-logs" element={<RequireRole roles={ADMIN}><AuditLogsPage /></RequireRole>} />
          <Route path="admin/integrity" element={<RequireRole roles={ADMIN}><IntegrityPage /></RequireRole>} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
