import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LoadingScreen from './components/LoadingScreen'
import ProtectedRoute, { COMPLETE_PROFILE_PATH, homeFor } from './components/ProtectedRoute'
import { AppProvider } from './context/AppContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminLayout from './pages/admin/AdminLayout'
import AdminMechanics from './pages/admin/AdminMechanics'
import AdminUsers from './pages/admin/AdminUsers'
import { PrivacyPage, TermsPage } from './pages/legal/LegalPages'
import LandingPage from './pages/public/LandingPage'
import AdminRates from './pages/admin/AdminRates'
import AdminReviews from './pages/admin/AdminReviews'
import CompleteProfile from './pages/auth/CompleteProfile'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ClientHome from './pages/client/ClientHome'
import ClientLayout from './pages/client/ClientLayout'
import History from './pages/client/History'
import NewRequest from './pages/client/NewRequest'
import RequestStatusPage from './pages/client/RequestStatusPage'
import MechanicDashboard from './pages/mechanic/MechanicDashboard'
import MechanicHistory from './pages/mechanic/MechanicHistory'
import MechanicLayout from './pages/mechanic/MechanicLayout'
import MechanicProfile from './pages/mechanic/MechanicProfile'
import MechanicRequestDetail from './pages/mechanic/MechanicRequestDetail'

// Redirige la raíz "/" según si hay sesión y qué rol tiene (el rol del perfil en la base).
// "/": con sesión, cada uno va a su panel; sin sesión, se muestra la página de inicio pública.
function RootRedirect() {
  const { profile, loading } = useAuth()
  if (loading) return <LoadingScreen />
  return profile ? <Navigate to={homeFor(profile)} replace /> : <LandingPage />
}

export default function App() {
  return (
    <AuthProvider>
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          {/* Públicas (sin sesión): las exige Google para abrir el inicio con Google a todos */}
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path={COMPLETE_PROFILE_PATH} element={<CompleteProfile />} />

          <Route element={<ProtectedRoute role="client" />}>
            <Route path="/cliente" element={<ClientLayout />}>
              <Route index element={<ClientHome />} />
              <Route path="nueva" element={<NewRequest />} />
              <Route path="solicitud/:id" element={<RequestStatusPage />} />
              <Route path="historial" element={<History />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute role="mechanic" />}>
            <Route path="/mecanico" element={<MechanicLayout />}>
              <Route index element={<MechanicDashboard />} />
              <Route path="solicitud/:id" element={<MechanicRequestDetail />} />
              <Route path="historial" element={<MechanicHistory />} />
              <Route path="perfil" element={<MechanicProfile />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="usuarios" element={<AdminUsers />} />
              <Route path="mecanicos" element={<AdminMechanics />} />
              <Route path="calificaciones" element={<AdminReviews />} />
              <Route path="tarifas" element={<AdminRates />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
    </AuthProvider>
  )
}
