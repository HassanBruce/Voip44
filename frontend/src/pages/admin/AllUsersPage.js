import React, { useEffect, useState } from 'react';
import { Search, UserPlus, Pencil, Trash2, Key } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

export default function AllUsersPage() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', { params: { page, limit: 30, search } });
      setUsers(res.data.data);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, [page, search]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('User deleted');
      fetchUsers();
    } catch (err) {
      toast.error('Error');
    }
  };

  const handleResetPassword = async (id) => {
    const pass = window.prompt('Enter new password (min 8 chars):');
    if (!pass || pass.length < 8) return toast.error('Password too short');
    try {
      await api.post(`/users/${id}/reset-password`, { newPassword: pass });
      toast.success('Password reset');
    } catch (err) {
      toast.error('Error');
    }
  };

  const roleBadge = (role) => {
    const map = { org_admin: 'badge-blue', supervisor: 'badge-yellow', agent: 'badge-gray' };
    return map[role] || 'badge-gray';
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Users</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} total users across all organizations</p>
        </div>
      </div>

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input className="input pl-9" placeholder="Search users..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">User</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Role</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Extension</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center py-12 text-slate-400">Loading...</td></tr>
              : users.length === 0 ? <tr><td colSpan={6} className="text-center py-12 text-slate-400">No users found</td></tr>
              : users.map((u) => (
                <tr key={u.id} className="table-row">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.first_name} {u.last_name}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{u.org_name || <span className="text-slate-300">—</span>}</td>
                  <td className="px-4 py-3"><span className={`badge ${roleBadge(u.role)}`}>{u.role.replace('_', ' ')}</span></td>
                  <td className="px-4 py-3 text-slate-600 font-mono text-xs">{u.extension_number || '—'}</td>
                  <td className="px-4 py-3"><span className={`badge ${u.status === 'active' ? 'badge-green' : 'badge-red'}`}>{u.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => handleResetPassword(u.id)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500" title="Reset Password"><Key size={15} /></button>
                      <button onClick={() => handleDelete(u.id)} className="p-1.5 rounded hover:bg-red-50 text-red-400"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
