import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import BookingsPage from './pages/BookingsPage'
import SchedulesPage from './pages/SchedulesPage'
import DayManagementPage from './pages/DayManagementPage'
import TourTypesPage from './pages/TourTypesPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/bookings" element={<BookingsPage />} />
      <Route path="/planner" element={<Navigate to="/day-management" replace />} />
      <Route path="/day-management" element={<DayManagementPage />} />
      <Route path="/schedules" element={<SchedulesPage />} />
      <Route path="/tour-types" element={<TourTypesPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
