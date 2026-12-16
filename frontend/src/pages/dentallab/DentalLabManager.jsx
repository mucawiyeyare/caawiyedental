import { brandPrintCss } from '../../utils/printBrand.js';
import React, { useState, useEffect, useCallback } from 'react';
import {
  getDentalLabApi,
  updateDentalLabProfileApi,
  createDentalLabOrderApi,
  updateDentalLabOrderApi,
  deleteDentalLabOrderApi,
  createDentalLabPaymentApi,
  deleteDentalLabPaymentApi
} from '../../api/endpoints.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Modal from '../../components/ui/Modal.jsx';
import {
  FlaskConical,
  Plus,
  Printer,
  Search,
  Edit2,
  Trash2,
  DollarSign,
  FileText,
  Calendar,
  Settings,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ClipboardList,
  RotateCcw,
  X
} from 'lucide-react';

const CASE_TYPE_PRESETS = [
  'Porcelain (BAOT)',
  'ZIRCONIA',
  'E-MAX',
  'PFM Crown',
  'Acrylic Denture',
  'Flexible Denture',
  'Metal Crown',
  'Implant Crown',
  'Temporary Crown',
  'Retainer',
  'Night Guard'
];

const PAYMENT_METHODS = ['Cash', 'EVC Plus', 'eDahab', 'Bank Transfer', 'Card', 'Other'];

const UR_TEETH = ['8', '7', '6', '5', '4', '3', '2', '1'];
const UL_TEETH = ['1', '2', '3', '4', '5', '6', '7', '8'];

const getTodayISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getMonthRange = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m + 1, 0).getDate();
  const last = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { from: first, to: last };
};

const formatDateYMD = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDateDMY = (isoStr) => {
  if (!isoStr) return '—';
  const [y, m, d] = isoStr.split('-');
  if (!y || !m || !d) return isoStr;
  return `${d}/${m}/${y}`;
};

const formatNum = (n) => {
  const num = Number(n) || 0;
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const countTeethDigits = (teeth) => {
  if (!teeth) return 0;
  const combined = `${teeth.upper_right || ''}${teeth.upper_left || ''}${teeth.lower_right || ''}${teeth.lower_left || ''}`;
  const digits = combined.match(/[1-8]/g);
  return digits ? digits.length : 0;
};

const toggleToothInQuadrant = (currentStr, toothDigit, orderedDigits) => {
  const clean = String(currentStr || '');
  const existing = new Set(clean.split('').filter((ch) => orderedDigits.includes(ch)));
  if (existing.has(toothDigit)) {
    existing.delete(toothDigit);
  } else {
    existing.add(toothDigit);
  }
  return orderedDigits.filter((d) => existing.has(d)).join('');
};

/* ==========================================================================
   PALMER 4-QUADRANT DENTAL CROSS DISPLAY (Matches Letter "Case description")
   ========================================================================== */
const PalmerCrossCell = ({ teeth = {}, compact = false }) => {
  const ur = teeth?.upper_right || '';
  const ul = teeth?.upper_left || '';
  const lr = teeth?.lower_right || '';
  const ll = teeth?.lower_left || '';

  const cellHeight = compact ? 'min-h-[16px]' : 'min-h-[20px]';
  const fontSize = compact ? 'text-[10px]' : 'text-[11px]';

  return (
    <div className="inline-grid grid-cols-2 w-full min-w-[92px] max-w-[140px] font-mono font-bold text-slate-900 leading-tight">
      <div
        className={`border-r border-b border-slate-800 px-1.5 py-0.5 text-right ${cellHeight} ${fontSize} flex items-center justify-end`}
        title="Upper Right"
      >
        {ur || '\u00A0'}
      </div>
      <div
        className={`border-b border-slate-800 px-1.5 py-0.5 text-left ${cellHeight} ${fontSize} flex items-center justify-start`}
        title="Upper Left"
      >
        {ul || '\u00A0'}
      </div>
      <div
        className={`border-r border-slate-800 px-1.5 py-0.5 text-right ${cellHeight} ${fontSize} flex items-center justify-end`}
        title="Lower Right"
      >
        {lr || '\u00A0'}
      </div>
      <div
        className={`px-1.5 py-0.5 text-left ${cellHeight} ${fontSize} flex items-center justify-start`}
        title="Lower Left"
      >
        {ll || '\u00A0'}
      </div>
    </div>
  );
};

/* ==========================================================================
   STANDALONE PRINT WINDOW (Exact English Statement Letter Layout)
   ========================================================================== */
const printDentalLabStatement = ({ profile, orders, summary, fromDate, toDate, fallbackClinic }) => {
  const labName = profile?.lab_name || fallbackClinic?.name || 'DENTAL LAB';
  const labAddress = profile?.lab_address || fallbackClinic?.address || '';
  const labPhone = profile?.lab_phone || fallbackClinic?.phone || '';
  const clientName = profile?.client_name || fallbackClinic?.name || 'Dental Clinic';
  const dateRangeLabel =
    fromDate && toDate
      ? `${formatDateDMY(fromDate)} : ${formatDateDMY(toDate)}`
      : fromDate
      ? `From ${formatDateDMY(fromDate)}`
      : toDate
      ? `Up to ${formatDateDMY(toDate)}`
      : 'All Dates';

  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');

  const rowsHtml = activeOrders.length
    ? activeOrders
        .map((order) => {
          const ur = escapeHtml(order.teeth?.upper_right || '');
          const ul = escapeHtml(order.teeth?.upper_left || '');
          const lr = escapeHtml(order.teeth?.lower_right || '');
          const ll = escapeHtml(order.teeth?.lower_left || '');
          const caseTypeLabel = `${escapeHtml(order.case_type)} x ${order.quantity}`;
          const dateLabel = formatDateYMD(order.order_date);
          const unitPriceLabel = `${formatNum(order.unit_price)} (${order.quantity})`;
          const totalLabel = formatNum(order.total_price);

          return `
            <tr>
              <td class="cross-td">
                <table class="cross-tbl">
                  <tr>
                    <td class="ur">${ur || '&nbsp;'}</td>
                    <td class="ul">${ul || '&nbsp;'}</td>
                  </tr>
                  <tr>
                    <td class="lr">${lr || '&nbsp;'}</td>
                    <td class="ll">${ll || '&nbsp;'}</td>
                  </tr>
                </table>
              </td>
              <td>${caseTypeLabel}</td>
              <td class="num">${order.quantity}</td>
              <td class="nowrap">${dateLabel}</td>
              <td class="num nowrap">${unitPriceLabel}</td>
              <td class="num bold">${totalLabel}</td>
            </tr>
          `;
        })
        .join('')
    : `<tr><td colspan="6" style="padding:20px;color:#64748b;">No dental lab cases recorded for this period.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(labName)} - Dental Lab Statement</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Georgia, serif;
      color: #000;
      margin: 0;
      padding: 20px;
      background: #fff;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
    }
    .header {
      text-align: center;
      padding-bottom: 10px;
      border-bottom: 2px solid #000;
      margin-bottom: 10px;
    }
    .lab-name {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      margin: 0 0 6px 0;
    }
    .lab-meta {
      font-size: 14px;
      font-weight: 700;
      margin: 4px 0;
    }
    .sub-header {
      text-align: center;
      margin: 8px 0 12px 0;
    }
    .client-name {
      font-size: 16px;
      font-weight: 700;
      text-decoration: underline;
      margin-bottom: 4px;
    }
    .date-range {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    table.ledger {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000;
      font-size: 12.5px;
    }
    table.ledger th,
    table.ledger td {
      border: 1px solid #000;
      padding: 5px 7px;
      text-align: center;
      vertical-align: middle;
    }
    table.ledger th {
      font-weight: 700;
      background: #f8fafc;
      font-size: 12px;
    }
    td.cross-td {
      padding: 0 !important;
      width: 120px;
    }
    table.cross-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
      font-weight: 700;
    }
    table.cross-tbl td {
      border: none;
      width: 50%;
      height: 17px;
      padding: 1px 4px;
    }
    table.cross-tbl td.ur { border-right: 1px solid #000; border-bottom: 1px solid #000; text-align: right; }
    table.cross-tbl td.ul { border-bottom: 1px solid #000; text-align: left; }
    table.cross-tbl td.lr { border-right: 1px solid #000; text-align: right; }
    table.cross-tbl td.ll { text-align: left; }
    .num { font-family: "Times New Roman", Georgia, serif; font-weight: 700; }
    .bold { font-weight: 700; }
    .nowrap { white-space: nowrap; }
    .summary-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-top: 22px;
      padding: 0 36px;
      font-size: 15px;
      font-weight: 700;
      line-height: 2;
    }
    .summary-col {
      min-width: 240px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      gap: 16px;
    }
    .summary-due {
      border-top: 1.5px solid #000;
      margin-top: 4px;
      padding-top: 4px;
      font-size: 16px;
    }
    .print-bar {
      text-align: right;
      margin-bottom: 12px;
    }
    .print-btn {
      background: #0d47c4;
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 6px;
      font-family: system-ui, sans-serif;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .print-bar { display: none; }
    }
${brandPrintCss()}
  </style>
</head>
<body>
  <div class="sheet">
    <div class="print-bar">
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>

    <div class="header">
      <div class="lab-name">${escapeHtml(labName)}</div>
      ${labAddress ? `<div class="lab-meta">${escapeHtml(labAddress)}</div>` : ''}
      ${labPhone ? `<div class="lab-meta">${escapeHtml(labPhone)}</div>` : ''}
    </div>

    <div class="sub-header">
      <div class="client-name">${escapeHtml(clientName)}</div>
      <div class="date-range">${escapeHtml(dateRangeLabel)}</div>
    </div>

    <table class="ledger">
      <thead>
        <tr>
          <th>Case description</th>
          <th>Case type</th>
          <th>Quantity</th>
          <th>Date</th>
          <th>Unit price</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="summary-grid">
      <div class="summary-col">
        <div class="summary-row">
          <span>Paid During Period :</span>
          <span>${formatNum(summary?.paidDuringPeriod)}</span>
        </div>
        <div class="summary-row summary-due">
          <span>Total Amount Due :</span>
          <span>${formatNum(summary?.totalAmountDue)}</span>
        </div>
      </div>

      <div class="summary-col">
        <div class="summary-row">
          <span>Total Units :</span>
          <span>${summary?.totalUnits ?? 0}</span>
        </div>
        <div class="summary-row">
          <span>Period Total :</span>
          <span>${formatNum(summary?.periodTotal)}</span>
        </div>
        <div class="summary-row">
          <span>Previous Balance :</span>
          <span>${formatNum(summary?.previousBalance)}</span>
        </div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=1050');
  if (!win) {
    alert('Please allow pop-ups in your browser to print the Dental Lab statement.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
};

const createEmptyCaseRow = (defaultDate = getTodayISO()) => ({
  _key: `${Date.now()}-${Math.random()}`,
  teeth: { upper_right: '', upper_left: '', lower_right: '', lower_left: '' },
  case_type: 'Porcelain (BAOT)',
  shade: '',
  quantity: '1',
  order_date: defaultDate,
  unit_price: ''
});

const DentalLabManager = () => {
  const { tenant } = useAuth();
  const initialRange = getMonthRange();

  const [activeTab, setActiveTab] = useState('cases'); // 'cases' | 'letter' | 'payments'
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [search, setSearch] = useState('');

  // Server data
  const [profile, setProfile] = useState({
    lab_name: '',
    lab_address: '',
    lab_phone: '',
    client_name: '',
    opening_balance: 0
  });
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalUnits: 0,
    periodTotal: 0,
    previousBalance: 0,
    paidDuringPeriod: 0,
    totalAmountDue: 0,
    orderCount: 0
  });

  // Alerts
  const [toastMsg, setToastMsg] = useState('');

  // Modal 1: Add Multiple / Edit Dental Lab Cases
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [caseRows, setCaseRows] = useState(() => [createEmptyCaseRow()]);
  const [orderError, setOrderError] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Modal 2: Lab Header & Opening Balance Settings
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    lab_name: '',
    lab_address: '',
    lab_phone: '',
    client_name: '',
    opening_balance: '0'
  });
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Modal 3: Record Payment
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    payment_date: getTodayISO(),
    amount: '',
    payment_method: 'Cash',
    reference: '',
    notes: ''
  });
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const fetchLabData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const res = await getDentalLabApi(params);
      const data = res.data?.data;
      if (data) {
        setProfile(data.profile || {});
        setOrders(data.orders || []);
        setPayments(data.payments || []);
        setSummary(
          data.summary || {
            totalUnits: 0,
            periodTotal: 0,
            previousBalance: 0,
            paidDuringPeriod: 0,
            totalAmountDue: 0,
            orderCount: 0
          }
        );
      }
    } catch (err) {
      console.error('Error loading Dental Lab data:', err);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    fetchLabData();
  }, [fetchLabData]);

  // ── Case Modal Handlers ──
  const openCreateOrder = () => {
    setEditingOrder(null);
    setCaseRows([createEmptyCaseRow(getTodayISO())]);
    setOrderError('');
    setIsOrderModalOpen(true);
  };

  const openEditOrder = (order) => {
    setEditingOrder(order);
    setCaseRows([
      {
        _key: order._id || `edit-${Date.now()}`,
        teeth: {
          upper_right: order.teeth?.upper_right || '',
          upper_left: order.teeth?.upper_left || '',
          lower_right: order.teeth?.lower_right || '',
          lower_left: order.teeth?.lower_left || ''
        },
        case_type: order.case_type || 'Porcelain (BAOT)',
        shade: order.shade || '',
        quantity: String(order.quantity ?? 1),
        order_date: formatDateYMD(order.order_date) || getTodayISO(),
        unit_price: order.unit_price !== undefined ? String(order.unit_price) : ''
      }
    ]);
    setOrderError('');
    setIsOrderModalOpen(true);
  };

  const handleAddAnotherCase = () => {
    setCaseRows((prev) => {
      const lastDate = prev[prev.length - 1]?.order_date || getTodayISO();
      return [...prev, createEmptyCaseRow(lastDate)];
    });
  };

  const handleRemoveCaseRow = (index) => {
    setCaseRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateCaseField = (index, field, value) => {
    setCaseRows((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const updateCaseTeethQuadrant = (index, quadrant, value, autoSyncQuantity = true) => {
    setCaseRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const nextTeeth = { ...row.teeth, [quadrant]: value };
        const teethCount = countTeethDigits(nextTeeth);
        return {
          ...row,
          teeth: nextTeeth,
          quantity: autoSyncQuantity && teethCount > 0 ? String(teethCount) : row.quantity
        };
      })
    );
  };

  const handleToggleCaseToothButton = (index, quadrant, digit, orderedDigits) => {
    setCaseRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const nextVal = toggleToothInQuadrant(row.teeth[quadrant], digit, orderedDigits);
        const nextTeeth = { ...row.teeth, [quadrant]: nextVal };
        const teethCount = countTeethDigits(nextTeeth);
        return {
          ...row,
          teeth: nextTeeth,
          quantity: teethCount > 0 ? String(teethCount) : row.quantity
        };
      })
    );
  };

  const handleClearCaseTeeth = (index) => {
    setCaseRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? { ...row, teeth: { upper_right: '', upper_left: '', lower_right: '', lower_left: '' } }
          : row
      )
    );
  };

  const handleSaveOrder = async (e) => {
    e.preventDefault();
    setOrderError('');

    const preparedCases = [];
    for (let i = 0; i < caseRows.length; i++) {
      const row = caseRows[i];
      const prefix = caseRows.length > 1 ? `Case #${i + 1}: ` : '';
      const qty = Number(row.quantity);
      const unitPrice = row.unit_price === '' ? 0 : Number(row.unit_price);

      if (!row.case_type.trim()) {
        setOrderError(`${prefix}Please enter or select a Case Type.`);
        return;
      }
      if (Number.isNaN(qty) || qty < 1) {
        setOrderError(`${prefix}Quantity must be at least 1.`);
        return;
      }
      if (Number.isNaN(unitPrice) || unitPrice < 0) {
        setOrderError(`${prefix}Unit price must be a valid non-negative number.`);
        return;
      }

      preparedCases.push({
        teeth: row.teeth,
        case_type: row.case_type.trim(),
        shade: row.shade.trim(),
        quantity: qty,
        order_date: row.order_date,
        unit_price: unitPrice
      });
    }

    setSavingOrder(true);
    try {
      if (editingOrder) {
        await updateDentalLabOrderApi(editingOrder._id, preparedCases[0]);
        showToast('Dental lab case updated successfully.');
      } else if (preparedCases.length > 1) {
        await createDentalLabOrderApi({ cases: preparedCases });
        showToast(`${preparedCases.length} dental lab cases added successfully.`);
      } else {
        await createDentalLabOrderApi(preparedCases[0]);
        showToast('Dental lab case added successfully.');
      }
      setIsOrderModalOpen(false);
      fetchLabData();
    } catch (err) {
      setOrderError(err.response?.data?.message || 'Failed to save dental lab case.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Delete dental lab case "${order.case_type} x ${order.quantity}"?`)) return;
    try {
      await deleteDentalLabOrderApi(order._id);
      showToast('Dental lab case deleted.');
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete dental lab case');
    }
  };

  // ── Profile / Letterhead Modal Handlers ──
  const openProfileModal = () => {
    setProfileForm({
      lab_name: profile?.lab_name || tenant?.name || '',
      lab_address: profile?.lab_address || tenant?.address || '',
      lab_phone: profile?.lab_phone || tenant?.phone || '',
      client_name: profile?.client_name || tenant?.name || '',
      opening_balance: String(profile?.opening_balance ?? 0)
    });
    setProfileError('');
    setIsProfileModalOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await updateDentalLabProfileApi({
        lab_name: profileForm.lab_name.trim(),
        lab_address: profileForm.lab_address.trim(),
        lab_phone: profileForm.lab_phone.trim(),
        client_name: profileForm.client_name.trim(),
        opening_balance: profileForm.opening_balance === '' ? 0 : Number(profileForm.opening_balance)
      });
      if (res.data?.success) {
        setIsProfileModalOpen(false);
        showToast('Dental Lab letterhead & opening balance saved.');
        fetchLabData();
      }
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to save letterhead settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  // ── Payment Modal Handlers ──
  const openPaymentModal = () => {
    setPaymentForm({
      payment_date: getTodayISO(),
      amount: '',
      payment_method: 'Cash',
      reference: '',
      notes: ''
    });
    setPaymentError('');
    setIsPaymentModalOpen(true);
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    setPaymentError('');
    const amt = Number(paymentForm.amount);
    if (Number.isNaN(amt) || amt <= 0) {
      setPaymentError('Please enter a payment amount greater than 0.');
      return;
    }
    setSavingPayment(true);
    try {
      await createDentalLabPaymentApi({
        payment_date: paymentForm.payment_date,
        amount: amt,
        payment_method: paymentForm.payment_method,
        reference: paymentForm.reference.trim(),
        notes: paymentForm.notes.trim()
      });
      setIsPaymentModalOpen(false);
      showToast(`Recorded lab payment of $${amt.toFixed(2)}.`);
      fetchLabData();
    } catch (err) {
      setPaymentError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (pay) => {
    if (!window.confirm(`Delete lab payment of $${Number(pay.amount || 0).toFixed(2)}?`)) return;
    try {
      await deleteDentalLabPaymentApi(pay._id);
      showToast('Lab payment deleted.');
      fetchLabData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete payment');
    }
  };

  const handlePrint = () => {
    printDentalLabStatement({
      profile,
      orders: filteredOrders,
      summary,
      fromDate,
      toDate,
      fallbackClinic: tenant
    });
  };

  // Client-side instant search filter
  const filteredOrders = orders.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.case_type?.toLowerCase().includes(q) ||
      o.patient_name?.toLowerCase().includes(q) ||
      o.patient_id?.name?.toLowerCase().includes(q) ||
      o.case_number?.toLowerCase().includes(q) ||
      o.order_code?.toLowerCase().includes(q) ||
      o.status?.toLowerCase().includes(q)
    );
  });

  const activeLetterOrders = filteredOrders.filter((o) => o.status !== 'Cancelled');
  const batchTotalUnits = caseRows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  const batchGrandTotal = caseRows.reduce(
    (sum, r) => sum + (Number(r.quantity) || 0) * (Number(r.unit_price) || 0),
    0
  );

  const dateRangeDisplay =
    fromDate && toDate
      ? `${formatDateDMY(fromDate)} : ${formatDateDMY(toDate)}`
      : fromDate
      ? `From ${formatDateDMY(fromDate)}`
      : toDate
      ? `Up to ${formatDateDMY(toDate)}`
      : 'All Dates';

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── Page Header ── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <FlaskConical className="w-6 h-6 text-blue-600" />
            <span>Dental Lab &amp; Prosthetics Ledger</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record dental lab prosthetic cases, 4-quadrant tooth charts, lab payments, and print official English lab statements
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openProfileModal}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <span>Lab Header &amp; Balance</span>
          </button>

          <button
            type="button"
            onClick={openPaymentModal}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs rounded-xl transition cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Record Payment</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Statement</span>
          </button>

          <button
            type="button"
            onClick={openCreateOrder}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Lab Case</span>
          </button>
        </div>
      </div>

      {/* ── KPI Summary Cards (Total Units & Total Amount Due) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Units</span>
          <p className="text-2xl font-black text-slate-900 font-mono mt-1">{summary.totalUnits}</p>
          <span className="text-[10px] text-slate-500 font-medium">Prostheses in period</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-rose-200/80 shadow-2xs">
          <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider">Total Amount Due</span>
          <p className="text-2xl font-black text-rose-600 font-mono mt-1">${formatNum(summary.totalAmountDue)}</p>
          <span className="text-[10px] text-rose-600 font-semibold">Net payable balance</span>
        </div>
      </div>

      {/* ── Main Ledger Card ── */}
      <div className="bg-white border-y sm:border border-slate-200 shadow-2xs">
        {/* Tabs + Period Filter Bar */}
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Tabs */}
          <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveTab('cases')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'cases' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Lab Cases ({filteredOrders.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('letter')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'letter' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Statement Letter</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'payments' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Lab Payments ({payments.length})</span>
            </button>
          </div>

          {/* Period Date Filters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-transparent font-mono font-bold text-slate-800 text-xs focus:outline-none cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-slate-500">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-transparent font-mono font-bold text-slate-800 text-xs focus:outline-none cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const r = getMonthRange();
                setFromDate(r.from);
                setToDate(r.to);
              }}
              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-xl text-[11px] transition cursor-pointer"
            >
              This Month
            </button>

            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[11px] transition cursor-pointer"
            >
              All Time
            </button>
          </div>
        </div>

        {/* Search Bar (for Cases tab) */}
        {activeTab === 'cases' && (
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by case type (e.g. ZIRCONIA, Porcelain BAOT) or order code..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
              />
            </div>
          </div>
        )}

        {/* ── TAB 1: INTERACTIVE LAB CASES TABLE ── */}
        {activeTab === 'cases' && (
          <div>
            {loading ? (
              <div className="py-16 text-center">
                <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2.5" />
                <p className="text-xs text-slate-400 font-medium">Loading dental lab cases...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-16 m-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center px-4">
                <FlaskConical className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No dental lab cases found for this period</p>
                <p className="text-xs text-slate-400 mt-1">
                  Click &ldquo;Add Lab Case&rdquo; to enter a tooth chart, case type, patient info, and unit pricing.
                </p>
                <button
                  type="button"
                  onClick={openCreateOrder}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Dental Lab Case</span>
                </button>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[960px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4 text-center w-[140px]">Case Description</th>
                      <th className="py-3 px-4">Case Type</th>
                      <th className="py-3 px-3 text-center">Quantity</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Unit Price</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredOrders.map((order) => (
                      <tr key={order._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 text-center">
                          <PalmerCrossCell teeth={order.teeth} compact />
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 block">
                            {order.case_type} x {order.quantity}
                          </span>
                          {order.shade && (
                            <span className="text-[10px] text-slate-400 font-semibold">Shade: {order.shade}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                          {order.quantity}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateYMD(order.order_date)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                          ${formatNum(order.unit_price)} ({order.quantity})
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                          ${formatNum(order.total_price)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditOrder(order)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                              title="Edit Case"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOrder(order)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Delete Case"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: OFFICIAL PRINTABLE ENGLISH STATEMENT LETTER PREVIEW ── */}
        {activeTab === 'letter' && (
          <div className="p-4 sm:p-8 bg-slate-100/80">
            <div className="max-w-[820px] mx-auto mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-600">
                Live preview of the English Dental Lab Statement Letter ({dateRangeDisplay})
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openProfileModal}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Edit Header / Opening Balance
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </div>

            {/* Paper Letter Sheet */}
            <div className="max-w-[820px] mx-auto bg-white border border-slate-300 shadow-lg p-6 sm:p-10 text-black font-serif">
              {/* Header */}
              <div className="text-center pb-3 border-b-2 border-black">
                <h2 className="text-2xl font-bold tracking-wider uppercase">
                  {profile?.lab_name || tenant?.name || 'DENTAL LAB'}
                </h2>
                {(profile?.lab_address || tenant?.address) && (
                  <p className="text-sm font-bold mt-1.5">{profile?.lab_address || tenant?.address}</p>
                )}
                {(profile?.lab_phone || tenant?.phone) && (
                  <p className="text-sm font-bold mt-1">{profile?.lab_phone || tenant?.phone}</p>
                )}
              </div>

              {/* Client Name & Date Range */}
              <div className="text-center my-3">
                <p className="text-base font-bold underline">
                  {profile?.client_name || tenant?.name || 'Dental Clinic'}
                </p>
                <p className="text-sm font-bold tracking-wide mt-0.5">{dateRangeDisplay}</p>
              </div>

              {/* Bordered 6-Column Statement Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border-[1.5px] border-black text-xs text-center">
                  <thead>
                    <tr className="bg-slate-50 font-bold">
                      <th className="border border-black py-1.5 px-2 w-[128px]">Case description</th>
                      <th className="border border-black py-1.5 px-2">Case type</th>
                      <th className="border border-black py-1.5 px-2">Quantity</th>
                      <th className="border border-black py-1.5 px-2">Date</th>
                      <th className="border border-black py-1.5 px-2">Unit price</th>
                      <th className="border border-black py-1.5 px-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeLetterOrders.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="border border-black py-8 text-slate-500 font-sans">
                          No cases recorded for this period. Click &ldquo;Add Lab Case&rdquo; to populate this statement.
                        </td>
                      </tr>
                    ) : (
                      activeLetterOrders.map((order) => (
                        <tr key={order._id}>
                          <td className="border border-black p-0">
                            <PalmerCrossCell teeth={order.teeth} compact />
                          </td>
                          <td className="border border-black py-1.5 px-2 font-bold">
                            {order.case_type} x {order.quantity}
                          </td>
                          <td className="border border-black py-1.5 px-2 font-bold">{order.quantity}</td>
                          <td className="border border-black py-1.5 px-2 whitespace-nowrap font-bold">
                            {formatDateYMD(order.order_date)}
                          </td>
                          <td className="border border-black py-1.5 px-2 whitespace-nowrap font-bold">
                            {formatNum(order.unit_price)} ({order.quantity})
                          </td>
                          <td className="border border-black py-1.5 px-2 font-bold">
                            {formatNum(order.total_price)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* 2-Column English Totals Footer (matching reference letter) */}
              <div className="mt-6 px-2 sm:px-10 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm font-bold">
                <div className="space-y-1.5">
                  <div className="flex justify-between gap-4">
                    <span>Paid During Period :</span>
                    <span>{formatNum(summary.paidDuringPeriod)}</span>
                  </div>
                  <div className="flex justify-between gap-4 pt-1.5 border-t border-black text-base">
                    <span>Total Amount Due :</span>
                    <span>{formatNum(summary.totalAmountDue)}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between gap-4">
                    <span>Total Units :</span>
                    <span>{summary.totalUnits}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span>Period Total :</span>
                    <span>{formatNum(summary.periodTotal)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span>Previous Balance :</span>
                    <span>{formatNum(summary.previousBalance)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: LAB PAYMENTS HISTORY ── */}
        {activeTab === 'payments' && (
          <div className="p-4 sm:p-5">
            {payments.length === 0 ? (
              <div className="py-14 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center">
                <CreditCard className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No payments recorded in this period</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click &ldquo;Record Payment&rdquo; to track settlements made to the dental lab.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Notes</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((pay) => (
                      <tr key={pay._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">
                          {formatDateYMD(pay.payment_date)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">{pay.payment_method}</td>
                        <td className="py-3 px-4 font-mono text-slate-500">{pay.reference || '—'}</td>
                        <td className="py-3 px-4 text-slate-600">{pay.notes || '—'}</td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                          ${formatNum(pay.amount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(pay)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Payment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: ADD MULTIPLE / EDIT DENTAL LAB CASES (4-QUADRANT CROSS)      */}
      {/* ===================================================================== */}
      <Modal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        icon={FlaskConical}
        title={editingOrder ? 'Edit Dental Lab Case' : 'Add Dental Lab Case(s)'}
        subtitle={
          editingOrder
            ? 'Update the Palmer 4-quadrant tooth cross, case type, quantity, date, and unit price.'
            : 'Add one or multiple dental lab cases at once — each with its own tooth chart, case type, quantity, and price.'
        }
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveOrder} className="space-y-4 text-xs">
          {orderError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{orderError}</span>
            </div>
          )}

          {/* Scrollable List of Case Cards */}
          <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
            {caseRows.map((row, idx) => {
              const rowTotal = (Number(row.quantity) || 0) * (Number(row.unit_price) || 0);
              return (
                <div
                  key={row._key}
                  className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs"
                >
                  {/* Case Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <span className="font-black text-slate-800 text-xs">
                        {editingOrder ? 'Case Details' : `Case #${idx + 1}`}
                      </span>
                      <div className="bg-white border border-slate-300 rounded-md px-1.5 py-0.5">
                        <PalmerCrossCell teeth={row.teeth} compact />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-lg">
                        Subtotal: ${formatNum(rowTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleClearCaseTeeth(idx)}
                        className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                        title="Clear selected teeth for this case"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Clear Teeth</span>
                      </button>
                      {!editingOrder && caseRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCaseRow(idx)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition cursor-pointer"
                          title="Remove this case"
                        >
                          <X className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-4">
                    {/* 1. Independent 4-Quadrant Tooth Chart */}
                    <div className="p-3 bg-slate-50/80 border border-slate-200/80 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-700">
                          Case Description — 4-Quadrant Tooth Chart
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Click teeth or type digits · auto-updates quantity
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {/* Upper Right */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">Upper Right (UR)</label>
                            <input
                              type="text"
                              value={row.teeth.upper_right}
                              onChange={(e) => updateCaseTeethQuadrant(idx, 'upper_right', e.target.value)}
                              placeholder="e.g. 5432"
                              className="w-24 px-2 py-0.5 text-right font-mono font-bold text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UR_TEETH.map((d) => {
                              const active = row.teeth.upper_right.includes(d);
                              return (
                                <button
                                  key={`ur-${idx}-${d}`}
                                  type="button"
                                  onClick={() => handleToggleCaseToothButton(idx, 'upper_right', d, UR_TEETH)}
                                  className={`py-1 rounded-lg font-mono font-bold text-[11px] border transition cursor-pointer ${
                                    active
                                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                      : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Upper Left */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">Upper Left (UL)</label>
                            <input
                              type="text"
                              value={row.teeth.upper_left}
                              onChange={(e) => updateCaseTeethQuadrant(idx, 'upper_left', e.target.value)}
                              placeholder="e.g. 345"
                              className="w-24 px-2 py-0.5 text-left font-mono font-bold text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UL_TEETH.map((d) => {
                              const active = row.teeth.upper_left.includes(d);
                              return (
                                <button
                                  key={`ul-${idx}-${d}`}
                                  type="button"
                                  onClick={() => handleToggleCaseToothButton(idx, 'upper_left', d, UL_TEETH)}
                                  className={`py-1 rounded-lg font-mono font-bold text-[11px] border transition cursor-pointer ${
                                    active
                                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                      : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Lower Right */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">Lower Right (LR)</label>
                            <input
                              type="text"
                              value={row.teeth.lower_right}
                              onChange={(e) => updateCaseTeethQuadrant(idx, 'lower_right', e.target.value)}
                              placeholder="e.g. 45"
                              className="w-24 px-2 py-0.5 text-right font-mono font-bold text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UR_TEETH.map((d) => {
                              const active = row.teeth.lower_right.includes(d);
                              return (
                                <button
                                  key={`lr-${idx}-${d}`}
                                  type="button"
                                  onClick={() => handleToggleCaseToothButton(idx, 'lower_right', d, UR_TEETH)}
                                  className={`py-1 rounded-lg font-mono font-bold text-[11px] border transition cursor-pointer ${
                                    active
                                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                      : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Lower Left */}
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">Lower Left (LL)</label>
                            <input
                              type="text"
                              value={row.teeth.lower_left}
                              onChange={(e) => updateCaseTeethQuadrant(idx, 'lower_left', e.target.value)}
                              placeholder="e.g. 45"
                              className="w-24 px-2 py-0.5 text-left font-mono font-bold text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                            />
                          </div>
                          <div className="grid grid-cols-8 gap-1">
                            {UL_TEETH.map((d) => {
                              const active = row.teeth.lower_left.includes(d);
                              return (
                                <button
                                  key={`ll-${idx}-${d}`}
                                  type="button"
                                  onClick={() => handleToggleCaseToothButton(idx, 'lower_left', d, UL_TEETH)}
                                  className={`py-1 rounded-lg font-mono font-bold text-[11px] border transition cursor-pointer ${
                                    active
                                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                      : 'bg-slate-50 hover:bg-blue-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Case Type & Quick Presets */}
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700">Case Type *</label>
                      <div className="flex flex-wrap gap-1.5">
                        {CASE_TYPE_PRESETS.map((preset) => (
                          <button
                            key={`${idx}-${preset}`}
                            type="button"
                            onClick={() => updateCaseField(idx, 'case_type', preset)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              row.case_type === preset
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        value={row.case_type}
                        onChange={(e) => updateCaseField(idx, 'case_type', e.target.value)}
                        placeholder="e.g. Porcelain (BAOT), ZIRCONIA, E-MAX"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                    </div>

                    {/* 3. Quantity, Unit Price, Date, Shade */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity *</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={row.quantity}
                          onChange={(e) => updateCaseField(idx, 'quantity', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 bg-white focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit Price ($) *</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={row.unit_price}
                          onChange={(e) => updateCaseField(idx, 'unit_price', e.target.value)}
                          placeholder="e.g. 20"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 bg-white focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Date *</label>
                        <input
                          type="date"
                          required
                          value={row.order_date}
                          onChange={(e) => updateCaseField(idx, 'order_date', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-slate-800 bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Tooth Shade</label>
                        <input
                          type="text"
                          value={row.shade}
                          onChange={(e) => updateCaseField(idx, 'shade', e.target.value)}
                          placeholder="e.g. A2, B1"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* + Add Another Case Button (Add Mode only) */}
          {!editingOrder && (
            <button
              type="button"
              onClick={handleAddAnotherCase}
              className="w-full py-2.5 px-4 border-2 border-dashed border-blue-200 hover:border-blue-400 bg-blue-50/40 hover:bg-blue-50 text-blue-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Another Case</span>
            </button>
          )}

          {/* Live Calculated Batch / Line Summary Strip */}
          <div className="p-3 bg-blue-50/80 border border-blue-200/80 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-blue-900">
            {caseRows.length === 1 ? (
              <span>
                Line Summary:{' '}
                <span className="font-mono">
                  {caseRows[0].case_type || 'Case'} x {caseRows[0].quantity || 0} @ $
                  {formatNum(caseRows[0].unit_price)} ({caseRows[0].quantity || 0})
                </span>
              </span>
            ) : (
              <span>
                Batch Summary:{' '}
                <span className="font-mono">
                  {caseRows.length} Cases · {batchTotalUnits} Total Units
                </span>
              </span>
            )}
            <span className="font-mono font-black text-base text-blue-700">
              {caseRows.length > 1 ? 'Grand Total' : 'Total'}: ${formatNum(batchGrandTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsOrderModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingOrder}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {savingOrder
                ? 'Saving...'
                : editingOrder
                ? 'Save Case Changes'
                : caseRows.length > 1
                ? `Save ${caseRows.length} Lab Cases ($${formatNum(batchGrandTotal)})`
                : 'Save Dental Lab Case'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ===================================================================== */}
      {/* MODAL 2: LAB HEADER & OPENING / PREVIOUS BALANCE SETTINGS             */}
      {/* ===================================================================== */}
      <Modal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        icon={Settings}
        title="Dental Lab Statement Header & Opening Balance"
        subtitle="Configure the lab name, location, phones, clinic account name, and opening balance printed on the statement."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
          {profileError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Dental Lab Name (Letter Title) *
            </label>
            <input
              type="text"
              required
              value={profileForm.lab_name}
              onChange={(e) => setProfileForm({ ...profileForm, lab_name: e.target.value })}
              placeholder="e.g. SIFAT DENTAL"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-bold text-slate-900 bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Location / Address</label>
            <input
              type="text"
              value={profileForm.lab_address}
              onChange={(e) => setProfileForm({ ...profileForm, lab_address: e.target.value })}
              placeholder="e.g. Hamar Weyne, Mogadishu"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Phone Numbers</label>
            <input
              type="text"
              value={profileForm.lab_phone}
              onChange={(e) => setProfileForm({ ...profileForm, lab_phone: e.target.value })}
              placeholder="e.g. 0771757657 / 0613915648"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono text-slate-800 bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Client / Clinic Account Name (Above Date Range)
            </label>
            <input
              type="text"
              value={profileForm.client_name}
              onChange={(e) => setProfileForm({ ...profileForm, client_name: e.target.value })}
              placeholder="e.g. Al-Dawaa Dental Clinic"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Opening / Previous Balance ($)
            </label>
            <input
              type="number"
              step="0.01"
              value={profileForm.opening_balance}
              onChange={(e) => setProfileForm({ ...profileForm, opening_balance: e.target.value })}
              placeholder="0.00"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 bg-white focus:outline-none focus:border-blue-500"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Added to prior-period unpaid cases to calculate Previous Balance automatically.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ===================================================================== */}
      {/* MODAL 3: RECORD DENTAL LAB PAYMENT                                    */}
      {/* ===================================================================== */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        icon={CreditCard}
        title="Record Dental Lab Payment"
        subtitle="Log a payment made to the dental lab to update Paid During Period and Total Amount Due."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePayment} className="space-y-3.5 text-xs">
          {paymentError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{paymentError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={paymentForm.payment_date}
                onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-slate-800 bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount ($) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Method</label>
              <select
                value={paymentForm.payment_method}
                onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-slate-800 bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Reference / Receipt #</label>
              <input
                type="text"
                value={paymentForm.reference}
                onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-slate-800 bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              placeholder="e.g. Partial settlement for October cases"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-slate-800 bg-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPayment}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {savingPayment ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DentalLabManager;
