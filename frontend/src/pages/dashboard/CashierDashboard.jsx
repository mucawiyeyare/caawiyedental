import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  getDashboardStatsApi,
  getAppointmentsApi,
  getInvoicesApi,
  getVisitsApi,
  getLabRequestsApi
} from '../../api/endpoints.js';
import ReceiptModal from '../../components/ui/ReceiptModal.jsx';
import {
  DollarSign,
  CreditCard,
  CalendarDays,
  Users,
  CheckCircle2,
  Clock,
  Printer,
  ArrowRight,
  Receipt,
  Sparkles,
  AlertCircle
} from 'lucide-react';

/* ==========================================================================
   HELPERS & STYLES
   ========================================================================== */
const CARD_CLASS =
  'bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.06)]';

const formatMoney = (val, decimals = 2) =>
  `$${(Number(val) || 0).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;

const toLocalDateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const formatApptTime = (t) => {
  if (!t) return '--:--';
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(t).trim());
  if (!m) return t;
  let h = parseInt(m[1], 10);
  let suffix = m[3]?.toUpperCase();
  if (!suffix) {
    suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
  }
  return `${String(h).padStart(2, '0')}:${m[2]} ${suffix}`;
};

const APPT_STATUS_STYLES = {
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
  Confirmed: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
  'Checked In': 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400',
  Scheduled: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
  Cancelled: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400',
  'No Show': 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
};

const STAT_SCHEMES = {
  green: { tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300', stroke: '#16a34a' },
  amber: { tile: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300', stroke: '#f59e0b' },
  blue: { tile: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300', stroke: '#2563eb' },
  violet: { tile: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300', stroke: '#7c3aed' }
};

const CashierStatCard = ({ icon: Icon, label, value, footer, footerTone = 'positive', color = 'green', onClick }) => {
  const scheme = STAT_SCHEMES[color] || STAT_SCHEMES.green;
  const footerClass =
    footerTone === 'warning'
      ? 'text-amber-600 dark:text-amber-400'
      : footerTone === 'neutral'
      ? 'text-slate-500 dark:text-slate-400'
      : 'text-emerald-600 dark:text-emerald-400';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${CARD_CLASS} p-5 text-left flex flex-col justify-between transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer`}
    >
      <div className="flex items-start gap-4">
        <div className={`w-12 h-12 rounded-xl ${scheme.tile} flex items-center justify-center shrink-0`}>
          <Icon className="w-[22px] h-[22px] stroke-[1.9]" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 leading-snug">{label}</p>
          <p className="text-[26px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight mt-0.5">{value}</p>
          <p className={`text-xs font-semibold mt-1.5 ${footerClass}`}>{footer}</p>
        </div>
      </div>
    </button>
  );
};

/* ==========================================================================
   CASHIER & RECEPTIONIST DASHBOARD
   ========================================================================== */
const CashierDashboard = () => {
  const { user, tenant } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [todayInvoices, setTodayInvoices] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [waitingVisits, setWaitingVisits] = useState([]);
  const [todayPatientsCount, setTodayPatientsCount] = useState(0);
  const [todayLabCount, setTodayLabCount] = useState(0);
  const [selectedPaymentForReceipt, setSelectedPaymentForReceipt] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadCashierData = async () => {
      setLoading(true);
      const todayKey = toLocalDateKey(new Date());

      try {
        const [statsRes, apptsRes, invsRes, visitsRes, labRes] = await Promise.all([
          getDashboardStatsApi().catch(() => ({ data: { data: {} } })),
          getAppointmentsApi({ date: todayKey }).catch(() => ({ data: { data: [] } })),
          getInvoicesApi({ limit: 50 }).catch(() => ({ data: { data: [] } })),
          getVisitsApi({ limit: 200 }).catch(() => ({ data: { data: [] } })),
          getLabRequestsApi({ limit: 200 }).catch(() => ({ data: { data: [] } }))
        ]);

        if (cancelled) return;

        const sData = statsRes.data?.data || {};
        setStats(sData);

        // Appointments for today
        const appts = apptsRes.data?.data || [];
        setAppointments(appts);

        // Extract today's pending invoices
        const allInvs = invsRes.data?.data || [];
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const todayPending = allInvs.filter((inv) => {
          const invDate = new Date(inv.createdAt);
          const isToday = invDate >= startOfToday;
          const hasBalance = (Number(inv.balance) || 0) > 0;
          return isToday && hasBalance && inv.status !== 'Paid' && inv.status !== 'Cancelled';
        });
        setTodayInvoices(todayPending);

        // Payments recorded today
        if (sData.todayRecentPayments && sData.todayRecentPayments.length > 0) {
          setRecentPayments(sData.todayRecentPayments);
        }

        // Today's visits (all statuses) — count unique patients seen today
        const allVisits = visitsRes.data?.data || [];
        const todayVisits = allVisits.filter((v) => {
          const vDate = new Date(v.createdAt || v.visit_date);
          return vDate >= startOfToday;
        });
        setWaitingVisits(todayVisits);
        setTodayPatientsCount(todayVisits.length);

        // Today's lab requests
        const allLab = labRes.data?.data || [];
        const todayLab = allLab.filter((lr) => {
          const lDate = new Date(lr.createdAt || lr.requested_at);
          return lDate >= startOfToday;
        });
        setTodayLabCount(todayLab.length);

      } catch (err) {
        console.error('Error loading Cashier Dashboard data:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCashierData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Today's metrics (strictly today only, zero all-time revenue)
  const todayRevenue = stats?.financials?.todayRevenue ?? 0;
  const todayPendingTotal = stats?.financials?.todayPendingTotal ?? todayInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0);
  const todayPendingCount = stats?.financials?.todayPendingCount ?? todayInvoices.length;
  const todayTransactionsCount = stats?.financials?.todayTransactionsCount ?? recentPayments.length;
  const todayApptsCount = appointments.length;
  const waitingPatientsCount = waitingVisits.length;
  // todayPatientsCount and todayLabCount set via setState in useEffect

  const todayDateFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="space-y-6 pb-12 font-sans">
      
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
              Cashier & Reception Desk
            </span>
            <span className="text-xs text-slate-400 font-mono">Shift Active</span>
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white tracking-tight mt-1">
            Cashier Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Welcome back, {user?.full_name || user?.username || 'Cashier'}! Live shift summary and patient cashier flow.
          </p>
        </div>

        {/* Date badge */}
        <div className="flex items-center gap-2.5 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
          <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{todayDateFormatted}</span>
        </div>
      </div>

      {/* ── KPI Cards: Today's Patients & Lab Tests Only ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

        {/* 1. Today's Patients */}
        <CashierStatCard
          icon={Users}
          color="blue"
          label="Today's Patients"
          value={todayPatientsCount.toLocaleString()}
          footer={`${todayPatientsCount} patient${todayPatientsCount === 1 ? '' : 's'} seen today`}
          footerTone="neutral"
          onClick={() => navigate('/patients')}
        />

        {/* 2. Total Lab Tests Today */}
        <CashierStatCard
          icon={Clock}
          color="violet"
          label="Lab Tests Today"
          value={todayLabCount.toLocaleString()}
          footer="Total laboratory tests requested today"
          footerTone="neutral"
          onClick={() => navigate('/lab')}
        />

      </div>

      {/* ── Quick Links ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Patients & History', path: '/patients', color: 'bg-blue-50 hover:bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300', icon: Users },
          { label: 'Pharmacy', path: '/pharmacy', color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300', icon: CheckCircle2 },
          { label: 'Laboratory', path: '/lab', color: 'bg-violet-50 hover:bg-violet-100 text-violet-800 dark:bg-violet-950/40 dark:text-violet-300', icon: AlertCircle }
        ].map(({ label, path, color, icon: Icon }) => (
          <button
            key={path}
            type="button"
            onClick={() => navigate(path)}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl font-bold text-sm transition cursor-pointer ${color}`}
          >
            <div className="flex items-center gap-2.5">
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </div>
            <ArrowRight className="w-4 h-4 opacity-70" />
          </button>
        ))}
      </div>

      {/* Printable Receipt Modal */}
      {selectedPaymentForReceipt && (
        <ReceiptModal
          isOpen={Boolean(selectedPaymentForReceipt)}
          onClose={() => setSelectedPaymentForReceipt(null)}
          payment={selectedPaymentForReceipt}
        />
      )}

    </div>
  );
};

export default CashierDashboard;
