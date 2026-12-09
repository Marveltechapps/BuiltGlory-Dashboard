import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminLayout } from '../../layouts/AdminLayout/AdminLayout';
import { LoginPage } from '../../modules/auth/pages/LoginPage';
import { OverviewPage } from '../../modules/overview/pages/OverviewPage';
import { PROPERTY_TAB } from '../../modules/properties/constants';
import { USER_TAB } from '../../modules/users/constants';
import { ACQ_TAB, SALES_TAB } from '../../constants/pipeline';
import { EntryRedirect, PublicOnly, RequireAuth, RootLayout } from './guards';

/* Feature screens load on demand (one chunk per module). */
const BuyEnquiriesPage = lazy(() => import('../../modules/enquiries/pages/BuyEnquiriesPage').then((m) => ({ default: m.BuyEnquiriesPage })));
const SellRequestsPage = lazy(() => import('../../modules/enquiries/pages/SellRequestsPage').then((m) => ({ default: m.SellRequestsPage })));
const VisitsPage = lazy(() => import('../../modules/enquiries/pages/VisitsPage').then((m) => ({ default: m.VisitsPage })));
const CallbacksPage = lazy(() => import('../../modules/enquiries/pages/CallbacksPage').then((m) => ({ default: m.CallbacksPage })));
const InteriorLeadsPage = lazy(() => import('../../modules/enquiries/pages/InteriorLeadsPage').then((m) => ({ default: m.InteriorLeadsPage })));
const ChatPage = lazy(() => import('../../modules/enquiries/pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const EnquiryDetailPage = lazy(() => import('../../modules/enquiries/pages/EnquiryDetailPage').then((m) => ({ default: m.EnquiryDetailPage })));
const SellRequestDetailPage = lazy(() => import('../../modules/enquiries/pages/SellRequestDetailPage').then((m) => ({ default: m.SellRequestDetailPage })));
const InteriorLeadDetailPage = lazy(() => import('../../modules/enquiries/pages/InteriorLeadDetailPage').then((m) => ({ default: m.InteriorLeadDetailPage })));
const VisitDetailPage = lazy(() => import('../../modules/enquiries/pages/VisitDetailPage').then((m) => ({ default: m.VisitDetailPage })));
const CallbackDetailPage = lazy(() => import('../../modules/enquiries/pages/CallbackDetailPage').then((m) => ({ default: m.CallbackDetailPage })));
const AcquisitionPipelinePage = lazy(() => import('../../modules/acquisition/pages/AcquisitionPipelinePage').then((m) => ({ default: m.AcquisitionPipelinePage })));
const SalesPipelinePage = lazy(() => import('../../modules/sales/pages/SalesPipelinePage').then((m) => ({ default: m.SalesPipelinePage })));
const AcquisitionDetailPage = lazy(() => import('../../modules/acquisition/pages/AcquisitionDetailPage').then((m) => ({ default: m.AcquisitionDetailPage })));
const SalesDealDetailPage = lazy(() => import('../../modules/sales/pages/SalesDealDetailPage').then((m) => ({ default: m.SalesDealDetailPage })));
const PropertiesPage = lazy(() => import('../../modules/properties/pages/PropertiesPage').then((m) => ({ default: m.PropertiesPage })));
const PropertyDetailPage = lazy(() => import('../../modules/properties/pages/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const UsersPage = lazy(() => import('../../modules/users/pages/UsersPage').then((m) => ({ default: m.UsersPage })));
const UserDetailPage = lazy(() => import('../../modules/users/pages/UserDetailPage').then((m) => ({ default: m.UserDetailPage })));
const ReportsPage = lazy(() => import('../../modules/reports/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const ToolsPage = lazy(() => import('../../modules/tools/pages/ToolsPage').then((m) => ({ default: m.ToolsPage })));
const PushNotificationsPage = lazy(() => import('../../modules/tools/pages/PushNotificationsPage').then((m) => ({ default: m.PushNotificationsPage })));
const AdminPage = lazy(() => import('../../modules/admin/pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const SupportTicketDetailPage = lazy(() => import('../../modules/admin/pages/SupportTicketDetailPage').then((m) => ({ default: m.SupportTicketDetailPage })));
const LiveChatPage = lazy(() => import('../../modules/liveChat/pages/LiveChatPage').then((m) => ({ default: m.LiveChatPage })));

const CategoriesPage = lazy(() => import('../../modules/care/pages/CareSettingsPages').then((m) => ({ default: m.CategoriesPage })));
const PhotoReviewPage = lazy(() => import('../../modules/care/pages/CareSettingsPages').then((m) => ({ default: m.PhotoReviewPage })));
const SlaEscalationPage = lazy(() => import('../../modules/care/pages/CareSettingsPages').then((m) => ({ default: m.SlaEscalationPage })));
const NriContractsPage = lazy(() => import('../../modules/nri/pages/NriContractsPage').then((m) => ({ default: m.NriContractsPage })));
const NriContractDetailPage = lazy(() => import('../../modules/nri/pages/NriContractDetailPage').then((m) => ({ default: m.NriContractDetailPage })));
const NriOperationsPage = lazy(() => import('../../modules/nri/pages/NriWorkPages').then((m) => ({ default: m.NriOperationsPage })));
const NriBillingPage = lazy(() => import('../../modules/nri/pages/NriWorkPages').then((m) => ({ default: m.NriBillingPage })));
const HomeContentPage = lazy(() => import('../../modules/site/pages/SitePages').then((m) => ({ default: m.HomeContentPage })));
const SavedSearchesPage = lazy(() => import('../../modules/site/pages/SitePages').then((m) => ({ default: m.SavedSearchesPage })));
const NotificationTemplatesPage = lazy(() => import('../../modules/site/pages/SitePages').then((m) => ({ default: m.NotificationTemplatesPage })));
const OfferBannersPage = lazy(() => import('../../modules/site/pages/OfferBannersPage').then((m) => ({ default: m.OfferBannersPage })));
const OrganicPageEditorPage = lazy(() => import('../../modules/content/pages/OrganicPageEditor').then((m) => ({ default: m.OrganicPageEditorPage })));
const BytesEditorPage = lazy(() => import('../../modules/content/pages/BytesEditor').then((m) => ({ default: m.BytesEditorPage })));
const MonitoringDevicesPage = lazy(() => import('../../modules/monitoring/pages/MonitoringPages').then((m) => ({ default: m.MonitoringDevicesPage })));
const MonitoringReadingsPage = lazy(() => import('../../modules/monitoring/pages/MonitoringPages').then((m) => ({ default: m.MonitoringReadingsPage })));
const MonitoringRangesPage = lazy(() => import('../../modules/monitoring/pages/MonitoringPages').then((m) => ({ default: m.MonitoringRangesPage })));
const MonitoringAlertsPage = lazy(() => import('../../modules/monitoring/pages/MonitoringPages').then((m) => ({ default: m.MonitoringAlertsPage })));
const MonitoringSyncPage = lazy(() => import('../../modules/monitoring/pages/MonitoringPages').then((m) => ({ default: m.MonitoringSyncPage })));

const TOOL_TABS = ['content', 'mastersheet', 'locations', 'pricing', 'templates', 'bulkmessage'];
const SETTINGS_TABS = ['support', 'feedback', 'access', 'general', 'legal', 'audit'];

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <EntryRedirect /> },
      { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
      {
        path: '/admin',
        element: <RequireAuth><AdminLayout /></RequireAuth>,
        children: [
          { index: true, element: <Navigate to="/admin/overview" replace /> },
          { path: 'overview', element: <OverviewPage /> },
          { path: 'enquiries', element: <Navigate to="/admin/enquiries/buy" replace /> },
          { path: 'enquiries/buy', element: <BuyEnquiriesPage /> },
          { path: 'enquiries/sell', element: <SellRequestsPage /> },
          { path: 'enquiries/visits', element: <VisitsPage /> },
          { path: 'enquiries/callbacks', element: <CallbacksPage /> },
          { path: 'enquiries/interior', element: <InteriorLeadsPage /> },
          { path: 'enquiries/chat', element: <ChatPage /> },
          { path: 'enquiries/buy/:id', element: <EnquiryDetailPage /> },
          { path: 'enquiries/sell/:id', element: <SellRequestDetailPage /> },
          { path: 'enquiries/interior/:id', element: <InteriorLeadDetailPage /> },
          { path: 'visits/:id', element: <VisitDetailPage /> },
          { path: 'callbacks/:id', element: <CallbackDetailPage /> },
          { path: 'acquisition', element: <Navigate to="/admin/acquisition/all" replace /> },
          ...Object.keys(ACQ_TAB).map((t) => ({ path: 'acquisition/' + t, element: <AcquisitionPipelinePage key="acquisition" /> })),
          { path: 'acquisition/:id', element: <AcquisitionDetailPage /> },
          { path: 'sales', element: <Navigate to="/admin/sales/all" replace /> },
          ...Object.keys(SALES_TAB).map((t) => ({ path: 'sales/' + t, element: <SalesPipelinePage key="sales" /> })),
          { path: 'sales/:id', element: <SalesDealDetailPage /> },
          { path: 'properties', element: <Navigate to="/admin/properties/all" replace /> },
          ...Object.keys(PROPERTY_TAB).map((path) => ({ path: path.slice(7), element: <PropertiesPage key="properties" /> })),
          { path: 'properties/categories', element: <CategoriesPage /> },
          { path: 'properties/photos', element: <PhotoReviewPage /> },
          { path: 'properties/:id', element: <PropertyDetailPage /> },
          { path: 'users', element: <Navigate to="/admin/users/all" replace /> },
          ...Object.keys(USER_TAB).map((path) => ({ path: path.slice(7), element: <UsersPage key="users" /> })),
          { path: 'users/:id', element: <UserDetailPage /> },
          { path: 'reports', element: <Navigate to="/admin/reports/sales" replace /> },
          ...['sales', 'acquisition', 'revenue', 'export'].map((t) => ({ path: 'reports/' + t, element: <ReportsPage key="reports" /> })),
          { path: 'tools', element: <Navigate to="/admin/tools/content" replace /> },
          ...TOOL_TABS.map((t) => ({ path: 'tools/' + t, element: <ToolsPage key="tools" /> })),
          { path: 'tools/push', element: <PushNotificationsPage /> },
          { path: 'settings', element: <Navigate to="/admin/settings/support" replace /> },
          ...SETTINGS_TABS.map((t) => ({ path: 'settings/' + t, element: <AdminPage key="settings" /> })),
          { path: 'settings/support/:id', element: <SupportTicketDetailPage /> },
          { path: 'settings/sla', element: <SlaEscalationPage /> },
          { path: 'live-chat', element: <LiveChatPage /> },
          { path: 'nri', element: <Navigate to="/admin/nri/contracts" replace /> },
          { path: 'nri/contracts', element: <NriContractsPage /> },
          { path: 'nri/contracts/:id', element: <NriContractDetailPage /> },
          { path: 'nri/operations', element: <NriOperationsPage /> },
          { path: 'nri/billing', element: <NriBillingPage /> },
          { path: 'site', element: <Navigate to="/admin/site/home" replace /> },
          { path: 'site/home', element: <HomeContentPage /> },
          { path: 'site/banners', element: <OfferBannersPage /> },
          { path: 'site/saved-searches', element: <SavedSearchesPage /> },
          { path: 'site/notifications', element: <NotificationTemplatesPage /> },
          { path: 'content', element: <Navigate to="/admin/content/organic" replace /> },
          { path: 'content/organic', element: <OrganicPageEditorPage /> },
          { path: 'content/bytes', element: <BytesEditorPage /> },
          { path: 'monitoring', element: <Navigate to="/admin/monitoring/devices" replace /> },
          { path: 'monitoring/devices', element: <MonitoringDevicesPage /> },
          { path: 'monitoring/readings', element: <MonitoringReadingsPage /> },
          { path: 'monitoring/ranges', element: <MonitoringRangesPage /> },
          { path: 'monitoring/alerts', element: <MonitoringAlertsPage /> },
          { path: 'monitoring/sync', element: <MonitoringSyncPage /> },
          { path: '*', element: <Navigate to="/admin/overview" replace /> },
        ],
      },
      { path: '*', element: <EntryRedirect /> },
    ],
  },
]);
