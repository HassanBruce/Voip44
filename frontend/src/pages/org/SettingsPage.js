import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import api from '../../services/api';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);

  const handlePwdChange = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) return toast.error('Passwords do not match');
    if (pwdForm.newPassword.length < 8) return toast.error('Password must be at least 8 characters');
    setLoading(true);
    try {
      await api.post('/auth/change-password', { currentPassword: pwdForm.currentPassword, newPassword: pwdForm.newPassword });
      toast.success('Password changed successfully');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Manage your account settings</p>
      </div>

      <div className="card">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Profile Information</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-500 text-xs mb-1">Full Name</p>
            <p className="font-medium">{user?.firstName} {user?.lastName}</p>
          </div>
          <div>
            <p className="text-slate-500 text-xs mb-1">Email</p>
            <p className="font-medium">{user?.email}</p>
          </div>
          <div>
            <p className="text-slate-500 text-xs mb-1">Role</p>
            <p className="font-medium capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          <div>
            <p className="text-slate-500 text-xs mb-1">Organization</p>
            <p className="font-medium">{user?.orgName || '—'}</p>
          </div>
        </div>
      </div>

      {user?.extension && (
        <div className="card">
          <h2 className="text-base font-semibold text-slate-900 mb-4">SIP Configuration</h2>
          <p className="text-xs text-slate-500 mb-3">Use these settings to configure your softphone (Zoiper, Linphone, etc.)</p>
          <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-xl">
            <div>
              <p className="text-slate-500 text-xs mb-1">Extension Number</p>
              <p className="font-mono font-bold text-primary-600">{user.extension.number}</p>
            </div>
            <div>
              <p className="text-slate-500 text-xs mb-1">SIP Username</p>
              <p className="font-mono">{user.extension.sipUsername}</p>
            </div>
            <div>
              <p className="text-slate-500 text-xs mb-1">SIP Password</p>
              <p className="font-mono">{user.extension.sipPassword}</p>
            </div>
            <div>
              <p className="text-slate-500 text-xs mb-1">SIP Server</p>
              <p className="font-mono text-slate-400">Ask your administrator</p>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Change Password</h2>
        <form onSubmit={handlePwdChange} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Current Password</label>
            <input type="password" className="input" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">New Password (min 8 chars)</label>
            <input type="password" className="input" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} required minLength={8} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Confirm New Password</label>
            <input type="password" className="input" value={pwdForm.confirmPassword} onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })} required />
          </div>
          <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving...' : 'Update Password'}</button>
        </form>
      </div>
    </div>
  );
}
