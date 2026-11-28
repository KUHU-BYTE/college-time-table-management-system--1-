import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, UserCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { AuthUser } from '../types';

export const ProfilePage: React.FC = () => {
  const [userInfo, setUserInfo] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Record<string, string | number> | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<{ user: AuthUser; profile: Record<string, string | number> | null }>(
          '/auth/me'
        );
        setUserInfo(res.data.user);
        setProfile(res.data.profile);
      } catch {
        // ignore
      }
    })();
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await api.post<{ message: string }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setFeedback({ type: 'success', text: res.data.message });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setFeedback({ type: 'error', text: extractErrorMessage(err, 'Failed to change password.') });
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-4">
          <UserCircle className="w-8 h-8 text-blue-700" />
          <div>
            <h2 className="text-xl font-bold text-slate-900">{userInfo?.fullName || 'Account Profile'}</h2>
            <p className="text-xs text-slate-500">
              {userInfo?.email} · Role: {userInfo?.role}
            </p>
          </div>
        </div>

        {profile && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
            {Object.entries(profile)
              .filter(([k]) => !['id', 'user_id', 'course_id', 'semester_id', 'section_id', 'created_at'].includes(k))
              .map(([k, v]) => (
                <div key={k}>
                  <p className="text-slate-400 capitalize">{k.replace(/_/g, ' ')}</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{String(v)}</p>
                </div>
              ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-4 h-4 text-blue-700" />
          <h3 className="text-base font-bold text-slate-900">Change Password</h3>
        </div>

        {feedback && (
          <div
            className={`mb-4 p-3 rounded-lg border text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min. 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};
