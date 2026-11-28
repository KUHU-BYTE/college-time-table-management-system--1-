import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { extractErrorMessage } from '../services/api';
import { UserRole } from '../types';

const CAMPUS_BACKDROP = '/src/assets/images/login_campus_backdrop_1795847576302.jpg';

const ROLE_OPTIONS: { role: UserRole; label: string; hint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { role: 'ADMIN', label: 'Admin', hint: 'admin@college.edu', icon: ShieldCheck },
  { role: 'FACULTY', label: 'Faculty', hint: 'faculty1@college.edu', icon: UserCheck },
  { role: 'STUDENT', label: 'Student', hint: 'student1@college.edu', icon: Users },
];

export const LoginPage: React.FC = () => {
  const { needsSetup, login, bootstrap } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<UserRole>('ADMIN');
  const [identifier, setIdentifier] = useState('admin@college.edu');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-run initial setup state
  const [setupEmail, setSetupEmail] = useState('admin@college.edu');
  const [setupName, setSetupName] = useState('Dr. S. K. Sharma');
  const [setupPassword, setSetupPassword] = useState('');
  const [seedDemoAccounts, setSeedDemoAccounts] = useState(true);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState('');
  const [forgotError, setForgotError] = useState('');

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    if (role === 'ADMIN') setIdentifier('admin@college.edu');
    if (role === 'FACULTY') setIdentifier('faculty1@college.edu');
    if (role === 'STUDENT') setIdentifier('student1@college.edu');
  };

  const redirectByRole = (role: UserRole) => {
    if (role === 'ADMIN') navigate('/admin');
    else if (role === 'FACULTY') navigate('/faculty');
    else navigate('/student');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your email/username and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedInUser = await login(identifier.trim(), password, selectedRole);
      redirectByRole(loggedInUser.role);
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!setupEmail.trim() || setupPassword.length < 6) {
      setError('Enter a valid email and a password with at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const adminUser = await bootstrap({
        email: setupEmail.trim(),
        fullName: setupName.trim() || 'System Administrator',
        password: setupPassword,
        seedDemoAccounts,
      });
      redirectByRole(adminUser.role);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to initialize administrator account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotStatus('');
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', {
        email: forgotEmail,
      });
      setForgotStatus(res.data.message);
    } catch (err) {
      setForgotError(extractErrorMessage(err, 'Could not submit reset request.'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Architectural College Panel */}
      <div className="relative lg:w-1/2 min-h-[260px] lg:min-h-screen bg-[#0F1E36] flex flex-col justify-between p-8 sm:p-12 overflow-hidden">
        <img
          src={CAMPUS_BACKDROP}
          alt="Modern university academic campus quadrangle"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B172A] via-[#0F1E36]/80 to-[#0F1E36]/60" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-base font-bold text-white tracking-tight block">EduSchedule</span>
            <span className="text-xs text-blue-200">Academic Operations Platform</span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg my-8 lg:my-0">
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight text-balance">
            College Time Table Management System
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed">
            Unified academic scheduling for Administrators, Faculty, and Students. Build conflict-free weekly timetables, balance room capacities, and publish live class schedules in seconds.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
            <div>
              <p className="text-xl font-bold text-white tabular-nums">3 Portals</p>
              <p className="text-xs text-slate-300 mt-0.5">Admin · Faculty · Student</p>
            </div>
            <div>
              <p className="text-xl font-bold text-white tabular-nums">0 Conflicts</p>
              <p className="text-xs text-slate-300 mt-0.5">Real-time slot checks</p>
            </div>
            <div>
              <p className="text-xl font-bold text-white tabular-nums">PDF & CSV</p>
              <p className="text-xs text-slate-300 mt-0.5">Instant timetable export</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Academic Year 2026–2027 · Role-Based Access Control
        </p>
      </div>

      {/* Right Authentication Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-7 sm:p-8">
          {needsSetup ? (
            <>
              <div className="mb-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 mb-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>First-Time Institution Setup</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Create Administrator Account</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Set your administrator password to initialize the system and unlock all dashboards.
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleBootstrapSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Administrator Full Name
                  </label>
                  <input
                    type="text"
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    placeholder="Dr. S. K. Sharma"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Administrator Email
                  </label>
                  <input
                    type="email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    placeholder="admin@college.edu"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Choose Password (min. 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      required
                      minLength={6}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      placeholder="Create a secure password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedDemoAccounts}
                    onChange={(e) => setSeedDemoAccounts(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    Also enable sample Faculty (<span className="font-mono text-slate-800">faculty1@college.edu</span>) and Student (<span className="font-mono text-slate-800">student1@college.edu</span>) portal logins with this password for testing.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {submitting ? 'Initializing System...' : 'Initialize & Enter Admin Dashboard'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Sign in to Portal</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Select your role and enter your college credentials.
                </p>
              </div>

              {/* Role Selector Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedRole === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => handleRoleSwitch(opt.role)}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                        active
                          ? 'bg-blue-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {selectedRole === 'FACULTY'
                      ? 'Faculty Email or Faculty ID (e.g. FAC-101)'
                      : selectedRole === 'STUDENT'
                        ? 'Student Email, ID, or Enrollment No.'
                        : 'Email or Username'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      placeholder={
                        ROLE_OPTIONS.find((r) => r.role === selectedRole)?.hint || 'email@college.edu'
                      }
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(identifier.includes('@') ? identifier : '');
                        setForgotStatus('');
                        setForgotError('');
                        setForgotOpen(true);
                      }}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {submitting ? 'Signing in...' : `Login as ${selectedRole.charAt(0) + selectedRole.slice(1).toLowerCase()}`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Password Recovery</h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Enter your registered college email address. The College Administrator will receive a notification to reset your portal credentials.
            </p>

            {forgotStatus && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{forgotStatus}</span>
              </div>
            )}
            {forgotError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{forgotError}</span>
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                required
                placeholder="your.email@college.edu"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Notify Administrator
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
