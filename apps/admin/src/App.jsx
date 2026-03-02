import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import BookingsPage from './pages/BookingsPage'
import SchedulesPage from './pages/SchedulesPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/bookings" element={<BookingsPage />} />
      <Route path="/schedules" element={<SchedulesPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
