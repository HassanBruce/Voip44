import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, Users, Phone, PhoneCall, PhoneOutgoing,
  Settings, LogOut, Menu, X, Wifi, WifiOff,
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/dashboard/dialer', icon: PhoneOutgoing, label: 'Dialer' },
  { to: '/dashboard/extensions', icon: Phone, label: 'Extensions' },
  { to: '/dashboard/users', icon: Users, label: 'Users', roles: ['org_admin'] },
  { to: '/dashboard/call-logs', icon: PhoneCall, label: 'Call Logs' },
  { to: '/dashboard/settings', icon: Settings, label: 'Settings' },
];

export default function OrgLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleLogout = () => { logout(); navigate('/login'); };

  const visibleItems = navItems.filter((item) => !item.roles || item.roles.includes(user?.role));

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      <aside className={`${sidebarOpen ? 'w-60' : 'w-16'} bg-slate-900 flex flex-col transition-all duration-300 flex-shrink-0`}>
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          {sidebarOpen && (
            <div>
              <p className="text-white font-bold text-sm truncate">{user?.orgName || 'VoIP Platform'}</p>
              <p className="text-slate-400 text-xs">{user?.role?.replace('_', ' ')}</p>
            </div>
          )}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-slate-400 hover:text-white p-1 rounded ml-auto">
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} className="flex-shrink-0" />
              {sidebarOpen && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-700">
          <div className="flex items-center gap-3 px-3 py-2 mb-1">
            <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-medium truncate">{user?.firstName} {user?.lastName}</p>
                <p className="text-slate-400 text-xs truncate">{user?.extension?.number ? `Ext. ${user.extension.number}` : 'No extension'}</p>
              </div>
            )}
          </div>
          <button onClick={handleLogout} className="sidebar-link w-full">
            <LogOut size={18} className="flex-shrink-0" />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
