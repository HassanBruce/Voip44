import React, { useEffect, useState } from 'react';
import { Plus, Link, Unlink } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

export default function DIDsPage() {
  const [dids, setDids] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addForm, setAddForm] = useState({ number: '', countryCode: '', provider: '', monthlyCost: '' });
  const [showAdd, setShowAdd] = useState(false);

  const fetch = async () => {
    setLoading(true);
    const [didsRes, orgsRes] = await Promise.all([api.get('/dids'), api.get('/organizations', { params: { limit: 200 } })]);
    setDids(didsRes.data);
    setOrgs(orgsRes.data.data || []);
    setLoading(false);
  };

  useEffect(() => { fetch(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post('/dids', addForm);
      toast.success('DID number added');
      setShowAdd(false);
      setAddForm({ number: '', countryCode: '', provider: '', monthlyCost: '' });
      fetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    }
  };

  const handleAssign = async (id) => {
    const orgId = window.prompt('Enter Organization ID to assign:');
    if (!orgId) return;
    try {
      await api.post(`/dids/${id}/assign`, { organizationId: orgId });
      toast.success('DID assigned');
      fetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    }
  };

  const handleRelease = async (id) => {
    if (!window.confirm('Release this DID number?')) return;
    try {
      await api.post(`/dids/${id}/release`);
      toast.success('DID released');
      fetch();
    } catch (err) {
      toast.error('Error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">DID Numbers</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage phone numbers assigned to organizations</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add DID Number
        </button>
      </div>

      {showAdd && (
        <div className="card">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Add New DID Number</h3>
          <form onSubmit={handleAdd} className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <input className="input" placeholder="+1234567890" value={addForm.number} onChange={(e) => setAddForm({ ...addForm, number: e.target.value })} required />
            <input className="input" placeholder="Country (e.g. US)" value={addForm.countryCode} onChange={(e) => setAddForm({ ...addForm, countryCode: e.target.value })} />
            <input className="input" placeholder="Provider (e.g. Telnyx)" value={addForm.provider} onChange={(e) => setAddForm({ ...addForm, provider: e.target.value })} />
            <input type="number" step="0.01" className="input" placeholder="Monthly cost $" value={addForm.monthlyCost} onChange={(e) => setAddForm({ ...addForm, monthlyCost: e.target.value })} />
            <button type="submit" className="btn-primary">Add</button>
          </form>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Number</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Country</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Provider</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Monthly Cost</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Assigned To</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">Loading...</td></tr>
              : dids.length === 0 ? <tr><td colSpan={7} className="text-center py-10 text-slate-400">No DID numbers added yet</td></tr>
              : dids.map((d) => (
                <tr key={d.id} className="table-row">
                  <td className="px-4 py-3 font-mono font-medium text-slate-900">{d.number}</td>
                  <td className="px-4 py-3 text-slate-600">{d.country_code || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{d.provider || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">${parseFloat(d.monthly_cost || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{d.org_name || '—'}</td>
                  <td className="px-4 py-3"><span className={`badge ${d.status === 'assigned' ? 'badge-green' : d.status === 'available' ? 'badge-blue' : 'badge-red'}`}>{d.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 justify-end">
                      {d.status === 'available'
                        ? <button onClick={() => handleAssign(d.id)} className="p-1.5 rounded hover:bg-green-50 text-green-600" title="Assign"><Link size={15} /></button>
                        : <button onClick={() => handleRelease(d.id)} className="p-1.5 rounded hover:bg-red-50 text-red-400" title="Release"><Unlink size={15} /></button>
                      }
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
