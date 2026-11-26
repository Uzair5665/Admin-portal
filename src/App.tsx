import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { AdminLayout } from './components/layout/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentsPage } from './pages/StudentsPage';
import { ParentsPage } from './pages/ParentsPage';
import { TeachersPage } from './pages/TeachersPage';
import { ClassesPage } from './pages/ClassesPage';
import { SectionsPage } from './pages/SectionsPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { SessionsPage } from './pages/SessionsPage';
import { PromotionPage } from './pages/PromotionPage';
import { AttendancePage } from './pages/AttendancePage';
import { FeesPage } from './pages/FeesPage';
import { ExamsPage } from './pages/ExamsPage';
import { TimetablePage } from './pages/TimetablePage';
import { NoticesPage } from './pages/NoticesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { auth } = useSchool();
  if (!auth.isAuthenticated || auth.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }
  return <AdminLayout>{children}</AdminLayout>;
};

const LoginGate: React.FC = () => {
  const { auth } = useSchool();
  if (auth.isAuthenticated && auth.role === 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <LoginPage />;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginGate />} />
      <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
      <Route path="/students" element={<RequireAuth><StudentsPage /></RequireAuth>} />
      <Route path="/parents" element={<RequireAuth><ParentsPage /></RequireAuth>} />
      <Route path="/teachers" element={<RequireAuth><TeachersPage /></RequireAuth>} />
      <Route path="/classes" element={<RequireAuth><ClassesPage /></RequireAuth>} />
      <Route path="/sections" element={<RequireAuth><SectionsPage /></RequireAuth>} />
      <Route path="/subjects" element={<RequireAuth><SubjectsPage /></RequireAuth>} />
      <Route path="/sessions" element={<RequireAuth><SessionsPage /></RequireAuth>} />
      <Route path="/promotion" element={<RequireAuth><PromotionPage /></RequireAuth>} />
      <Route path="/attendance" element={<RequireAuth><AttendancePage /></RequireAuth>} />
      <Route path="/fees" element={<RequireAuth><FeesPage /></RequireAuth>} />
      <Route path="/exams" element={<RequireAuth><ExamsPage /></RequireAuth>} />
      <Route path="/timetable" element={<RequireAuth><TimetablePage /></RequireAuth>} />
      <Route path="/notices" element={<RequireAuth><NoticesPage /></RequireAuth>} />
      <Route path="/reports" element={<RequireAuth><ReportsPage /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SchoolProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SchoolProvider>
    </ToastProvider>
  );
}
