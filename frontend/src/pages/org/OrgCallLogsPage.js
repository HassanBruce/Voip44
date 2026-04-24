import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import api from '../../services/api';

function formatDuration(s) {
  if (!s) return '0:00';
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export default function OrgCallLogsPage() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', direction: '', status: '' });
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const [logsRes, statsRes] = await Promise.all([
        api.get('/call-logs', { params: { page, limit: 50, ...filters } }),
        api.get('/call-logs/stats'),
      ]);
      setLogs(logsRes.data.data);
      setTotal(logsRes.data.total);
      setStats(statsRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, [page, filters]);

  const statusColor = (s) => ({ answered: 'badge-green', no_answer: 'badge-yellow', busy: 'badge-red', failed: 'badge-gray' }[s] || 'badge-gray');
  const dirColor = (d) => ({ inbound: 'badge-blue', outbound: 'badge-green', internal: 'badge-yellow' }[d] || 'badge-gray');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Call Logs</h1>
        <p className="text-sm text-slate-500 mt-0.5">{total.toLocaleString()} records</p>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Calls', value: stats.total_calls },
            { label: 'Answered', value: stats.answered },
            { label: 'Today', value: stats.today_calls },
            { label: 'Avg Duration', value: stats.avg_duration ? `${Math.round(stats.avg_duration)}s` : '—' },
          ].map((s) => (
            <div key={s.label} className="stat-card">
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{s.value || 0}</p>
            </div>
          ))}
        </div>
      )}

      <div className="card p-4">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input className="input pl-8 text-xs" placeholder="Search number..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
          </div>
          <select className="input text-xs" value={filters.direction} onChange={(e) => setFilters({ ...filters, direction: e.target.value })}>
            <option value="">All Directions</option>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
            <option value="internal">Internal</option>
          </select>
          <select className="input text-xs" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Status</option>
            <option value="answered">Answered</option>
            <option value="no_answer">No Answer</option>
            <option value="busy">Busy</option>
          </select>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date/Time</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">From</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">To</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Direction</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Duration</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center py-10 text-slate-400">Loading...</td></tr>
              : logs.length === 0 ? <tr><td colSpan={6} className="text-center py-10 text-slate-400">No calls yet</td></tr>
              : logs.map((log) => (
                <tr key={log.id} className="table-row">
                  <td className="px-4 py-2.5 text-xs text-slate-500">{new Date(log.started_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{log.caller_id}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{log.destination}</td>
                  <td className="px-4 py-2.5"><span className={`badge ${dirColor(log.direction)}`}>{log.direction}</span></td>
                  <td className="px-4 py-2.5 text-slate-600">{formatDuration(log.duration)}</td>
                  <td className="px-4 py-2.5"><span className={`badge ${statusColor(log.status)}`}>{log.status.replace('_', ' ')}</span></td>
                </tr>
              ))}
          </tbody>
        </table>
        {total > 50 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {page} of {Math.ceil(total / 50)}</p>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary text-xs py-1 px-3">Prev</button>
              <button disabled={page >= Math.ceil(total / 50)} onClick={() => setPage(p => p + 1)} className="btn-secondary text-xs py-1 px-3">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
