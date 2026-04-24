import React, { useEffect, useState } from 'react';
import { Building2, Users, PhoneCall, DollarSign, TrendingUp, Activity } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../../services/api';

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 font-medium">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon size={22} className="text-white" />
        </div>
      </div>
    </div>
  );
}

export default function SuperDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/super').then((r) => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" /></div>;

  const { stats, recentOrgs, callsByDay } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Super Admin Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">Platform overview</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Building2} label="Total Organizations" value={stats.totalOrgs} sub={`${stats.activeOrgs} active`} color="bg-blue-500" />
        <StatCard icon={Users} label="Total Users" value={stats.totalUsers} color="bg-indigo-500" />
        <StatCard icon={PhoneCall} label="Total Calls" value={stats.totalCalls.toLocaleString()} sub={`${stats.todayCalls} today`} color="bg-green-500" />
        <StatCard icon={DollarSign} label="Total Revenue" value={`$${stats.totalRevenue.toFixed(2)}`} color="bg-amber-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Calls Last 7 Days</h2>
          {callsByDay.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={callsByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-400 text-sm text-center py-8">No call data yet</p>}
        </div>

        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Organizations</h2>
          <div className="space-y-3">
            {recentOrgs.map((org) => (
              <div key={org.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-900">{org.name}</p>
                  <p className="text-xs text-slate-400">{org.email} · {org.plan_name || 'No Plan'}</p>
                </div>
                <span className={`badge ${org.status === 'active' ? 'badge-green' : org.status === 'suspended' ? 'badge-red' : 'badge-gray'}`}>
                  {org.status}
                </span>
              </div>
            ))}
            {!recentOrgs.length && <p className="text-slate-400 text-sm text-center py-4">No organizations yet</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
