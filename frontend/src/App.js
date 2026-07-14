import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/LoginPage';
import TopNav from './components/TopNav';

import AdminDashboard from './pages/admin/AdminDashboard';
import AnalyticsPage  from './pages/admin/AnalyticsPage';
import {
  EmployeesPage, AdminAttendancePage, AdminPayrollPage, ManageAdminsPage,
  AnnouncementsPage, TimingsPage, ReportsPage, FinancePage, LeaveManagementPage
} from './pages/admin/AdminPages';
import OrganizationPage from './pages/admin/OrganizationPage';
import RecruitmentPage  from './pages/admin/RecruitmentPage';
import TeamsPage        from './pages/admin/TeamsPage';
import ProjectsPage     from './pages/admin/ProjectsPage';
import TasksPage        from './pages/admin/TasksPage';
import SeparationsPage  from './pages/admin/SeparationsPage';
import OthersPage       from './pages/admin/OthersPage';

import {
  EmployeeDashboard, EmployeeAttendancePage, EmployeeLeavePage, EmployeePayrollPage,
  EmployeeReportsPage, EmployeeDocumentsPage, EmployeeTasksPage, EmployeeProjectsPage
} from './pages/employee/EmployeePages';
import { AnnouncementsPage as EmpAnnouncements } from './pages/admin/AdminPages';
import { myProjects } from './api';
import ProfilePage from './pages/ProfilePage';
import { PendingCountsProvider } from './context/PendingCountsContext';
import ChatPage from './pages/ChatPage';



function AdminLayout() {
  const [page, setPage] = useState('dashboard');
  const { user } = useAuth();

  // When NotificationBell navigates with a target sub-tab (e.g. Payroll -> Advance Salary),
  // it stashes the tab key on window.__emsNavTab right before calling setPage.
  // We read + clear it here so the destination page mounts with that tab active.
  const consumeNavTab = () => {
    const t = window.__emsNavTab;
    window.__emsNavTab = null;
    return t;
  };

  const render = () => {
    switch (page) {
      case 'profile':       return <ProfilePage />;
      case 'dashboard':     return <AdminDashboard setPage={setPage} />;
      case 'analytics':     return <AnalyticsPage />;
      case 'organization':  return <OrganizationPage />;
      case 'employees':     return <EmployeesPage />;
      case 'teams':         return <TeamsPage />;
      case 'recruitment':   return <RecruitmentPage />;
      case 'attendance':    return <AdminAttendancePage initialTab={consumeNavTab()} />;
      case 'leavemanage':   return <LeaveManagementPage />;
      case 'timings':       return <TimingsPage />;
      case 'payroll':       return <AdminPayrollPage initialTab={consumeNavTab()} />;
      case 'projects':      return <ProjectsPage />;
      case 'tasks':         return <TasksPage />;
      case 'finance':       return <FinancePage />;
      case 'reports':       return <ReportsPage />;
      case 'separations':   return <SeparationsPage />;
      case 'others':        return <OthersPage />;
      case 'chat': return <ChatPage />;
      case 'announcements': return <AnnouncementsPage isAdmin={true} />;
      case 'admins':        return user?.role === 'super_admin' ? <ManageAdminsPage /> : <AdminDashboard setPage={setPage} />;
      default:              return <AdminDashboard setPage={setPage} />;
    }
  };

  return (
    <PendingCountsProvider role="admin">
      <div className="layout">
        <TopNav page={page} setPage={setPage} />
        <div className="main">
          <div className="page">{render()}</div>
        </div>
      </div>
    </PendingCountsProvider>
  );
}

function EmployeeLayout() {
  const [page, setPage] = useState('dashboard');
  const [hasProjects, setHasProjects] = useState(null); // null = not yet known

  const consumeNavTab = () => {
    const t = window.__emsNavTab;
    window.__emsNavTab = null;
    return t;
  };

  useEffect(() => {
    (async () => {
      try { const r = await myProjects(); setHasProjects((r.data.data || []).length > 0); }
      catch { setHasProjects(false); }
    })();
  }, []);

  const render = () => {
    switch (page) {
      case 'profile':       return <ProfilePage />;
      case 'dashboard':     return <EmployeeDashboard setPage={setPage} />;
      case 'attendance':    return <EmployeeAttendancePage />;
      case 'leaves':        return <EmployeeLeavePage />;
      case 'payroll':       return <EmployeePayrollPage initialTab={consumeNavTab()} />;
      case 'projects':      return hasProjects ? <EmployeeProjectsPage /> : <EmployeeDashboard setPage={setPage} />;
      case 'reports':       return <EmployeeReportsPage />;
      case 'tasks':         return <EmployeeTasksPage />;
      case 'documents':     return <EmployeeDocumentsPage />;
      case 'chat': return <ChatPage />;
      case 'announcements': return <EmpAnnouncements isAdmin={false} />;
      default:              return <EmployeeDashboard setPage={setPage} />;
    }
  };

  return (
    <PendingCountsProvider role="employee">
      <div className="layout">
        <TopNav page={page} setPage={setPage} hasProjects={hasProjects} />
        <div className="main">
          <div className="page">{render()}</div>
        </div>
      </div>
    </PendingCountsProvider>
  );
}

function AppRouter() {
  const { user, userType, loading } = useAuth();

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4f6fb', flexDirection: 'column', gap: 18 }}>
      <div style={{ width: 60, height: 60, background: 'linear-gradient(150deg,#2f6fed,#2356c4)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 800, color: '#fff', fontFamily: "'Lexend','Inter',sans-serif", boxShadow: '0 8px 20px rgba(47,111,237,.35)' }}>EMS</div>
      <span className="sp sp-d" style={{ width: 30, height: 30, borderWidth: 3 }} />
      <p style={{ color: '#5b6477', fontSize: '0.85rem', fontWeight: 500 }}>Loading EMS...</p>
    </div>
  );

  if (!user)              return <LoginPage />;
  if (userType === 'admin')    return <AdminLayout />;
  if (userType === 'employee') return <EmployeeLayout />;
  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{
        style: { background: '#101728', color: '#f4f6fb', fontFamily: "'Inter', sans-serif", fontSize: '0.875rem', borderRadius: '10px' },
        success: { iconTheme: { primary: '#159a6c', secondary: '#101728' } },
        error:   { iconTheme: { primary: '#dc3a4e', secondary: '#101728' } },
      }} />
      <AppRouter />
    </AuthProvider>
  );
}
