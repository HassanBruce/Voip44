import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, Copy, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

function ExtModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ extensionNumber: '', displayName: '', assignedUserId: '' });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/users', { params: { limit: 100 } }).then((r) => setUsers(r.data.data || []));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/extensions', form);
      toast.success('Extension created');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <h2 className="text-lg font-bold text-slate-900 mb-5">Create Extension</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Extension Number * (3-6 digits)</label>
            <input className="input" pattern="\d{3,6}" placeholder="e.g. 101" value={form.extensionNumber} onChange={(e) => setForm({ ...form, extensionNumber: e.target.value })} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Display Name</label>
            <input className="input" placeholder="e.g. Sales Desk 1" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Assign to User (optional)</label>
            <select className="input" value={form.assignedUserId} onChange={(e) => setForm({ ...form, assignedUserId: e.target.value })}>
              <option value="">Not assigned</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.email})</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Creating...' : 'Create Extension'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OrgExtensionsPage() {
  const [extensions, setExtensions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchExts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/extensions');
      setExtensions(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchExts(); }, []);

  const handleDelete = async (id, num) => {
    if (!window.confirm(`Delete extension ${num}?`)) return;
    try { await api.delete(`/extensions/${id}`); toast.success('Deleted'); fetchExts(); }
    catch (err) { toast.error(err.response?.data?.error || 'Error'); }
  };

  const handleRegenPwd = async (id) => {
    if (!window.confirm('Regenerate SIP password? The extension will need to re-register.')) return;
    try {
      await api.post(`/extensions/${id}/regenerate-password`);
      toast.success('SIP password regenerated');
      fetchExts();
    } catch { toast.error('Error'); }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Extensions</h1>
          <p className="text-sm text-slate-500 mt-0.5">{extensions.length} SIP extensions</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Extension
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Extension</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">SIP Username</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">SIP Password</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Assigned User</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="text-center py-10 text-slate-400">Loading...</td></tr>
              : extensions.length === 0 ? <tr><td colSpan={6} className="text-center py-10 text-slate-400">No extensions yet. Create your first one!</td></tr>
              : extensions.map((ext) => (
                <tr key={ext.id} className="table-row">
                  <td className="px-4 py-3">
                    <p className="font-bold text-primary-600 text-lg">{ext.extension_number}</p>
                    <p className="text-xs text-slate-400">{ext.display_name}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-700">{ext.sip_username}</span>
                      <button onClick={() => copyToClipboard(ext.sip_username)} className="text-slate-400 hover:text-slate-600"><Copy size={12} /></button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-700">••••••••</span>
                      <button onClick={() => copyToClipboard(ext.sip_password)} className="text-slate-400 hover:text-slate-600" title="Copy password"><Copy size={12} /></button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {ext.first_name ? (
                      <div className="flex items-center gap-1.5">
                        <UserCheck size={14} className="text-green-500" />
                        <span className="text-xs text-slate-700">{ext.first_name} {ext.last_name}</span>
                      </div>
                    ) : <span className="text-slate-300 text-xs">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${ext.status === 'active' ? 'badge-green' : 'badge-gray'}`}>{ext.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => handleRegenPwd(ext.id)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500" title="Regenerate SIP password"><RefreshCw size={15} /></button>
                      <button onClick={() => handleDelete(ext.id, ext.extension_number)} className="p-1.5 rounded hover:bg-red-50 text-red-400"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {showModal && <ExtModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); fetchExts(); }} />}
    </div>
  );
}
