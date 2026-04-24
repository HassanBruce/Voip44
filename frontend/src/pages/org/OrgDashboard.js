import React, { useEffect, useState } from 'react';
import { Users, Phone, PhoneCall, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../../services/api';

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 font-medium">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`p-3 rounded-xl ${color}`}><Icon size={22} className="text-white" /></div>
      </div>
    </div>
  );
}

function formatDuration(s) {
  if (!s) return '0m 0s';
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}m ${sec}s`;
}

export default function OrgDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/org').then((r) => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" /></div>;

  const { org, stats, recentCalls, callsByDay } = data;

  const answerRate = stats.totalCalls > 0 ? Math.round((stats.answeredCalls / stats.totalCalls) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{org?.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Plan: <span className="font-medium text-primary-600">{org?.plan_name || 'None'}</span>
            {org?.plan_expires_at && ` · Expires ${new Date(org.plan_expires_at).toLocaleDateString()}`}
          </p>
        </div>
        <span className={`badge ${org?.status === 'active' ? 'badge-green' : 'badge-red'}`}>{org?.status}</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Users" value={stats.totalUsers} sub={`${stats.activeUsers} active`} color="bg-blue-500" />
        <StatCard icon={Phone} label="Extensions" value={`${stats.totalExtensions}/${stats.maxExtensions}`} sub="used / max" color="bg-indigo-500" />
        <StatCard icon={PhoneCall} label="Total Calls" value={stats.totalCalls.toLocaleString()} sub={`${stats.todayCalls} today`} color="bg-green-500" />
        <StatCard icon={Clock} label="Answer Rate" value={`${answerRate}%`} sub={formatDuration(stats.totalDuration)} color="bg-amber-500" />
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
          <h2 className="text-base font-semibold text-slate-900 mb-4">Recent Calls</h2>
          <div className="space-y-2">
            {recentCalls.length === 0 && <p className="text-slate-400 text-sm text-center py-4">No calls yet</p>}
            {recentCalls.map((call) => (
              <div key={call.id} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-900">{call.caller_id} → {call.destination}</p>
                  <p className="text-xs text-slate-400">{new Date(call.started_at).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{formatDuration(call.duration)}</span>
                  <span className={`badge ${call.status === 'answered' ? 'badge-green' : call.status === 'busy' ? 'badge-red' : 'badge-yellow'}`}>{call.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
