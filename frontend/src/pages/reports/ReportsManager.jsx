import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getClinicDetails } from '../../utils/clinicInfo.js';
import {
  getDashboardStatsApi,
  getFinancialSummaryApi,
  getTreatmentAnalyticsApi,
  getMedicationReportApi,
  getDoctorPerformanceReportApi
} from '../../api/endpoints.js';
import {
  FileBarChart,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Users,
  Calendar,
  Filter,
  Printer,
  Download,
  Stethoscope,
  HeartPulse,
  Pill,
  PieChart,
  BarChart3,
  Award,
  Sparkles,
  CheckCircle,
  Activity,
  Layers,
  Percent,
  Clock,
  ShieldAlert,
  ArrowUpRight,
  RefreshCw,
  CreditCard,
  ArrowUpDown
} from 'lucide-react';

const safeNum = (val, decimals = 2) => {
  const n = Number(val);
  return isNaN(n) ? (0).toFixed(decimals) : n.toFixed(decimals);
};

const ReportsManager = () => {
  const { tenant, user } = useAuth();
  const clinic = getClinicDetails(tenant, user);
  const [activeTab, setActiveTab] = useState('monthly'); // 'monthly' | 'yearly' | 'executive' | 'treatments' | 'medications'
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);

  // Data states
  const [financialData, setFinancialData] = useState(null);
  const [treatmentData, setTreatmentData] = useState(null);
  const [medicationData, setMedicationData] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [doctorPerformance, setDoctorPerformance] = useState([]);

  useEffect(() => {
    fetchReports();
  }, [selectedYear]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const [finRes, treatRes, medRes, statsRes, docRes] = await Promise.all([
        getFinancialSummaryApi({ year: selectedYear }).catch(() => ({ data: { data: null } })),
        getTreatmentAnalyticsApi().catch(() => ({ data: { data: null } })),
        getMedicationReportApi().catch(() => ({ data: { data: null } })),
        getDashboardStatsApi().catch(() => ({ data: { data: null } })),
        getDoctorPerformanceReportApi().catch(() => ({ data: { data: [] } }))
      ]);

      setFinancialData(finRes.data?.data || null);
      setTreatmentData(treatRes.data?.data || null);
      setMedicationData(medRes.data?.data || null);
      setStatsData(statsRes.data?.data || null);
      setDoctorPerformance(docRes.data?.data || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const summary = financialData?.summary || {
    gross_revenue: 0,
    collected_revenue: 0,
    outstanding_revenue: 0,
    total_expenses: 0,
    net_income: 0,
    total_discounts: 0,
    total_refunds: 0,
    total_invoices: 0,
    total_patients: 0,
    yoy_growth: 0
  };

  const monthlyList = financialData?.monthly_breakdown || [];
  const maxMonthVal = Math.max(...monthlyList.map(m => Math.max(Number(m.collected_revenue) || 0, Number(m.total_expenses) || 0)), 100);

  return (
    <div className="space-y-6">
      
      {/* ── Top Header & Global Actions ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <FileBarChart className="w-7 h-7 text-blue-600" />
            <span>Clinic Financial & Dental Reports</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Net income analysis, 12-month Jan-Dec revenue, treatment volume, medication expenses, and audit metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* Year Picker */}
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
            <Calendar className="w-4 h-4 text-slate-400" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="text-xs font-bold text-slate-800 bg-transparent outline-none cursor-pointer"
            >
              <option value="2026">Financial Year 2026</option>
              <option value="2025">Financial Year 2025</option>
              <option value="2024">Financial Year 2024</option>
            </select>
          </div>

          <button
            onClick={fetchReports}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
            title="Refresh Report Data"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* ── Printable Report Header ── */}
      <div className="hidden print:block text-center pb-4 border-b-2 border-slate-900 mb-6 space-y-1">
        <h2 className="text-xl font-black uppercase text-slate-900">{clinic.name}</h2>
        <p className="text-xs font-bold text-slate-600 uppercase">{clinic.tagline || 'Executive Financial & Clinical Analytics Report'} ({selectedYear})</p>
        {clinic.contactLine && (
          <p className="text-[11px] font-mono text-slate-600">{clinic.contactLine}</p>
        )}
        <p className="text-[10px] font-mono text-slate-400">Generated on: {new Date().toLocaleString()} • Net Income = Collected Revenue - Total Expenses</p>
      </div>

      {/* ── Executive Net Income Scorecard (Consistent Formula) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        
        {/* Net Income */}
        <div className="p-5 bg-gradient-to-br from-blue-600 to-indigo-800 text-white rounded-3xl shadow-md space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] font-bold text-blue-100 uppercase tracking-wider">NET CLINIC INCOME</span>
          <p className="text-2xl sm:text-3xl font-black font-mono">${safeNum(summary.net_income)}</p>
          <span className="text-[10px] text-blue-100 block">
            Collected (${safeNum(summary.collected_revenue, 0)}) − Expenses (${safeNum(summary.total_expenses, 0)})
          </span>
        </div>

        {/* Collected Revenue */}
        <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Collected Revenue</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 font-mono">${safeNum(summary.collected_revenue)}</p>
          <span className="text-[10px] text-slate-400">Gross Invoiced: ${safeNum(summary.gross_revenue)}</span>
        </div>

        {/* Total Expenses */}
        <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Expenses</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-600 font-mono">${safeNum(summary.total_expenses)}</p>
          <span className="text-[10px] text-slate-400">Materials, Labs, Operating</span>
        </div>

        {/* Outstanding Balances */}
        <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Outstanding Balances</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-600 font-mono">${safeNum(summary.outstanding_revenue)}</p>
          <span className="text-[10px] text-slate-400">Uncollected Patient Dues</span>
        </div>

      </div>

      {/* ── Main Reporting Module Card ── */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-100 shadow-2xs space-y-6">
        
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl no-print">
          <button
            onClick={() => setActiveTab('monthly')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'monthly' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Monthly Income</span>
          </button>

          <button
            onClick={() => setActiveTab('yearly')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'yearly' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Yearly Jan–Dec Breakdown</span>
          </button>

          <button
            onClick={() => setActiveTab('executive')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'executive' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Complete Dental Clinic Summary</span>
          </button>

          <button
            onClick={() => setActiveTab('treatments')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'treatments' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>Dental Treatment Analytics</span>
          </button>

          <button
            onClick={() => setActiveTab('medications')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'medications' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pill className="w-3.5 h-3.5" />
            <span>Medicine & Medication Reports</span>
          </button>
        </div>

        {/* Global Loading Spinner */}
        {loading ? (
          <div className="text-center py-20 space-y-3">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Loading Analytics & Clinical Data...</p>
          </div>
        ) : (
          <>
            {/* ------------------------------------------------------------- */}
            {/* TAB 1: MONTHLY INCOME & COMPARISONS                           */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'monthly' && (
              <div className="space-y-6">
                
                {/* Visual Bar Chart: Revenue vs Expenses */}
                <div className="bg-slate-50/70 p-5 rounded-3xl border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                      <h3 className="font-black text-slate-900 text-sm">Monthly Revenue vs Expenses ({selectedYear})</h3>
                      <p className="text-[11px] text-slate-400">Comparison of collections against operational and dental expenses</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-emerald-500"></span>
                        <span className="text-slate-700">Collected Revenue</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-rose-500"></span>
                        <span className="text-slate-700">Expenses</span>
                      </div>
                    </div>
                  </div>

                  {/* Responsive Bar Grid */}
                  <div className="grid grid-cols-12 gap-1 sm:gap-2 pt-6 items-end h-48 border-b border-slate-200 pb-2">
                    {monthlyList.map((m, idx) => {
                      const colRev = Number(m.collected_revenue) || 0;
                      const totExp = Number(m.total_expenses) || 0;
                      const revHeight = maxMonthVal > 0 ? (colRev / maxMonthVal) * 100 : 0;
                      const expHeight = maxMonthVal > 0 ? (totExp / maxMonthVal) * 100 : 0;

                      return (
                        <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end group">
                          <div className="w-full flex justify-center gap-1 items-end h-36">
                            {/* Revenue Bar */}
                            <div
                              style={{ height: `${Math.max(revHeight, 4)}%` }}
                              className="w-2 sm:w-3.5 bg-emerald-500 rounded-t-md transition-all group-hover:bg-emerald-600"
                              title={`${m.month} Revenue: $${colRev}`}
                            />
                            {/* Expense Bar */}
                            <div
                              style={{ height: `${Math.max(expHeight, 4)}%` }}
                              className="w-2 sm:w-3.5 bg-rose-500 rounded-t-md transition-all group-hover:bg-rose-600"
                              title={`${m.month} Expenses: $${totExp}`}
                            />
                          </div>
                          <span className="text-[9px] sm:text-[10px] font-bold text-slate-500">{m.month}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Three Breakdown Columns: Payment Methods, Doctors, Expense Areas */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  
                  {/* Payment Methods */}
                  <div className="p-4 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-blue-600" />
                      <span>Income by Payment Method</span>
                    </h4>
                    <div className="space-y-2">
                      {(financialData?.payment_methods || []).map((pm, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-2xl border border-slate-100 flex justify-between items-center text-xs">
                          <div>
                            <span className="font-bold text-slate-800 block">{pm.method}</span>
                            <span className="text-[10px] text-slate-400">{safeNum(pm.percentage, 1)}% of collections</span>
                          </div>
                          <span className="font-mono font-bold text-emerald-700">${safeNum(pm.amount)}</span>
                        </div>
                      ))}
                      {(financialData?.payment_methods || []).length === 0 && (
                        <p className="text-xs text-slate-400 text-center py-4">No payment records this year</p>
                      )}
                    </div>
                  </div>

                  {/* Income by Doctor */}
                  <div className="p-4 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-purple-600" />
                      <span>Income by Doctor / Provider</span>
                    </h4>
                    <div className="space-y-2">
                      {(financialData?.doctor_income || []).map((doc, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-2xl border border-slate-100 flex justify-between items-center text-xs">
                          <div>
                            <span className="font-bold text-slate-800 block">{doc.doctor}</span>
                            <span className="text-[10px] text-slate-400">{safeNum(doc.percentage, 1)}% of clinic total</span>
                          </div>
                          <span className="font-mono font-bold text-purple-900">${safeNum(doc.revenue)}</span>
                        </div>
                      ))}
                      {(financialData?.doctor_income || []).length === 0 && (
                        <p className="text-xs text-slate-400 text-center py-4">No doctor revenue records</p>
                      )}
                    </div>
                  </div>

                  {/* Expense Categories */}
                  <div className="p-4 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-rose-600" />
                      <span>Expense Allocations</span>
                    </h4>
                    <div className="space-y-2">
                      {(financialData?.expense_categories || []).map((ec, idx) => (
                        <div key={idx} className="bg-white p-2.5 rounded-2xl border border-slate-100 flex justify-between items-center text-xs">
                          <div className="min-w-0 flex-1 pr-2">
                            <span className="font-bold text-slate-800 block truncate">{ec.category}</span>
                            <span className="text-[10px] text-slate-400">{safeNum(ec.percentage, 1)}%</span>
                          </div>
                          <span className="font-mono font-bold text-rose-600 shrink-0">${safeNum(ec.amount)}</span>
                        </div>
                      ))}
                      {(financialData?.expense_categories || []).length === 0 && (
                        <p className="text-xs text-slate-400 text-center py-4">No clinic expense records</p>
                      )}
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 2: YEARLY JAN–DEC BREAKDOWN                               */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'yearly' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-black text-slate-900 text-sm">January through December Annual Income Statement</h3>
                    <p className="text-[11px] text-slate-400">12-Month itemized ledger of collections, expenses, and net profit</p>
                  </div>
                </div>

                <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left border-collapse table-auto text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">Month <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                          </th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">
                            <span className="inline-flex items-center justify-end gap-1.5">Collected Revenue ($) <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                          </th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Total Expenses ($)</th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Net Profit / Income ($)</th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Outstanding ($)</th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Discounts ($)</th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Invoices</th>
                          <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Patients</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthlyList.map((m, idx) => (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white font-mono">
                            <td className="py-3.5 px-5 font-sans font-bold text-slate-900">{m.month}</td>
                            <td className="py-3.5 px-5 text-right font-bold text-emerald-700">${safeNum(m.collected_revenue)}</td>
                            <td className="py-3.5 px-5 text-right font-bold text-rose-600">${safeNum(m.total_expenses)}</td>
                            <td className={`py-3.5 px-5 text-right font-bold ${Number(m.net_income || 0) >= 0 ? 'text-blue-700' : 'text-rose-700'}`}>
                              ${safeNum(m.net_income)}
                            </td>
                            <td className="py-3.5 px-5 text-right text-amber-600">${safeNum(m.outstanding_balances)}</td>
                            <td className="py-3.5 px-5 text-right text-slate-500">${safeNum(m.discounts)}</td>
                            <td className="py-3.5 px-5 text-center text-slate-800">{m.invoices_count || 0}</td>
                            <td className="py-3.5 px-5 text-center text-slate-800">{m.patients_count || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-slate-200 bg-slate-50/90 font-mono font-bold">
                          <td className="py-3.5 px-5 font-sans uppercase text-slate-900">Total Annual ({selectedYear})</td>
                          <td className="py-3.5 px-5 text-right text-emerald-600">${safeNum(summary.collected_revenue)}</td>
                          <td className="py-3.5 px-5 text-right text-rose-600">${safeNum(summary.total_expenses)}</td>
                          <td className="py-3.5 px-5 text-right text-blue-700 text-sm font-black">${safeNum(summary.net_income)}</td>
                          <td className="py-3.5 px-5 text-right text-amber-600">${safeNum(summary.outstanding_revenue)}</td>
                          <td className="py-3.5 px-5 text-right text-slate-700">${safeNum(summary.total_discounts)}</td>
                          <td className="py-3.5 px-5 text-center text-slate-900">{summary.total_invoices || 0}</td>
                          <td className="py-3.5 px-5 text-center text-slate-900">{summary.total_patients || 0}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 3: COMPLETE CLINIC DENTAL SUMMARY                         */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'executive' && (
              <div className="space-y-6">
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  
                  {/* Patient Demographics */}
                  <div className="p-5 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-600" />
                      <span>Patient Demographics</span>
                    </h4>
                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Total Registered:</span>
                        <strong className="text-slate-900">{statsData?.patients?.total || summary.total_patients || 0}</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">New Registered:</span>
                        <strong className="text-emerald-700">{statsData?.patients?.month || 0}</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Active Patient Queue:</span>
                        <strong className="text-blue-700">{statsData?.visits?.todayCount || 0}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Appointments Flow */}
                  <div className="p-5 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-emerald-600" />
                      <span>Appointments Analytics</span>
                    </h4>
                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Total Scheduled:</span>
                        <strong className="text-slate-900">{statsData?.appointments?.todayCount || 0} today</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Upcoming Confirmed:</span>
                        <strong className="text-emerald-700">{statsData?.appointments?.upcomingCount || 0}</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Pending Follow-ups:</span>
                        <strong className="text-amber-600">{statsData?.followups?.pendingCount || 0}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Clinical Procedures */}
                  <div className="p-5 bg-slate-50/70 rounded-3xl border border-slate-200 space-y-3">
                    <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <HeartPulse className="w-4 h-4 text-purple-600" />
                      <span>Treatments & Lab Volume</span>
                    </h4>
                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Completed Treatments:</span>
                        <strong className="text-slate-900">{treatmentData?.total_treatments || 0}</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Consultations Done:</span>
                        <strong className="text-purple-900">{statsData?.consultations?.totalCount || 0}</strong>
                      </div>
                      <div className="flex justify-between bg-white p-2 rounded-xl">
                        <span className="font-sans text-slate-600">Lab Diagnostic Tests:</span>
                        <strong className="text-indigo-700">{statsData?.lab?.completedCount || 0}</strong>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Doctor Leaderboard Table */}
                <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs space-y-3">
                  <div className="p-4 pb-1">
                    <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-600" />
                      <span>Doctor Performance &amp; Productivity Report</span>
                    </h4>
                  </div>
                  <div className="w-full overflow-x-auto border-t border-slate-200">
                    <table className="w-full text-xs text-left border-collapse table-auto">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                          <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Doctor Name</th>
                          <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Patients Seen</th>
                          <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Procedures</th>
                          <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Lab Orders</th>
                          <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Revenue Generated ($)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {doctorPerformance.map((doc, idx) => (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white font-mono">
                            <td className="py-2.5 px-4 font-sans font-bold text-slate-900">{doc.name || 'Doctor'}</td>
                            <td className="py-2.5 px-4 text-center text-slate-700">{doc.patientsSeen ?? doc.consultations ?? 0}</td>
                            <td className="py-2.5 px-4 text-center text-slate-700">{doc.proceduresCount ?? doc.treatments ?? 0}</td>
                            <td className="py-2.5 px-4 text-center text-slate-700">{doc.labRequestsCount ?? doc.labRequests ?? 0}</td>
                            <td className="py-2.5 px-4 text-right font-bold text-emerald-700">
                              ${safeNum(doc.treatmentRevenue ?? doc.revenue ?? 0)}
                            </td>
                          </tr>
                        ))}
                        {doctorPerformance.length === 0 && (
                          <tr>
                            <td colSpan="5" className="py-6 text-center text-slate-400">No doctor metrics available</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 4: DENTAL TREATMENT ANALYTICS                             */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'treatments' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-black text-slate-900 text-sm">Dental Procedure &amp; Treatment Analytics</h3>
                    <p className="text-[11px] text-slate-400">Volume and revenue by procedure (RCT, Extraction, Filling, Cleaning, Implants, etc.)</p>
                  </div>
                </div>

                <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
                  <div className="w-full overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse table-auto">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Dental Procedure</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Performed Count</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Average Price ($)</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Total Revenue ($)</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Lead Performing Doctor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(treatmentData?.procedure_breakdown || []).map((proc, idx) => (
                          <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                            <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                              <span>{proc.procedure_name}</span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                              {proc.count || 0}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-600">
                              ${safeNum(proc.avg_price)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-black text-purple-900 text-sm">
                              ${safeNum(proc.total_revenue)}
                            </td>
                            <td className="py-3 px-4 text-slate-700 font-medium">{proc.top_doctor || 'N/A'}</td>
                          </tr>
                        ))}
                        {(treatmentData?.procedure_breakdown || []).length === 0 && (
                          <tr>
                            <td colSpan="5" className="py-6 text-center text-slate-400">No procedure data logged yet</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* TAB 5: MEDICINE & MEDICATION REPORTS                          */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'medications' && (
              <div className="space-y-4">
                
                {/* Inventory Valuation Header */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-3xl border border-slate-200 font-mono text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase font-sans">Distinct Drugs</span>
                    <p className="text-base font-black text-slate-800">{medicationData?.summary?.total_distinct_medicines || 0}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase font-sans">Total Stock Units</span>
                    <p className="text-base font-black text-blue-700">{medicationData?.summary?.total_stock_units || 0}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase font-sans">Inventory Cost Value</span>
                    <p className="text-base font-black text-rose-600">${safeNum(medicationData?.summary?.total_inventory_cost)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase font-sans">Total Selling Value</span>
                    <p className="text-base font-black text-emerald-700">${safeNum(medicationData?.summary?.total_sales_value)}</p>
                  </div>
                </div>

                {/* Drugs Report Table */}
                <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
                  <div className="w-full overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse table-auto">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Medicine Name</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Category</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Batch / Expiry</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Cost Price ($)</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Selling Price ($)</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Remaining Stock</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Units Sold</th>
                          <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Dispensed Revenue ($)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(medicationData?.medications || []).map((med) => (
                          <tr key={med._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {med.name} <span className="text-[10px] text-slate-400 font-normal">({med.dosage_form})</span>
                            </td>
                            <td className="py-3 px-4 text-slate-600">{med.category}</td>
                            <td className="py-3 px-4 font-mono text-[11px]">
                              <span className="block text-slate-700">{med.batch_number}</span>
                              <span className="text-[10px] text-slate-400">{med.expiry_date ? new Date(med.expiry_date).toLocaleDateString() : 'N/A'}</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-600">${safeNum(med.cost_price)}</td>
                            <td className="py-3 px-4 text-right font-mono text-slate-900 font-bold">${safeNum(med.unit_price)}</td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-purple-900">{med.current_stock ?? 0}</td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-emerald-700">{med.quantity_dispensed ?? 0}</td>
                            <td className="py-3 px-4 text-right font-mono font-black text-emerald-800 text-sm">
                              ${safeNum(med.total_dispensed_revenue)}
                            </td>
                          </tr>
                        ))}
                        {(medicationData?.medications || []).length === 0 && (
                          <tr>
                            <td colSpan="8" className="py-6 text-center text-slate-400">No medication data available</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}
          </>
        )}

      </div>

    </div>
  );
};

export default ReportsManager;
