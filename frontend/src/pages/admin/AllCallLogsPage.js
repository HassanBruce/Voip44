import React, { useEffect, useState } from 'react';
import { Search, Download } from 'lucide-react';
import api from '../../services/api';

function formatDuration(s) {
  if (!s) return '0:00';
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function AllCallLogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', direction: '', status: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/call-logs', { params: { page, limit: 50, ...filters } });
      setLogs(res.data.data);
      setTotal(res.data.total);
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
        <p className="text-sm text-slate-500 mt-0.5">{total.toLocaleString()} total records</p>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input className="input pl-8 text-xs" placeholder="Search caller/destination" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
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
            <option value="failed">Failed</option>
          </select>
          <input type="date" className="input text-xs" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <input type="date" className="input text-xs" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date/Time</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Caller ID</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Destination</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Direction</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Duration</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">Loading...</td></tr>
              : logs.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">No call logs</td></tr>
              : logs.map((log) => (
                <tr key={log.id} className="table-row">
                  <td className="px-4 py-2.5 text-xs text-slate-500">{new Date(log.started_at).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{log.org_name || '—'}</td>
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
