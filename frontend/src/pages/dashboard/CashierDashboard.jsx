import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  getDashboardStatsApi,
  getAppointmentsApi,
  getInvoicesApi,
  getVisitsApi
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
  const [selectedPaymentForReceipt, setSelectedPaymentForReceipt] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadCashierData = async () => {
      setLoading(true);
      const todayKey = toLocalDateKey(new Date());

      try {
        const [statsRes, apptsRes, invsRes, visitsRes] = await Promise.all([
          getDashboardStatsApi().catch(() => ({ data: { data: {} } })),
          getAppointmentsApi({ date: todayKey }).catch(() => ({ data: { data: [] } })),
          getInvoicesApi({ limit: 50 }).catch(() => ({ data: { data: [] } })),
          getVisitsApi({ status: 'Waiting' }).catch(() => ({ data: { data: [] } }))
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

        // Live visits waiting
        const vList = visitsRes.data?.data || [];
        setWaitingVisits(vList);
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

      {/* ── KPI Cards (STRICTLY TODAY'S REVENUE & TODAY'S PENDING PAYMENTS) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        
        {/* 1. Today's Revenue */}
        <CashierStatCard
          icon={DollarSign}
          color="green"
          label="Today's Revenue"
          value={formatMoney(todayRevenue, 2)}
          footer={`${todayTransactionsCount} receipt${todayTransactionsCount === 1 ? '' : 's'} settled today`}
          footerTone="positive"
          onClick={() => navigate('/payments')}
        />

        {/* 2. Today's Pending Payments */}
        <CashierStatCard
          icon={CreditCard}
          color="amber"
          label="Today's Pending Payments"
          value={formatMoney(todayPendingTotal, 2)}
          footer={`${todayPendingCount} invoice${todayPendingCount === 1 ? '' : 's'} awaiting collection today`}
          footerTone={todayPendingCount > 0 ? 'warning' : 'positive'}
          onClick={() => navigate('/billing')}
        />

        {/* 3. Today's Appointments */}
        <CashierStatCard
          icon={CalendarDays}
          color="blue"
          label="Today's Appointments"
          value={todayApptsCount.toLocaleString()}
          footer="Scheduled on today's calendar"
          footerTone="neutral"
          onClick={() => navigate('/appointments')}
        />

        {/* 4. Live Queue / Waiting Patients */}
        <CashierStatCard
          icon={Users}
          color="violet"
          label="Waiting Queue"
          value={waitingPatientsCount.toLocaleString()}
          footer={`${waitingPatientsCount} patient${waitingPatientsCount === 1 ? '' : 's'} waiting in queue`}
          footerTone={waitingPatientsCount > 0 ? 'warning' : 'positive'}
          onClick={() => navigate('/visits')}
        />

      </div>

      {/* ── Operational Shift Workspaces ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column (8 cols): Today's Pending Invoices & Recent Settled Receipts */}
        <div className="lg:col-span-8 space-y-5">
          
          {/* Today's Pending Invoices */}
          <div className={`${CARD_CLASS} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Today's Pending Invoices
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                    {todayInvoices.length} Pending
                  </span>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  Invoices issued today requiring cashier collection and receipt generation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Open Billing &rarr;
              </button>
            </div>

            {todayInvoices.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  All invoices generated today are fully settled!
                </p>
                <p className="text-xs text-slate-400">
                  New invoices generated from patient visits or pharmacy will appear here instantly.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                      <th className="pb-2.5">Invoice #</th>
                      <th className="pb-2.5">Patient</th>
                      <th className="pb-2.5">Doctor</th>
                      <th className="pb-2.5 text-right">Total</th>
                      <th className="pb-2.5 text-right">Balance Due</th>
                      <th className="pb-2.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {todayInvoices.slice(0, 6).map((inv) => (
                      <tr key={inv._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 font-mono font-bold text-slate-900 dark:text-white">
                          {inv.invoice_number}
                        </td>
                        <td className="py-3">
                          <p className="font-bold text-slate-800 dark:text-slate-200">{inv.patient_id?.name || 'Walk-in'}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{inv.patient_id?.patient_number || inv.patient_id?.telephone || ''}</p>
                        </td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">
                          {inv.doctor_id?.full_name || inv.doctor_id?.username || 'Attending Doctor'}
                        </td>
                        <td className="py-3 text-right font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {formatMoney(inv.total_amount, 2)}
                        </td>
                        <td className="py-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                          {formatMoney(inv.balance, 2)}
                        </td>
                        <td className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() => navigate('/billing')}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-xs transition cursor-pointer"
                          >
                            Collect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Today's Settled Receipts */}
          <div className={`${CARD_CLASS} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                    Today's Settled Receipts
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                    {recentPayments.length} Settled
                  </span>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  Payments received and confirmed by the cashier during today's shift.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/payments')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                View All Receipts &rarr;
              </button>
            </div>

            {recentPayments.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                No receipts recorded yet today. When payments are recorded, they will appear here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                      <th className="pb-2.5">Receipt #</th>
                      <th className="pb-2.5">Time</th>
                      <th className="pb-2.5">Patient</th>
                      <th className="pb-2.5">Method</th>
                      <th className="pb-2.5 text-right">Amount Paid</th>
                      <th className="pb-2.5 text-center">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentPayments.slice(0, 6).map((pmt) => (
                      <tr key={pmt._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3 font-mono font-bold text-slate-900 dark:text-white">
                          {pmt.receipt_number || '—'}
                        </td>
                        <td className="py-3 text-slate-500 font-mono text-[11px]">
                          {new Date(pmt.payment_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                          {pmt.patient_id?.name || 'Patient'}
                        </td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                            {pmt.payment_method || 'Cash'}
                          </span>
                        </td>
                        <td className="py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatMoney(pmt.amount, 2)}
                        </td>
                        <td className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedPaymentForReceipt(pmt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 font-bold text-[11px] rounded-lg transition cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>

        {/* Right Column (4 cols): Today's Appointments & Live Flow */}
        <div className="lg:col-span-4 space-y-5">
          
          {/* Today's Appointments */}
          <div className={`${CARD_CLASS} p-5`}>
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Today's Appointments
              </h3>
              <button
                type="button"
                onClick={() => navigate('/appointments')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>

            {appointments.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">No appointments scheduled for today.</p>
            ) : (
              <ul className="space-y-2">
                {appointments.slice(0, 5).map((a, idx) => {
                  const pName = a.patient_id?.name || 'Patient';
                  return (
                    <li
                      key={a._id || idx}
                      className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            {formatApptTime(a.appointment_time)}
                          </span>
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                            {pName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {a.reason || 'General Consultation'}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          APPT_STATUS_STYLES[a.status] || APPT_STATUS_STYLES.Scheduled
                        }`}
                      >
                        {a.status || 'Scheduled'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Quick Desk Actions */}
          <div className={`${CARD_CLASS} p-5 space-y-3`}>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Quick Cashier Actions
            </h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate('/payments')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4" />
                  <span>Record Payment & Receipt</span>
                </div>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-950/60 text-blue-800 dark:text-blue-300 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  <span>Consolidated Invoices Ledger</span>
                </div>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/patients')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>Register Patient / Check-in</span>
                </div>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>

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
