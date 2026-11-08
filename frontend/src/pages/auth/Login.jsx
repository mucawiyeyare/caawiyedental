import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  Lock,
  User,
  Users,
  AlertCircle,
  LogIn,
  Eye,
  EyeOff,
  Shield,
  Calendar,
  X
} from 'lucide-react';

const REMEMBER_KEY = 'sodmas_remember_username';

/* ==========================================================================
   TOOTH ICON WITH ORBITAL SWOOSH (Matches Reference Logo)
   ========================================================================== */
const SodmasLogo = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M32 20C21 20 17 28 17 38C17 53 23 66 27 80C29 86 33 89 37 89C42 89 43 81 45 73C47 65 53 65 55 73C57 81 58 89 63 89C67 89 71 86 73 80C77 66 83 53 83 38C83 28 79 20 68 20C59 20 54 26 50 26C46 26 41 20 32 20Z"
      stroke="#0284c7"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse
      cx="50"
      cy="53"
      rx="44"
      ry="14"
      transform="rotate(-18 50 53)"
      stroke="#0284c7"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
  </svg>
);

/* ==========================================================================
   MINI OUTLINE TOOTH ICON (For Feature & Bottom Banner)
   ========================================================================== */
const ToothIcon = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 3C4.5 3 3.5 5 3.5 7.5C3.5 11 5 14 6 17C6.5 18.5 7.5 19 8.5 19C9.5 19 9.8 17 10.2 15C10.7 13 13.3 13 13.8 15C14.2 17 14.5 19 15.5 19C16.5 19 17.5 18.5 18 17C19 14 20.5 11 20.5 7.5C20.5 5 19.5 3 17 3C15 3 14 4.5 12 4.5C10 4.5 9 3 7 3Z" />
  </svg>
);

const Login = () => {
  const [username, setUsername] = useState(() => localStorage.getItem(REMEMBER_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBER_KEY)));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const usernameRef = useRef(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    const res = await login(username, password);
    setLoading(false);

    if (res.success) {
      if (rememberMe) localStorage.setItem(REMEMBER_KEY, username);
      else localStorage.removeItem(REMEMBER_KEY);

      if (res.user?.is_super_admin || res.user?.role === 'Super Admin') {
        navigate('/super-admin/tenants');
      } else {
        navigate('/dashboard');
      }
    } else {
      setError(res.message);
    }
  };

  const handleAdminClick = () => {
    if (username && password) {
      handleSubmit();
    } else {
      usernameRef.current?.focus();
    }
  };

  return (
    <div className="h-screen w-full flex flex-col md:flex-row bg-[#f4f7fc] font-sans relative overflow-hidden">
      {/* ==================================================================
          LEFT COLUMN: BRANDING & CLINICAL HERO (Compact Full-Height Split)
          ================================================================== */}
      <div
        className="relative hidden md:flex md:w-1/2 h-full flex-col justify-between px-10 lg:px-14 py-8 lg:py-10 overflow-hidden bg-[#edf6fe]"
        style={{
          backgroundImage: "url('/dental-chair-clean.png')",
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right bottom',
          backgroundSize: 'contain'
        }}
      >
        {/* Subtle Light Gradient Overlay on left for crisp readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#edf6fe] via-[#edf6fe]/85 to-transparent pointer-events-none" />

        {/* Top Logo & Slogan */}
        <div className="relative z-10 flex items-center gap-3 pt-2">
          <SodmasLogo className="w-10 h-10 shrink-0 drop-shadow-xs" />
          <div>
            <h2 className="text-xl font-black text-blue-600 tracking-tight leading-none">
              SODMAS
            </h2>
            <p className="text-[11px] text-slate-500 font-medium tracking-tight mt-0.5">
              Healthy Smiles, Brighter Tomorrow
            </p>
          </div>
        </div>

        {/* Middle: Headline, Description & 3 Feature Badges */}
        <div className="relative z-10 space-y-4 my-auto max-w-sm pb-14">
          <div>
            <h1 className="text-2xl lg:text-[32px] font-black text-slate-900 leading-[1.14] tracking-tight">
              Your Smile
              <br />
              <span className="text-slate-900">Our Priority</span>
            </h1>
            <p className="text-xs lg:text-[13px] text-slate-600 font-medium mt-2.5 leading-relaxed">
              We provide modern dental care with compassion, technology and expertise.
            </p>
          </div>

          {/* 3 Feature Bullets */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100/80 border border-blue-200/80 flex items-center justify-center text-blue-600 shrink-0">
                <ToothIcon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 leading-tight">Quality Care</p>
                <p className="text-[11px] text-slate-500 font-medium">For a healthier smile</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100/80 border border-blue-200/80 flex items-center justify-center text-blue-600 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 leading-tight">Trusted Professionals</p>
                <p className="text-[11px] text-slate-500 font-medium">Experienced & caring team</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100/80 border border-blue-200/80 flex items-center justify-center text-blue-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 leading-tight">Easy Appointments</p>
                <p className="text-[11px] text-slate-500 font-medium">Save time, book online</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Wave Graphic with Motto */}
        <div className="absolute bottom-0 left-0 right-0 w-full pointer-events-none z-10">
          <svg viewBox="0 0 500 140" preserveAspectRatio="none" className="w-full h-20 lg:h-24 block">
            <path
              d="M 0,60 C 130,5 260,95 500,30 L 500,140 L 0,140 Z"
              fill="#38bdf8"
              fillOpacity="0.45"
            />
            <path
              d="M 0,80 C 150,35 280,110 500,65 L 500,140 L 0,140 Z"
              fill="#0284c7"
            />
          </svg>
          <div className="absolute bottom-3 left-8 lg:left-10 flex items-center gap-2.5 text-white">
            <ToothIcon className="w-4 h-4 text-white/95" />
            <div className="text-[11px] leading-tight font-medium text-white/95">
              <span className="block font-bold">Better Oral Health</span>
              <span className="italic text-[10px] text-white/85">for a Brighter Future</span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================
          RIGHT COLUMN: COMPACT ELEVATED SIGN IN CARD (Matches Reference)
          ================================================================== */}
      <div className="w-full md:w-1/2 h-full flex items-center justify-center p-4 sm:p-6 bg-[#f4f7fc]">
        <div className="w-full max-w-[380px]">
          {/* Mobile-Only Header Brand */}
          <div className="md:hidden flex items-center justify-center gap-2.5 mb-4">
            <SodmasLogo className="w-8 h-8 shrink-0" />
            <div>
              <span className="text-lg font-black text-blue-600">SODMAS</span>
              <p className="text-[11px] text-slate-400 font-medium">Healthy Smiles, Brighter Tomorrow</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgba(15,35,95,0.07)] border border-slate-100/90 px-6 sm:px-7 py-6 sm:py-7">
            {/* Centered Header */}
            <div className="text-center mb-5">
              <h2 className="text-xl sm:text-[22px] font-bold text-[#0f1f4b] tracking-tight">
                Welcome Back!
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Login to your account to continue
              </p>
            </div>

            {/* Error Notice */}
            {error && (
              <div className="flex items-center gap-2 p-2.5 mb-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Username */}
              <div>
                <label htmlFor="login-username" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    ref={usernameRef}
                    id="login-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/15 focus:border-[#0d47c4] transition"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-9 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/15 focus:border-[#0d47c4] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition cursor-pointer"
                    tabIndex={-1}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember me + Forgot Password? */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0d47c4] cursor-pointer"
                  />
                  <span className="text-xs text-slate-600">Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs font-semibold text-[#0d47c4] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Primary Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#0d47c4] hover:bg-[#0a3ca8] active:scale-[0.99] text-white text-xs font-semibold rounded-lg shadow-sm shadow-blue-700/20 transition disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Login</span>
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-0.5">
                <div className="flex-1 h-px bg-slate-100" />
                <span className="text-[11px] text-slate-400">or</span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              {/* Secondary Button: Login as Admin */}
              <button
                type="button"
                onClick={handleAdminClick}
                className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200/90 text-[#1e3a8a] text-xs font-semibold rounded-lg transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4 text-[#0d47c4]" />
                <span>Login as Admin</span>
              </button>
            </form>

            {/* Card Footer */}
            <p className="text-center text-[11px] text-slate-500 mt-5">
              © {new Date().getFullYear()} SODMAS Dental Management System. All rights reserved.
            </p>
          </div>
        </div>
      </div>

      {/* ==================================================================
          MODAL: FORGOT PASSWORD
          ================================================================== */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-2xl border border-slate-100 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-bold text-slate-800 text-sm">Password Recovery</span>
              <button
                onClick={() => setShowForgotModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              For security in multi-tenant dental systems, password resets are handled by your <strong>Clinic Administrator</strong> or <strong>SODMAS Platform Super Admin</strong>.
            </p>
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs space-y-1">
              <p className="font-bold">Contact Support:</p>
              <p className="text-[11px]">Email: support@sodmas.org</p>
              <p className="text-[11px]">Phone: +252 61 2339093</p>
            </div>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="w-full py-2 bg-[#0d47c4] text-white font-bold rounded-xl text-xs cursor-pointer hover:bg-[#0a3ca8] transition"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
