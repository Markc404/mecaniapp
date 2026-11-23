import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute, { roleHome } from './components/ProtectedRoute'
import { AppProvider, useApp } from './context/AppContext'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminLayout from './pages/admin/AdminLayout'
import AdminMechanics from './pages/admin/AdminMechanics'
import AdminRates from './pages/admin/AdminRates'
import AdminReviews from './pages/admin/AdminReviews'
import Login from './pages/auth/Login'
import ClientHome from './pages/client/ClientHome'
import ClientLayout from './pages/client/ClientLayout'
import History from './pages/client/History'
import NewRequest from './pages/client/NewRequest'
import RequestStatusPage from './pages/client/RequestStatusPage'
import MechanicDashboard from './pages/mechanic/MechanicDashboard'
import MechanicLayout from './pages/mechanic/MechanicLayout'
import MechanicProfile from './pages/mechanic/MechanicProfile'
import MechanicRequestDetail from './pages/mechanic/MechanicRequestDetail'

// Redirige la raíz "/" según si hay sesión y qué rol tiene.
function RootRedirect() {
  const { session } = useApp()
  return <Navigate to={session ? roleHome[session.role] : '/login'} replace />
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />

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
              <Route path="perfil" element={<MechanicProfile />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="mecanicos" element={<AdminMechanics />} />
              <Route path="calificaciones" element={<AdminReviews />} />
              <Route path="tarifas" element={<AdminRates />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
