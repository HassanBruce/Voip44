import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

function PlanModal({ plan, onClose, onSaved }) {
  const [form, setForm] = useState(plan ? {
    name: plan.name, description: plan.description || '', price: plan.price,
    billingCycle: plan.billing_cycle, maxExtensions: plan.max_extensions,
    maxConcurrentCalls: plan.max_concurrent_calls, minutesIncluded: plan.minutes_included || 0,
    features: (plan.features || []).join('\n'), isActive: plan.is_active,
  } : {
    name: '', description: '', price: '', billingCycle: 'monthly',
    maxExtensions: 5, maxConcurrentCalls: 2, minutesIncluded: 0,
    features: '', isActive: true,
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const payload = {
      ...form,
      price: parseFloat(form.price),
      maxExtensions: parseInt(form.maxExtensions),
      maxConcurrentCalls: parseInt(form.maxConcurrentCalls),
      minutesIncluded: parseInt(form.minutesIncluded),
      features: form.features.split('\n').map((f) => f.trim()).filter(Boolean),
    };
    try {
      if (plan) {
        await api.patch(`/plans/${plan.id}`, payload);
        toast.success('Plan updated');
      } else {
        await api.post('/plans', payload);
        toast.success('Plan created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-xl">
        <h2 className="text-lg font-bold text-slate-900 mb-5">{plan ? 'Edit Plan' : 'New Plan'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Plan Name *</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Price ($/month) *</label>
              <input type="number" step="0.01" min="0" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Max Extensions</label>
              <input type="number" min="1" className="input" value={form.maxExtensions} onChange={(e) => setForm({ ...form, maxExtensions: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Concurrent Calls</label>
              <input type="number" min="1" className="input" value={form.maxConcurrentCalls} onChange={(e) => setForm({ ...form, maxConcurrentCalls: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Minutes Included</label>
              <input type="number" min="0" className="input" value={form.minutesIncluded} onChange={(e) => setForm({ ...form, minutesIncluded: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Features (one per line)</label>
            <textarea className="input" rows={4} value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} placeholder="Web Dialer&#10;Call Recording&#10;IVR Support" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="isActive" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="rounded" />
            <label htmlFor="isActive" className="text-sm text-slate-700">Active (visible to customers)</label>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving...' : 'Save Plan'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const res = await api.get('/plans/all');
      setPlans(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPlans(); }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this plan?')) return;
    try {
      await api.delete(`/plans/${id}`);
      toast.success('Plan deleted');
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Plans & Packages</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage pricing plans for organizations</p>
        </div>
        <button onClick={() => setModal('create')} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Plan
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.map((plan) => (
            <div key={plan.id} className={`card relative ${!plan.is_active ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                  <p className="text-sm text-slate-500">{plan.description}</p>
                </div>
                <span className={`badge ${plan.is_active ? 'badge-green' : 'badge-gray'}`}>
                  {plan.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="mb-4">
                <span className="text-3xl font-bold text-primary-600">${parseFloat(plan.price).toFixed(2)}</span>
                <span className="text-slate-400 text-sm">/{plan.billing_cycle}</span>
              </div>
              <div className="space-y-1.5 text-sm text-slate-600 mb-4">
                <p>📞 {plan.max_extensions} Extensions</p>
                <p>🔄 {plan.max_concurrent_calls} Concurrent Calls</p>
                <p>⏱ {plan.minutes_included.toLocaleString()} Minutes Included</p>
                <p>🏢 {plan.org_count || 0} Organizations using this</p>
              </div>
              {plan.features && plan.features.length > 0 && (
                <ul className="space-y-1 text-xs text-slate-500 mb-4">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <CheckCircle size={12} className="text-green-500 flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2 pt-3 border-t border-slate-100">
                <button onClick={() => setModal(plan)} className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-xs">
                  <Pencil size={13} /> Edit
                </button>
                <button onClick={() => handleDelete(plan.id)} className="btn-danger flex-1 flex items-center justify-center gap-1.5 text-xs">
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <PlanModal
          plan={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); fetchPlans(); }}
        />
      )}
    </div>
  );
}
