import React, { useEffect, useState } from 'react';
import { Plus, Search, Building2, Pencil, Trash2, Power } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

function OrgModal({ org, plans, onClose, onSaved }) {
  const [form, setForm] = useState(
    org || { name: '', email: '', slug: '', phone: '', address: '', planId: '' }
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (org) {
        await api.patch(`/organizations/${org.id}`, form);
        toast.success('Organization updated');
      } else {
        await api.post('/organizations', form);
        toast.success('Organization created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error saving');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
        <h2 className="text-lg font-bold text-slate-900 mb-5">{org ? 'Edit Organization' : 'New Organization'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Organization Name *</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Slug * (e.g. my-company)</label>
              <input className="input" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })} pattern="[a-z0-9-]+" required disabled={!!org} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
            <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required disabled={!!org} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
              <input className="input" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Plan *</label>
              <select className="input" value={form.planId || form.plan_id || ''} onChange={(e) => setForm({ ...form, planId: e.target.value })} required={!org}>
                <option value="">Select plan</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — ${p.price}/mo</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
            <textarea className="input" rows={2} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? 'Saving...' : org ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState([]);
  const [plans, setPlans] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const fetchOrgs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/organizations', { params: { page, limit: 20, search } });
      setOrgs(res.data.data);
      setTotal(res.data.total);
    } catch (err) {
      toast.error('Failed to load organizations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { api.get('/plans').then((r) => setPlans(r.data)); }, []);
  useEffect(() => { fetchOrgs(); }, [page, search]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete organization "${name}"? This will delete all users and data.`)) return;
    try {
      await api.delete(`/organizations/${id}`);
      toast.success('Deleted');
      fetchOrgs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    }
  };

  const handleStatus = async (id, current) => {
    const status = current === 'active' ? 'suspended' : 'active';
    try {
      await api.patch(`/organizations/${id}/status`, { status });
      toast.success(`Organization ${status}`);
      fetchOrgs();
    } catch (err) {
      toast.error('Error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organizations</h1>
          <p className="text-sm text-slate-500 mt-0.5">{total} total organizations</p>
        </div>
        <button onClick={() => setModal('create')} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Organization
        </button>
      </div>

      <div className="card p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            className="input pl-9"
            placeholder="Search organizations..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Plan</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Users</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Created</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-12 text-slate-400">Loading...</td></tr>
            ) : orgs.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-slate-400">No organizations found</td></tr>
            ) : orgs.map((org) => (
              <tr key={org.id} className="table-row">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Building2 size={16} className="text-primary-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{org.name}</p>
                      <p className="text-xs text-slate-400">{org.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{org.plan_name || <span className="text-slate-300">—</span>}</td>
                <td className="px-4 py-3 text-slate-600">{org.user_count}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${org.status === 'active' ? 'badge-green' : org.status === 'suspended' ? 'badge-red' : 'badge-gray'}`}>
                    {org.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">{new Date(org.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 justify-end">
                    <button onClick={() => setModal(org)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500"><Pencil size={15} /></button>
                    <button onClick={() => handleStatus(org.id, org.status)} className={`p-1.5 rounded hover:bg-slate-100 ${org.status === 'active' ? 'text-amber-500' : 'text-green-500'}`}><Power size={15} /></button>
                    <button onClick={() => handleDelete(org.id, org.name)} className="p-1.5 rounded hover:bg-red-50 text-red-400"><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total > 20 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">Page {page} of {Math.ceil(total / 20)}</p>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary text-xs py-1 px-3">Prev</button>
              <button disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(p => p + 1)} className="btn-secondary text-xs py-1 px-3">Next</button>
            </div>
          </div>
        )}
      </div>

      {modal && (
        <OrgModal
          org={modal === 'create' ? null : modal}
          plans={plans}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); fetchOrgs(); }}
        />
      )}
    </div>
  );
}
