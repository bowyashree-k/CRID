import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, LayoutDashboard, FilePlus, List, Search, BarChart3,
  BookOpen, Users, Building2, Tags, ScrollText, Settings,
  Menu, X, LogOut, ChevronDown, UserCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { NotificationsDropdown } from './NotificationsDropdown';

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
  roles: UserRole[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="h-5 w-5" />, roles: ['employee', 'analyst', 'manager', 'admin'] },
  { label: 'Manager Dashboard', path: '/manager', icon: <Shield className="h-5 w-5" />, roles: ['manager', 'admin'] },
  { label: 'Analyst Dashboard', path: '/analyst', icon: <Shield className="h-5 w-5" />, roles: ['analyst', 'manager', 'admin'] },
  { label: 'Report Incident', path: '/incidents/new', icon: <FilePlus className="h-5 w-5" />, roles: ['employee', 'analyst', 'manager', 'admin'] },
  { label: 'Incidents', path: '/incidents', icon: <List className="h-5 w-5" />, roles: ['employee', 'analyst', 'manager', 'admin'] },
  { label: 'Analytics', path: '/analytics', icon: <BarChart3 className="h-5 w-5" />, roles: ['analyst', 'manager', 'admin'] },
  { label: 'Knowledge Base', path: '/knowledge', icon: <BookOpen className="h-5 w-5" />, roles: ['employee', 'analyst', 'manager', 'admin'] },
  { label: 'User Management', path: '/admin/users', icon: <Users className="h-5 w-5" />, roles: ['admin'] },
  { label: 'Departments', path: '/admin/departments', icon: <Building2 className="h-5 w-5" />, roles: ['admin'] },
  { label: 'Categories', path: '/admin/categories', icon: <Tags className="h-5 w-5" />, roles: ['admin'] },
  { label: 'Audit Logs', path: '/admin/audit', icon: <ScrollText className="h-5 w-5" />, roles: ['admin', 'manager'] },
  { label: 'Settings', path: '/settings', icon: <Settings className="h-5 w-5" />, roles: ['employee', 'analyst', 'manager', 'admin'] },
];

const roleLabels: Record<UserRole, string> = {
  employee: 'Employee',
  analyst: 'Security Analyst',
  manager: 'Incident Manager',
  admin: 'Administrator',
};

const roleColors: Record<UserRole, string> = {
  employee: 'text-blue-400 bg-blue-500/10',
  analyst: 'text-violet-400 bg-violet-500/10',
  manager: 'text-amber-400 bg-amber-500/10',
  admin: 'text-red-400 bg-red-500/10',
};

export function AppLayout({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const visibleItems = navItems.filter((item) => profile && item.roles.includes(profile.role));

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  if (!profile) return null;

  return (
    <div className="min-h-screen bg-grid" style={{ background: 'var(--bg-primary)' }}>
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed left-0 top-0 z-40 h-full w-64 border-r border-slate-700/50 bg-slate-900/80 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-700/50 px-6">
          <div className="rounded-lg bg-blue-600/20 p-2">
            <Shield className="h-6 w-6 text-blue-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100">CIRD</h1>
            <p className="text-[10px] text-slate-500">Incident Response</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1 p-4">
          {visibleItems.map((item) => {
            const active = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`sidebar-item ${active ? 'sidebar-item-active' : ''}`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-slate-700/50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600/20 text-sm font-semibold text-blue-400">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">{profile.full_name}</p>
              <p className="truncate text-xs text-slate-500">{roleLabels[profile.role]}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top nav */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-700/50 bg-slate-900/60 backdrop-blur-xl px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-700/40 hover:text-slate-200 lg:hidden"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Search incidents..."
                className="w-64 rounded-lg border border-slate-700 bg-slate-800/50 py-2 pl-9 pr-4 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const value = (e.target as HTMLInputElement).value;
                    if (value.trim()) navigate(`/incidents?search=${encodeURIComponent(value)}`);
                  }
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NotificationsDropdown />

            <div className="relative">
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-700/40"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600/20 text-sm font-semibold text-blue-400">
                  {profile.full_name.charAt(0).toUpperCase()}
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>
              <AnimatePresence>
                {profileMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setProfileMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute right-0 top-12 z-20 w-56 glass-card overflow-hidden"
                    >
                      <div className="border-b border-slate-700/50 p-4">
                        <p className="text-sm font-medium text-slate-200">{profile.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{profile.email}</p>
                        <span className={`badge mt-2 ${roleColors[profile.role]}`}>
                          {roleLabels[profile.role]}
                        </span>
                      </div>
                      <div className="p-2">
                        <Link to="/settings" className="sidebar-item" onClick={() => setProfileMenuOpen(false)}>
                          <UserCircle className="h-4 w-4" /> Profile & Settings
                        </Link>
                        <button onClick={handleSignOut} className="sidebar-item w-full text-left text-red-400 hover:text-red-300">
                          <LogOut className="h-4 w-4" /> Sign Out
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-8">
          <div className="mx-auto max-w-7xl animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
