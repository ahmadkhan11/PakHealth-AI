import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import Loadable from '../layouts/full/shared/loadable/Loadable';
import { GuestOnly, HomeRedirect, RequireAuth, RoleGuard } from './guards';
import RouteErrorPage from '../views/pakhealth/RouteErrorPage';

const FullLayout = Loadable(lazy(() => import('../layouts/full/FullLayout')));
const BlankLayout = Loadable(lazy(() => import('../layouts/blank/BlankLayout')));

const LoginPage = Loadable(lazy(() => import('../views/pakhealth/auth/LoginPage')));
const RegisterPage = Loadable(lazy(() => import('../views/pakhealth/auth/RegisterPage')));
const ForgotPasswordPage = Loadable(lazy(() => import('../views/pakhealth/auth/ForgotPasswordPage')));
const OtpPage = Loadable(lazy(() => import('../views/pakhealth/auth/OtpPage')));
const ResetPasswordPage = Loadable(lazy(() => import('../views/pakhealth/auth/ResetPasswordPage')));

const PatientOverview = Loadable(lazy(() => import('../views/pakhealth/patient/OverviewPage')));
const HistoryPage = Loadable(lazy(() => import('../views/pakhealth/patient/HistoryPage')));
const InsightsPage = Loadable(lazy(() => import('../views/pakhealth/patient/InsightsPage')));
const PatientEmergency = Loadable(lazy(() => import('../views/pakhealth/patient/EmergencyPage')));
const ScannerPage = Loadable(lazy(() => import('../views/pakhealth/patient/ScannerPage')));

const DoctorOverview = Loadable(lazy(() => import('../views/pakhealth/doctor/OverviewPage')));
const PatientSearch = Loadable(lazy(() => import('../views/pakhealth/doctor/SearchPage')));
const DoctorRecords = Loadable(lazy(() => import('../views/pakhealth/doctor/RecordsPage')));
const VerifyPage = Loadable(lazy(() => import('../views/pakhealth/doctor/VerifyPage')));
const SafetyPage = Loadable(lazy(() => import('../views/pakhealth/doctor/SafetyPage')));
const BriefPage = Loadable(lazy(() => import('../views/pakhealth/doctor/BriefPage')));
const SettingsPage = Loadable(lazy(() => import('../views/pakhealth/settings/SettingsPage')));

const EmergencyHome = Loadable(lazy(() => import('../views/pakhealth/emergency/EmergencyHomePage')));
const EmergencyLookup = Loadable(lazy(() => import('../views/pakhealth/emergency/LookupPage')));
const EmergencyCard = Loadable(lazy(() => import('../views/pakhealth/emergency/CardPage')));

const ModernDashboard = Loadable(lazy(() => import('../views/dashboards/modern')));
const ErrorPage = Loadable(lazy(() => import('../views/auth/error')));
const Blog = Loadable(lazy(() => import('../views/apps/blog/post')));
const BlogDetail = Loadable(lazy(() => import('../views/apps/blog/detail')));
const BlogAdd = Loadable(lazy(() => import('../views/apps/blog/create')));
const BlogEdit = Loadable(lazy(() => import('../views/apps/blog/edit')));
const BlogTable = Loadable(lazy(() => import('../views/apps/blog/manage-blog')));
const Notes = Loadable(lazy(() => import('../views/apps/notes')));
const Tickets = Loadable(lazy(() => import('../views/apps/tickets')));
const TicketCreate = Loadable(lazy(() => import('../views/apps/tickets/create')));
const TablesPage = Loadable(lazy(() => import('../views/pages/tables')));
const FormPage = Loadable(lazy(() => import('../views/pages/form')));
const UserProfilePage = Loadable(lazy(() => import('../views/pages/user-profile')));
const SolarIcon = Loadable(lazy(() => import('../views/icons/iconify')));

const patient = ['patient'] as const;
const doctor = ['doctor'] as const;
const everyone = ['patient', 'doctor', 'paramedic'] as const;

const Router = [
  {
    path: '/',
    element: <RequireAuth />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <FullLayout />,
        children: [
          { index: true, element: <HomeRedirect /> },
          { path: 'patient/overview', element: <RoleGuard allow={[...patient]}><PatientOverview /></RoleGuard> },
          { path: 'patient/history', element: <RoleGuard allow={[...patient]}><HistoryPage /></RoleGuard> },
          { path: 'patient/history/:layer', element: <RoleGuard allow={[...patient]}><HistoryPage /></RoleGuard> },
          { path: 'patient/insights', element: <RoleGuard allow={[...patient]}><InsightsPage /></RoleGuard> },
          { path: 'patient/emergency', element: <RoleGuard allow={[...patient]}><PatientEmergency /></RoleGuard> },
          { path: 'patient/scanner', element: <RoleGuard allow={[...patient]}><ScannerPage /></RoleGuard> },
          { path: 'doctor/overview', element: <RoleGuard allow={[...doctor]}><DoctorOverview /></RoleGuard> },
          { path: 'doctor/patients', element: <RoleGuard allow={[...doctor]}><PatientSearch /></RoleGuard> },
          { path: 'doctor/records', element: <RoleGuard allow={[...doctor]}><DoctorRecords /></RoleGuard> },
          { path: 'doctor/verify', element: <RoleGuard allow={[...doctor]}><VerifyPage /></RoleGuard> },
          { path: 'doctor/safety', element: <RoleGuard allow={[...doctor]}><SafetyPage /></RoleGuard> },
          { path: 'doctor/brief', element: <RoleGuard allow={[...doctor]}><BriefPage /></RoleGuard> },
          { path: 'settings', element: <RoleGuard allow={[...everyone]}><SettingsPage /></RoleGuard> },
          { path: 'emergency', element: <RoleGuard allow={['paramedic', 'doctor']}><EmergencyHome /></RoleGuard> },
          { path: 'emergency/lookup', element: <RoleGuard allow={['paramedic', 'doctor']}><EmergencyLookup /></RoleGuard> },
          { path: 'emergency/card', element: <RoleGuard allow={['paramedic', 'doctor']}><EmergencyCard /></RoleGuard> },

          { path: 'dashboards/modern', element: <ModernDashboard /> },
          { path: 'apps/blog/post', element: <Blog /> },
          { path: 'apps/blog/detail/:id', element: <BlogDetail /> },
          { path: 'apps/blog/create', element: <BlogAdd /> },
          { path: 'apps/blog/edit', element: <BlogEdit /> },
          { path: 'apps/blog/manage-blog', element: <BlogTable /> },
          { path: 'apps/notes', element: <Notes /> },
          { path: 'apps/tickets', element: <Tickets /> },
          { path: 'apps/tickets/create', element: <TicketCreate /> },
          { path: 'pages/tables', element: <TablesPage /> },
          { path: 'pages/form', element: <FormPage /> },
          { path: 'pages/user-profile', element: <UserProfilePage /> },
          { path: 'icons/iconify', element: <SolarIcon /> },
          { path: '*', element: <Navigate to="/auth/404" /> },
        ],
      },
    ],
  },
  {
    path: '/',
    element: <BlankLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: 'auth/login', element: <GuestOnly><LoginPage /></GuestOnly> },
      { path: 'auth/register', element: <GuestOnly><RegisterPage /></GuestOnly> },
      { path: 'auth/forgot-password', element: <GuestOnly><ForgotPasswordPage /></GuestOnly> },
      { path: 'auth/otp', element: <GuestOnly><OtpPage /></GuestOnly> },
      { path: 'auth/reset-password', element: <GuestOnly><ResetPasswordPage /></GuestOnly> },
      { path: 'auth/auth2/login', element: <Navigate to="/auth/login" replace /> },
      { path: 'auth/auth2/register', element: <Navigate to="/auth/register" replace /> },
      { path: 'auth/auth2/forgot-password', element: <Navigate to="/auth/forgot-password" replace /> },
      { path: 'auth/auth2/two-steps', element: <Navigate to="/auth/otp" replace /> },
      { path: 'auth/maintenance', element: <Navigate to="/auth/login" replace /> },
      { path: '404', element: <ErrorPage /> },
      { path: 'auth/404', element: <ErrorPage /> },
      { path: '*', element: <Navigate to="/auth/404" /> },
    ],
  },
];

const router = createBrowserRouter(Router);

export default router;
