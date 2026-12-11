import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './components/AppLayout.jsx';
import { FullScreenLoader } from './components/ui.jsx';
import AuthPage from './pages/AuthPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AssessmentPage from './pages/AssessmentPage.jsx';
import ExplorerPage from './pages/ExplorerPage.jsx';
import GraphPage from './pages/GraphPage.jsx';
import SimulatorPage from './pages/SimulatorPage.jsx';
import RoadmapPage from './pages/RoadmapPage.jsx';
import ResourcesPage from './pages/ResourcesPage.jsx';
import CopilotPage from './pages/CopilotPage.jsx';
import MentorPage from './pages/MentorPage.jsx';
import ResumePage from './pages/ResumePage.jsx';
import InterviewsPage from './pages/InterviewsPage.jsx';
import InternshipsPage from './pages/InternshipsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

function RootRedirect() {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  return <Navigate to={user.onboarding_complete ? '/app/dashboard' : '/onboarding'} replace />;
}

function OnboardingGate({ children }) {
  const { user, initializing } = useAuth();
  if (initializing) return <FullScreenLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.onboarding_complete) return <Navigate to="/app/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/onboarding"
        element={
          <OnboardingGate>
            <OnboardingPage />
          </OnboardingGate>
        }
      />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="assessment" element={<AssessmentPage />} />
        <Route path="explorer" element={<ExplorerPage />} />
        <Route path="graph" element={<GraphPage />} />
        <Route path="simulator" element={<SimulatorPage />} />
        <Route path="roadmap" element={<RoadmapPage />} />
        <Route path="resources" element={<ResourcesPage />} />
        <Route path="copilot" element={<CopilotPage />} />
        <Route path="mentor" element={<MentorPage />} />
        <Route path="resume" element={<ResumePage />} />
        <Route path="interviews" element={<InterviewsPage />} />
        <Route path="internships" element={<InternshipsPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
