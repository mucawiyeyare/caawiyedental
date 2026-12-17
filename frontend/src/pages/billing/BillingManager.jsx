import { plainLetterCss } from '../../utils/plainLetterCss.js';
import React, { useState, useEffect, useRef } from 'react';
import {
  getInvoicesApi,
  applyDiscountApi,
  recordPaymentApi,
  updateInvoiceApi,
  deleteInvoiceApi,
  getDailyIncomeApi
} from '../../api/endpoints.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ReceiptModal from '../../components/ui/ReceiptModal.jsx';
import ConsultationTokenModal from '../../components/ui/ConsultationTokenModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getClinicDetails } from '../../utils/clinicInfo.js';
import {
  CreditCard,
  Search,
  DollarSign,
  Percent,
  Receipt,
  FileText,
  CheckCircle,
  CheckCircle2,
  Printer,
  Ticket,
  Lock,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Edit3,
  Trash2,
  Plus,
  Download,
  Calendar,
  Eye,
  User,
  Stethoscope,
  Clock,
  MoreVertical,
  ArrowUpDown,
  UserCircle2
} from 'lucide-react';

const BillingManager = () => {
  const { user, tenant } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const isStrictCashier = user?.role === 'Receptionist/Cashier' || user?.role === 'Cashier' || user?.role === 'Receptionist';
  const isCashier = isStrictCashier || isAdmin;
  const clinic = getClinicDetails(tenant, user);

  const [invoices, setInvoices] = useState([]);
  const [todayCollected, setTodayCollected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Selected invoice & Modals
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [isInvoiceDetailOpen, setIsInvoiceDetailOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [currentPayment, setCurrentPayment] = useState(null);

  // Edit Invoice Form State
  const [editItems, setEditItems] = useState([]);
  const [editDiscount, setEditDiscount] = useState(0);

  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchInvoices();
    fetchTodayIncome();
  }, [statusFilter]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      // Fetch ALL invoices at all times
      const res = await getInvoicesApi({ status: statusFilter || undefined });
      setInvoices(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTodayIncome = async () => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const res = await getDailyIncomeApi({ date: todayStr });
      if (res.data?.data?.summary?.total_income !== undefined) {
        setTodayCollected(Number(res.data.data.summary.total_income) || 0);
      }
    } catch (e) {
      console.error('Error fetching today income:', e);
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const q = search.toLowerCase().trim();
    return (
      inv.invoice_number?.toLowerCase().includes(q) ||
      inv.patient_id?.name?.toLowerCase().includes(q) ||
      inv.patient_id?.patient_number?.toLowerCase().includes(q) ||
      inv.patient_id?.telephone?.toLowerCase().includes(q) ||
      inv.doctor_id?.full_name?.toLowerCase().includes(q) ||
      inv.doctor_id?.username?.toLowerCase().includes(q)
    );
  });

  // Accurate aggregate totals for all invoices
  const totalInvoiced = invoices.reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0);
  const totalOutstanding = invoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0);

  // Today's scoped metrics for Cashier & Receptionist
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayInvoices = invoices.filter((inv) => new Date(inv.createdAt) >= startOfToday);
  const todayInvoiced = todayInvoices.reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0);
  const todayOutstanding = todayInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0);

  const [cashierDiscount, setCashierDiscount] = useState(0);

  // Financial calculations for selected invoice in Cashier POS Modal
  const invoiceItems = selectedInvoice?.items || [];
  const totalPatientCost = Number(selectedInvoice?.subtotal || selectedInvoice?.total_amount || 0);
  const previouslyPaid = Number(selectedInvoice?.paid_amount || 0);
  const approvedDiscount = Number(selectedInvoice?.discount || 0);
  
  const baseOutstanding = Math.max(0, totalPatientCost - previouslyPaid - approvedDiscount);
  const currentCashierDiscount = Math.max(0, Number(cashierDiscount) || 0);
  const cashierDiscountExceeded = currentCashierDiscount > baseOutstanding + 0.001;
  const effectiveOutstanding = Math.max(0, baseOutstanding - currentCashierDiscount);
  const maxPaymentAllowed = effectiveOutstanding;

  const payingNow = Number(paymentAmount) || 0;
  const paymentExceeded = payingNow > maxPaymentAllowed + 0.001;
  const isZeroPayment = payingNow <= 0 && effectiveOutstanding > 0;
  const remainingBalance = Math.max(0, effectiveOutstanding - payingNow);

  const handleOpenPayment = (inv) => {
    setSelectedInvoice(inv);
    const invBalance = inv.balance !== undefined ? inv.balance : Math.max(0, (inv.total_amount || 0) - (inv.paid_amount || 0));
    setPaymentAmount(invBalance > 0 ? invBalance : 0);
    setCashierDiscount(0);
    setIsPaymentModalOpen(true);
  };

  const handleOpenInvoiceDetail = (inv) => {
    setSelectedInvoice(inv);
    setIsInvoiceDetailOpen(true);
  };

  const handleOpenDiscount = (inv) => {
    setSelectedInvoice(inv);
    setDiscountAmount(inv.discount || 0);
    setIsDiscountModalOpen(true);
  };

  const handleOpenToken = (inv) => {
    setSelectedInvoice(inv);
    setIsTokenModalOpen(true);
  };

  const handleOpenEdit = (inv) => {
    setSelectedInvoice(inv);
    setEditItems((inv.items || []).map(it => ({
      ...it,
      item_type: it.item_type || 'Treatment',
      description: it.description || '',
      quantity: it.quantity || 1,
      unit_price: it.unit_price || 0,
      total_price: it.total_price || (it.quantity * it.unit_price) || 0
    })));
    setEditDiscount(inv.discount || 0);
    setIsEditModalOpen(true);
  };

  const handleProcessPayment = async (e) => {
    e.preventDefault();
    if (paymentExceeded) {
      alert(`Payment amount cannot exceed the patient's outstanding balance of $${maxPaymentAllowed.toFixed(2)}.`);
      return;
    }
    if (cashierDiscountExceeded) {
      alert(`Cashier discount cannot exceed the outstanding balance of $${baseOutstanding.toFixed(2)}.`);
      return;
    }
    if (isZeroPayment) {
      alert('Payment amount must be greater than $0.00.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordPaymentApi({
        invoice_id: selectedInvoice._id,
        amount: Number(payingNow),
        payment_method: paymentMethod,
        discount: currentCashierDiscount > 0 ? currentCashierDiscount : undefined,
        notes: currentCashierDiscount > 0 ? `Settled with $${currentCashierDiscount} discount` : ''
      });

      setIsPaymentModalOpen(false);
      fetchInvoices();
      fetchTodayIncome();
      if (res.data?.data?.payment) {
        setCurrentPayment(res.data.data.payment);
        setIsReceiptModalOpen(true);
      }
    } catch (err) {
      console.error('Error recording payment:', err);
      alert(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditInvoice = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const subtotal = editItems.reduce((sum, it) => sum + (Number(it.total_price) || 0), 0);
      const discount = Number(editDiscount) || 0;
      const total_amount = Math.max(0, subtotal - discount);

      await updateInvoiceApi(selectedInvoice._id, {
        items: editItems,
        discount,
        subtotal,
        total_amount
      });

      setIsEditModalOpen(false);
      fetchInvoices();
      fetchTodayIncome();
    } catch (err) {
      console.error('Error updating invoice:', err);
      alert(err.response?.data?.message || 'Failed to update invoice');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddEditItem = () => {
    setEditItems([
      ...editItems,
      { item_type: 'Treatment', description: '', quantity: 1, unit_price: 0, total_price: 0 }
    ]);
  };

  const handleUpdateEditItem = (index, field, value) => {
    const updated = [...editItems];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'quantity' || field === 'unit_price') {
      const q = field === 'quantity' ? Number(value) || 0 : Number(updated[index].quantity) || 0;
      const p = field === 'unit_price' ? Number(value) || 0 : Number(updated[index].unit_price) || 0;
      updated[index].total_price = q * p;
    }
    setEditItems(updated);
  };

  const handleRemoveEditItem = (index) => {
    setEditItems(editItems.filter((_, i) => i !== index));
  };

  // Official single invoice printing
  const handlePrintInvoice = (invToPrint) => {
    const inv = invToPrint || selectedInvoice;
    if (!inv) return;

    const patient = inv.patient_id || {};
    const doctorName = formatDoctorName(inv.doctor_id);
    const clinicName = clinic.name;
    const clinicAddress = clinic.contactLine || clinic.address || '';
    const clinicPhone = clinic.phone || '';
    const items = inv.items || [];
    const subtotal = Number(inv.subtotal || inv.total_amount || 0);
    const discount = Number(inv.discount || 0);
    const totalAmount = Number(inv.total_amount || 0);
    const paidAmount = Number(inv.paid_amount || 0);
    const balance = Number(inv.balance || 0);
    const isPaid = inv.status === 'Paid' || balance <= 0;

    const printWindow = window.open('', '_blank', 'width=800,height=950');
    if (!printWindow) {
      alert('Popup blocker prevented print window from opening. Please allow popups for this site.');
      return;
    }

    const itemsRows = items.map((item) => `
      <tr>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 600; color: #1e293b;">${item.description || item.item_type || 'Service'}</td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #64748b;">${item.item_type || 'Treatment'}</td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; text-align: center; font-family: monospace;">${item.quantity || 1}</td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace;">$${Number(item.unit_price || 0).toFixed(2)}</td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 700; color: #0f172a;">$${Number(item.total_price || (item.quantity * item.unit_price) || 0).toFixed(2)}</td>
      </tr>
    `).join('');

    printWindow.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice – ${inv.invoice_number}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { background: #ffffff; color: #1e293b; font-size: 12px; line-height: 1.5; padding: 20px; max-width: 720px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 14px; margin-bottom: 16px; }
    .clinic-name { font-size: 18px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: 0.04em; }
    .clinic-subtitle { font-size: 10px; font-weight: 700; color: #d97706; text-transform: uppercase; margin-top: 2px; }
    .clinic-meta { font-size: 10px; color: #64748b; margin-top: 3px; font-family: monospace; }
    .status-stamp { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-weight: 800; font-size: 11px; text-transform: uppercase; margin-top: 6px; }
    .status-paid { background: #ecfdf5; color: #059669; border: 1.5px solid #10b981; }
    .status-due { background: #fff7ed; color: #ea580c; border: 1.5px solid #f97316; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 16px; font-size: 11px; }
    .info-col span { display: block; color: #64748b; font-size: 10px; text-transform: uppercase; font-weight: 600; margin-bottom: 2px; }
    .info-col strong { color: #0f172a; font-size: 13px; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11px; }
    .items-table th { background: #f1f5f9; padding: 9px 12px; text-align: left; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #475569; border-bottom: 1.5px solid #cbd5e1; }
    .totals-box { margin-left: auto; width: 280px; background: #0f172a; color: #ffffff; border-radius: 12px; padding: 12px 14px; font-size: 11px; margin-bottom: 24px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .totals-row.main { border-top: 1px solid #334155; padding-top: 6px; font-weight: 800; font-size: 13px; color: #38bdf8; }
    .totals-row.balance { color: #f87171; font-weight: 800; font-size: 13px; border-top: 1px dashed #334155; padding-top: 6px; }
    .footer { text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 24px; }
${plainLetterCss()}
    body { padding: 12mm !important; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${clinic.logo}" alt="${clinicName}" onerror="this.onerror=null;this.src='/logo.svg'" />
    <h1 class="clinic-name">${clinicName}</h1>
    <div class="clinic-subtitle">Official Patient Billing Statement</div>
    <div class="clinic-meta">${clinicAddress} • Tel: ${clinicPhone}</div>
    <div class="status-stamp ${isPaid ? 'status-paid' : 'status-due'}">
      ${isPaid ? '✓ FULLY PAID' : `BALANCE DUE: $${balance.toFixed(2)}`}
    </div>
  </div>

  <div class="info-grid">
    <div class="info-col">
      <span>Patient Details:</span>
      <strong>${patient.name || 'Walk-in Patient'}</strong>
      <div style="color: #64748b; font-size: 11px; margin-top: 2px;">Patient No: ${patient.patient_number || '—'}</div>
      <div style="color: #64748b; font-size: 11px;">Phone: ${patient.telephone || '—'}</div>
    </div>
    <div class="info-col" style="text-align: right;">
      <span>Invoice Details:</span>
      <strong style="color: #2563eb;">${inv.invoice_number}</strong>
      <div style="color: #64748b; font-size: 11px; margin-top: 2px;">Date: ${new Date(inv.createdAt).toLocaleDateString()}</div>
      <div style="color: #64748b; font-size: 11px;">Attending Doctor: <strong>${doctorName}</strong></div>
    </div>
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align: center;">Category</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Unit Price</th>
        <th style="text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows || '<tr><td colspan="5" style="padding: 12px; text-align: center; color: #94a3b8;">No itemized treatments recorded</td></tr>'}
    </tbody>
  </table>

  <div class="totals-box">
    <div class="totals-row">
      <span>Subtotal:</span>
      <span style="font-family: monospace;">$${subtotal.toFixed(2)}</span>
    </div>
    ${discount > 0 ? `
    <div class="totals-row" style="color: #34d399;">
      <span>Discount:</span>
      <span style="font-family: monospace;">-$${discount.toFixed(2)}</span>
    </div>` : ''}
    <div class="totals-row main">
      <span>Total Amount:</span>
      <span style="font-family: monospace;">$${totalAmount.toFixed(2)}</span>
    </div>
    <div class="totals-row">
      <span>Amount Paid:</span>
      <span style="font-family: monospace;">$${paidAmount.toFixed(2)}</span>
    </div>
    <div class="totals-row balance">
      <span>Balance Remaining:</span>
      <span style="font-family: monospace;">$${balance.toFixed(2)}</span>
    </div>
  </div>

  <div style="display: flex; justify-content: space-between; margin-top: 36px; padding: 0 20px;">
    <div class="sign-line" style="text-align: center; width: 160px; padding-top: 6px; font-size: 10px; color: #64748b;">
      Patient / Guardian Signature
    </div>
    <div class="sign-line" style="text-align: center; width: 160px; padding-top: 6px; font-size: 10px; color: #64748b;">
      Authorized Cashier / Doctor
    </div>
  </div>

  <div class="footer">
    Thank you for choosing ${clinicName}. For inquiries, contact ${clinicPhone}.<br/>
    Generated on ${new Date().toLocaleString()}
  </div>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>`);
    printWindow.document.close();
  };

  // Official consolidated invoices ledger statement printing
  const handlePrintAllInvoices = () => {
    if (invoices.length === 0) {
      alert('No invoice records to print.');
      return;
    }

    const clinicName = clinic.name;
    const clinicAddress = clinic.contactLine || clinic.address || '';
    const clinicPhone = clinic.phone || '';

    const printWindow = window.open('', '_blank', 'width=950,height=900');
    if (!printWindow) {
      alert('Popup blocker prevented print window from opening. Please allow popups for this site.');
      return;
    }

    const rows = filteredInvoices.map((inv) => `
      <tr>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: 700; color: #2563eb;">${inv.invoice_number}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${new Date(inv.createdAt).toLocaleDateString()}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${inv.patient_id?.name || 'Walk-in'}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; color: #475569;">${formatDoctorName(inv.doctor_id)}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 700;">$${Number(inv.total_amount || 0).toFixed(2)}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; color: #d97706;">${Number(inv.discount || 0) > 0 ? `-$${Number(inv.discount).toFixed(2)}` : '—'}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; color: #059669; font-weight: 700;">$${Number(inv.paid_amount || 0).toFixed(2)}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; color: #e11d48; font-weight: 700;">$${Number(inv.balance || 0).toFixed(2)}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; font-weight: 700;">${inv.status || 'Pending'}</td>
      </tr>
    `).join('');

    printWindow.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Consolidated Invoices Ledger – ${clinicName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    @page { size: landscape; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { background: #ffffff; color: #1e293b; font-size: 10px; line-height: 1.4; padding: 15px; }
    .header { text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 12px; }
    .clinic-name { font-size: 16px; font-weight: 900; color: #0f172a; text-transform: uppercase; }
    .clinic-meta { font-size: 10px; color: #64748b; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; margin-top: 10px; }
    th { background: #1d4ed8; color: #ffffff; padding: 7px 8px; text-align: left; font-size: 9px; text-transform: uppercase; }
    th.text-right { text-align: right; }
    th.text-center { text-align: center; }
    tfoot td { background: #f1f5f9; font-weight: 800; padding: 8px; border-top: 2px solid #cbd5e1; }
${plainLetterCss()}
  </style>
</head>
<body>
  <div class="header">
    <img src="${clinic.logo}" alt="${clinicName}" onerror="this.onerror=null;this.src='/logo.svg'" />
    <div class="clinic-name">${clinicName}</div>
    <div style="font-weight: 700; color: #d97706; text-transform: uppercase; font-size: 11px;">Consolidated Invoices & Billing Ledger</div>
    <div class="clinic-meta">${clinicAddress} • Tel: ${clinicPhone} • Report Date: ${new Date().toLocaleDateString()}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Invoice #</th>
        <th>Date</th>
        <th>Patient Name</th>
        <th>Doctor</th>
        <th class="text-right">Total ($)</th>
        <th class="text-right">Discount</th>
        <th class="text-right">Paid ($)</th>
        <th class="text-right">Balance ($)</th>
        <th class="text-center">Status</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="4" style="text-transform: uppercase;">Totals (${filteredInvoices.length} Invoices)</td>
        <td style="text-align: right; font-family: monospace;">$${totalInvoiced.toFixed(2)}</td>
        <td style="text-align: right; font-family: monospace; color: #d97706;">-$${invoices.reduce((s, i) => s + (Number(i.discount) || 0), 0).toFixed(2)}</td>
        <td style="text-align: right; font-family: monospace; color: #059669;">$${invoices.reduce((s, i) => s + (Number(i.paid_amount) || 0), 0).toFixed(2)}</td>
        <td style="text-align: right; font-family: monospace; color: #e11d48;">$${totalOutstanding.toFixed(2)}</td>
        <td style="text-align: center;">Ledger Active</td>
      </tr>
    </tfoot>
  </table>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>`);
    printWindow.document.close();
  };

  const handleDeleteInvoice = async (id) => {
    try {
      await deleteInvoiceApi(id);
      setDeleteConfirmId(null);
      fetchInvoices();
      fetchTodayIncome();
    } catch (err) {
      console.error('Error deleting invoice:', err);
      alert(err.response?.data?.message || 'Failed to delete invoice');
    }
  };

  // Clean doctor name formatting (prevents duplicate "Dr. Dr.")
  const formatDoctorName = (doc) => {
    if (!doc) return 'Dr. System Administrator';
    let name = (typeof doc === 'string' ? doc : (doc.full_name || doc.username || '')).trim();
    if (!name) return 'Dr. System Administrator';
    while (/^Dr\.?\s+/i.test(name)) {
      name = name.replace(/^Dr\.?\s+/i, '').trim();
    }
    return `Dr. ${name}`;
  };

  const handleExportCSV = () => {
    if (invoices.length === 0) {
      alert('No invoice records to export.');
      return;
    }

    const headers = ['Invoice #', 'Date', 'Patient Name', 'Patient #', 'Phone', 'Doctor', 'Subtotal ($)', 'Discount ($)', 'Total ($)', 'Paid ($)', 'Balance ($)', 'Status'];
    const rows = invoices.map(inv => [
      inv.invoice_number,
      new Date(inv.createdAt).toLocaleDateString(),
      `"${inv.patient_id?.name || 'Patient'}"`,
      inv.patient_id?.patient_number || '',
      inv.patient_id?.telephone || '',
      `"${formatDoctorName(inv.doctor_id)}"`,
      inv.subtotal || inv.total_amount,
      inv.discount || 0,
      inv.total_amount || 0,
      inv.paid_amount || 0,
      inv.balance || 0,
      inv.status || 'Pending'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const clinicSlug = (user?.clinic?.name || 'SODMAS').replace(/\s+/g, '_');
    link.setAttribute('download', `${clinicSlug}_All_Invoices_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* ── Page Header & Action Controls ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Billing & Consolidated Invoices
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Manage patient accounts, POS payments, discounts, and itemized billing ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl border border-emerald-200 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            onClick={handlePrintAllInvoices}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print All Billing Invoices</span>
          </button>
        </div>
      </div>

      {/* ── 3 Summary KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* CARD 1: INVOICED */}
        <div className="p-5 sm:p-6 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {isStrictCashier ? 'TODAY BILLED / INVOICED' : 'TOTAL INVOICED'}
          </span>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            ${(isStrictCashier ? todayInvoiced : totalInvoiced).toFixed(2)}
          </p>
          <span className="text-xs text-slate-400 font-medium block">
            {isStrictCashier ? `${todayInvoices.length} invoices generated today` : `${invoices.length} total invoices generated`}
          </span>
        </div>

        {/* CARD 2: TODAY COLLECTED */}
        <div className="p-5 sm:p-6 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1.5">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              TOTAL COLLECTED: TODAY
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
              Today
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono">
            ${todayCollected.toFixed(2)}
          </p>
          <span className="text-xs text-emerald-600 font-bold block">
            Settled at Cashier Today
          </span>
        </div>

        {/* CARD 3: OUTSTANDING BALANCES */}
        <div className="p-5 sm:p-6 bg-white border border-slate-100 rounded-3xl shadow-2xs space-y-1.5">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {isStrictCashier ? 'TODAY PENDING' : 'OUTSTANDING BALANCES'}
          </span>
          <p className="text-2xl sm:text-3xl font-black text-rose-600 font-mono">
            ${(isStrictCashier ? todayOutstanding : totalOutstanding).toFixed(2)}
          </p>
          <span className="text-xs text-rose-600 font-bold block">
            {isStrictCashier ? 'Uncollected balance today' : 'Pending Payment'}
          </span>
        </div>

      </div>

      {/* ── Filter & Invoices Data Container (Flat sides, clean modern ledger design) ── */}
      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        
        {/* Search Input & Status Dropdown Filter */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 no-print px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Patient Name, Invoice No (INV-...), or Telephone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>

          {/* Status Dropdown */}
          <div className="w-full sm:w-56">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="">All Invoices</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Unpaid">Unpaid / Pending</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>

          {/* Active Results Badge */}
          <div className="hidden sm:flex items-center px-3.5 py-2 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 font-mono text-xs whitespace-nowrap">
            <span className="font-black text-blue-600 mr-1.5">{filteredInvoices.length}</span> Invoices
          </div>

        </div>

        {/* ── Invoices Content (Desktop & Tablet Table + Mobile Cards) ── */}
        {loading ? (
          <div className="text-center py-16 px-4">
            <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2.5" />
            <p className="text-xs text-slate-400 font-medium">Loading invoices...</p>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="text-center py-16 mx-4 mb-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6">
            <CreditCard className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No invoices found</p>
            <p className="text-xs text-slate-400 mt-0.5">Try searching with a different keyword or filter.</p>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table View — Clean Minimal Reference Design with direct reliable actions */}
            <div className="hidden md:block w-full overflow-x-auto border-t border-slate-200">
              <table className="w-full min-w-[1240px] text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap w-[185px]">
                      <span className="inline-flex items-center gap-1.5">
                        Invoice <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap min-w-[180px]">
                      <span className="inline-flex items-center gap-1.5">
                        Patient / Customer <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap min-w-[160px]">
                      <span className="inline-flex items-center gap-1.5">
                        Doctor <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right w-[115px]">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        Total Amount <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right w-[105px]">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        Discount <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right w-[115px]">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        Paid Amount <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right w-[115px]">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        Due Amount <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center w-[125px]">
                      <span className="inline-flex items-center gap-1.5 justify-center">
                        Status <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right w-[240px]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredInvoices.map((inv) => {
                    const balance = Number(inv.balance || 0);
                    const isFullyPaid = inv.status === 'Paid' || balance <= 0;
                    const discountVal = Number(inv.discount || 0);
                    const totalVal = Number(inv.total_amount || 0);
                    const paidVal = Number(inv.paid_amount || 0);

                    return (
                      <tr
                        key={inv._id}
                        className="hover:bg-slate-50/70 transition-colors duration-100"
                      >
                        {/* Invoice # + Created on date */}
                        <td className="py-3.5 px-5 whitespace-nowrap align-middle">
                          <button
                            type="button"
                            onClick={() => handleOpenInvoiceDetail(inv)}
                            className="font-bold text-slate-900 text-sm hover:text-blue-600 transition-colors cursor-pointer block text-left"
                            title="Click to view & print invoice"
                          >
                            {inv.invoice_number}
                          </button>
                          <span className="text-[11px] text-slate-400 font-normal block mt-0.5">
                            Created on: {new Date(inv.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                          </span>
                        </td>

                        {/* Patient */}
                        <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                          <span className="font-semibold text-slate-900 text-sm block leading-tight">
                            {inv.patient_id?.name || 'Walk-in Patient'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-mono mt-0.5">
                            <UserCircle2 className="w-3 h-3 text-slate-400 shrink-0" />
                            {inv.patient_id?.telephone || inv.patient_id?.patient_number || '—'}
                          </span>
                        </td>

                        {/* Doctor */}
                        <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                          <span className="text-sm text-slate-700 font-medium">
                            {formatDoctorName(inv.doctor_id)}
                          </span>
                        </td>

                        {/* Total Amount */}
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap font-semibold text-slate-900 text-sm">
                          ${totalVal.toFixed(2)}
                        </td>

                        {/* Discount */}
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap text-sm">
                          {discountVal > 0 ? (
                            <span className="font-semibold text-amber-500">-${discountVal.toFixed(2)}</span>
                          ) : (
                            <span className="text-slate-300 font-medium">—</span>
                          )}
                        </td>

                        {/* Paid Amount */}
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap text-sm">
                          {paidVal > 0 ? (
                            <span className="font-semibold text-emerald-600">${paidVal.toFixed(2)}</span>
                          ) : (
                            <span className="text-slate-300 font-medium">—</span>
                          )}
                        </td>

                        {/* Due Amount / Balance */}
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap text-sm">
                          {balance > 0 ? (
                            <span className="font-semibold text-rose-500">${balance.toFixed(2)}</span>
                          ) : (
                            <span className="font-semibold text-emerald-600">$0.00</span>
                          )}
                        </td>

                        {/* Status (Soft Pastel Pill Design) */}
                        <td className="py-3.5 px-5 text-center align-middle whitespace-nowrap">
                          {inv.status === 'Paid' || balance <= 0 ? (
                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              Paid
                            </span>
                          ) : inv.status === 'Partially Paid' ? (
                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-600 border border-orange-200/80">
                              Due
                            </span>
                          ) : inv.status === 'Overdue' ? (
                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200/80">
                              Overdue
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                              {inv.status || 'Due'}
                            </span>
                          )}
                        </td>

                        {/* Actions (Direct Clickable Action Buttons — 100% Responsive & Working) */}
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            
                            {/* View Bill */}
                            <button
                              type="button"
                              onClick={() => handleOpenInvoiceDetail(inv)}
                              title="View & Print Bill"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>View Bill</span>
                            </button>

                            {/* Quick Print Invoice */}
                            <button
                              type="button"
                              onClick={() => handlePrintInvoice(inv)}
                              title="Print Invoice Slip"
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>

                            {/* Collect / Pay */}
                            {!isFullyPaid && isCashier && (
                              <button
                                type="button"
                                onClick={() => handleOpenPayment(inv)}
                                title="Collect Payment"
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-semibold rounded-lg text-xs transition cursor-pointer shadow-xs"
                              >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>Pay</span>
                              </button>
                            )}

                            {/* Edit */}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(inv)}
                                title="Edit Invoice"
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* Token */}
                            <button
                              type="button"
                              onClick={() => handleOpenToken(inv)}
                              title="Print Token"
                              className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition cursor-pointer"
                            >
                              <Ticket className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            {isAdmin && (
                              deleteConfirmId === inv._id ? (
                                <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5">
                                  <span className="text-[10px] font-bold text-rose-700">Delete?</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteInvoice(inv._id)}
                                    className="px-1.5 py-0.5 bg-rose-600 text-white rounded font-bold text-[10px] hover:bg-rose-700 cursor-pointer"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(null)}
                                    className="px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded font-bold text-[10px] hover:bg-slate-300 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(inv._id)}
                                  title="Delete Invoice"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}

                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
                {/* Totals Footer Row */}
                <tfoot className="border-t-2 border-slate-200 bg-slate-50/80">
                  <tr>
                    <td colSpan={3} className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      {filteredInvoices.length} {filteredInvoices.length === 1 ? 'record' : 'records'} total
                    </td>
                    <td className="py-3 px-5 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                      ${filteredInvoices.reduce((acc, i) => acc + (Number(i.total_amount) || 0), 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-5 text-right text-sm font-semibold text-amber-500 whitespace-nowrap">
                      {filteredInvoices.reduce((acc, i) => acc + (Number(i.discount) || 0), 0) > 0
                        ? `-$${filteredInvoices.reduce((acc, i) => acc + (Number(i.discount) || 0), 0).toFixed(2)}`
                        : '—'}
                    </td>
                    <td className="py-3 px-5 text-right text-sm font-semibold text-emerald-600 whitespace-nowrap">
                      ${filteredInvoices.reduce((acc, i) => acc + (Number(i.paid_amount) || 0), 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-5 text-right text-sm font-semibold text-rose-500 whitespace-nowrap">
                      ${filteredInvoices.reduce((acc, i) => acc + (Number(i.balance) || 0), 0).toFixed(2)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Tablet & Mobile Responsive Cards View */}
            <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3 p-4">
              {filteredInvoices.map((inv) => {
                const balance = Number(inv.balance || 0);
                const isFullyPaid = inv.status === 'Paid' || balance <= 0;

                return (
                  <div
                    key={inv._id}
                    className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-2xs space-y-3"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <button
                          onClick={() => handleOpenInvoiceDetail(inv)}
                          className="font-mono font-black text-blue-600 text-xs hover:underline cursor-pointer"
                        >
                          {inv.invoice_number}
                        </button>
                        <h4 className="font-bold text-slate-900 text-sm mt-0.5">{inv.patient_id?.name || 'Walk-in Patient'}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{inv.patient_id?.telephone || inv.patient_id?.patient_number || '—'}</p>
                      </div>
                      <StatusBadge status={inv.status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center font-mono">
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Total</span>
                        <span className="text-xs font-bold text-slate-800">${Number(inv.total_amount || 0).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Paid</span>
                        <span className="text-xs font-bold text-emerald-600">${Number(inv.paid_amount || 0).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Balance</span>
                        <span className="text-xs font-bold text-rose-600">${balance.toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[11px] text-slate-500">
                      <span>Doctor: <strong className="text-slate-800">{formatDoctorName(inv.doctor_id)}</strong></span>
                      <span className="font-mono text-[10px] text-slate-400">{new Date(inv.createdAt).toLocaleDateString()}</span>
                    </div>

                    {/* Card Actions */}
                    <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-100">
                      <div className="flex items-center gap-1">
                        {isAdmin && (
                          <button
                            onClick={() => handleOpenEdit(inv)}
                            title="Edit Invoice"
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePrintInvoice(inv)}
                          title="Print Invoice Slip"
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenToken(inv)}
                          title="Print Token"
                          className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition cursor-pointer"
                        >
                          <Ticket className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => handleDeleteInvoice(inv._id)}
                            title="Delete Invoice"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenInvoiceDetail(inv)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition cursor-pointer"
                        >
                          View Bill
                        </button>

                        {!isFullyPaid && isCashier && (
                          <button
                            onClick={() => handleOpenPayment(inv)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition cursor-pointer shadow-xs"
                          >
                            Pay
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: VIEW & PRINT CONSOLIDATED PATIENT BILL                           */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isInvoiceDetailOpen}
        onClose={() => setIsInvoiceDetailOpen(false)}
        icon={Receipt}
        title={`Invoice: ${selectedInvoice?.invoice_number || ''}`}
        subtitle="Consolidated patient invoice with itemized dental treatments, lab, and pharmacy."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          
          {/* Clinic Print Header */}
          <div className="text-center pb-3 border-b-2 border-blue-600 space-y-1">
            <h2 className="text-lg font-black text-slate-900 uppercase">{clinic.name}</h2>
            <p className="text-[10px] text-amber-600 font-bold uppercase">{clinic.tagline || 'Official Patient Billing Statement'}</p>
            {clinic.contactLine && (
              <p className="text-[10px] text-slate-500 font-mono">{clinic.contactLine}</p>
            )}
          </div>

          {/* Invoice Summary Box */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div>
              <span>Patient: <strong className="text-slate-900">{selectedInvoice?.patient_id?.name}</strong></span>
              <span className="block text-slate-500">Patient No: {selectedInvoice?.patient_id?.patient_number}</span>
              <span className="block text-slate-500">Phone: {selectedInvoice?.patient_id?.telephone}</span>
            </div>
            <div className="text-right">
              <span>Invoice #: <strong className="text-blue-700">{selectedInvoice?.invoice_number}</strong></span>
              <span className="block text-slate-500">Date: {new Date(selectedInvoice?.createdAt).toLocaleDateString()}</span>
              <span className="block text-slate-500">Doctor: {formatDoctorName(selectedInvoice?.doctor_id)}</span>
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-none overflow-hidden bg-white shadow-2xs">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 whitespace-nowrap">Item Description</th>
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Category</th>
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Qty</th>
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Unit Price</th>
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Total ($)</th>
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 text-center whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedInvoice?.items || []).map((it, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                      <td className="py-2.5 px-4 font-bold text-slate-800">{it.description || it.item_type}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          it.item_type === 'Pharmacy'
                            ? 'bg-purple-100 text-purple-800'
                            : it.item_type === 'Treatment'
                            ? 'bg-blue-100 text-blue-800'
                            : it.item_type === 'LabTest'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {it.item_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono">{it.quantity || 1}</td>
                      <td className="py-2.5 px-4 text-right font-mono">${Number(it.unit_price || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">${Number(it.total_price || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          it.paid_status === 'Paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {it.paid_status === 'Paid' ? 'Paid' : 'Billed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals Section */}
          <div className="p-3.5 bg-slate-900 text-white rounded-2xl space-y-1.5 font-mono text-xs text-right">
            <div className="flex justify-between text-slate-300">
              <span>Subtotal:</span>
              <span className="font-bold text-white">${Number(selectedInvoice?.subtotal || selectedInvoice?.total_amount || 0).toFixed(2)}</span>
            </div>
            {Number(selectedInvoice?.discount || 0) > 0 && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>Discount:</span>
                <span>-${Number(selectedInvoice.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-100 font-black border-t border-slate-800 pt-1">
              <span>Total Amount Due:</span>
              <span className="text-emerald-400 text-sm">${Number(selectedInvoice?.total_amount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400 font-bold">
              <span>Amount Paid:</span>
              <span className="text-white">${Number(selectedInvoice?.paid_amount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-rose-400 font-black text-sm border-t border-slate-800 pt-1">
              <span>Remaining Balance:</span>
              <span>${Number(selectedInvoice?.balance || 0).toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsInvoiceDetailOpen(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-xs cursor-pointer"
            >
              Close
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setIsInvoiceDetailOpen(false);
                  handleOpenEdit(selectedInvoice);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Invoice</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handlePrintInvoice(selectedInvoice)}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow flex items-center gap-1.5 cursor-pointer transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Invoice</span>
            </button>
          </div>

        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 2: CASHIER RECORD POS PAYMENT                                       */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        icon={DollarSign}
        title="Record Cashier POS Payment"
        subtitle={`Collecting settlement for Invoice ${selectedInvoice?.invoice_number || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleProcessPayment} className="space-y-4 text-xs">
          
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1 font-mono">
            <div className="flex justify-between text-slate-500">
              <span>Patient:</span>
              <strong className="text-slate-800">{selectedInvoice?.patient_id?.name}</strong>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Total Invoice Amount:</span>
              <span>${Number(selectedInvoice?.total_amount || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-emerald-600 font-bold">
              <span>Previously Paid:</span>
              <span>${previouslyPaid.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-rose-600 font-black border-t border-slate-200 pt-1">
              <span>Outstanding Balance:</span>
              <span>${effectiveOutstanding.toFixed(2)}</span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Paying Now ($) *</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">$</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={maxPaymentAllowed}
                required
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="w-full pl-7 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base font-black text-emerald-700 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:bg-white cursor-pointer"
            >
              <option value="Cash">💵 Cash</option>
              <option value="EVC Plus">📱 EVC Plus</option>
              <option value="eDahab">📱 eDahab</option>
              <option value="Card">💳 Card</option>
              <option value="Bank Transfer">🏦 Bank Transfer</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(false)}
              className="px-4 py-2 bg-slate-100 rounded-xl font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Processing...' : `Confirm Payment ($${payingNow.toFixed(2)})`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Official Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        payment={currentPayment}
      />

      {/* Consultation Token Modal */}
      <ConsultationTokenModal
        isOpen={isTokenModalOpen}
        onClose={() => setIsTokenModalOpen(false)}
        invoice={selectedInvoice}
      />

      {/* ========================================================================= */}
      {/* MODAL 4: EDIT INVOICE & LINE ITEMS (FOR ADMIN)                           */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        icon={Edit3}
        title={`Edit Invoice: ${selectedInvoice?.invoice_number || ''}`}
        subtitle="Modify line items, quantities, unit prices, and approved discounts."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveEditInvoice} className="space-y-4 text-xs">
          {/* Header Summary */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-xs">
            <div>
              <span className="text-slate-400 font-medium block">Patient</span>
              <strong className="text-slate-900 text-sm">{selectedInvoice?.patient_id?.name || 'Walk-in Patient'}</strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400 font-medium block">Invoice Date</span>
              <span className="font-mono text-slate-700">{new Date(selectedInvoice?.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          {/* Line Items Editor */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Invoice Line Items</span>
              <button
                type="button"
                onClick={handleAddEditItem}
                className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
              <div className="bg-slate-50 px-3 py-2 grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <span className="col-span-3">Category</span>
                <span className="col-span-4">Description</span>
                <span className="col-span-2 text-center">Qty</span>
                <span className="col-span-2 text-right">Unit ($)</span>
                <span className="col-span-1 text-center">Del</span>
              </div>

              {editItems.map((item, idx) => (
                <div key={idx} className="p-2.5 grid grid-cols-12 gap-2 items-center bg-white hover:bg-slate-50/50">
                  <div className="col-span-3">
                    <select
                      value={item.item_type || 'Treatment'}
                      onChange={(e) => handleUpdateEditItem(idx, 'item_type', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                    >
                      <option value="Treatment">Treatment</option>
                      <option value="Pharmacy">Pharmacy</option>
                      <option value="LabTest">LabTest</option>
                      <option value="Consultation">Consultation</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="col-span-4">
                    <input
                      type="text"
                      placeholder="Item description..."
                      value={item.description || ''}
                      onChange={(e) => handleUpdateEditItem(idx, 'description', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity || 1}
                      onChange={(e) => handleUpdateEditItem(idx, 'quantity', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unit_price || 0}
                      onChange={(e) => handleUpdateEditItem(idx, 'unit_price', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-right font-mono font-semibold"
                    />
                  </div>
                  <div className="col-span-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveEditItem(idx)}
                      disabled={editItems.length <= 1}
                      className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="Remove Item"
                    >
                      <Trash2 className="w-3.5 h-3.5 mx-auto" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discount Input & Live Calculation */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1 text-[11px] uppercase tracking-wider">
                Approved Discount ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-amber-600"
                />
              </div>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1 font-mono text-xs text-right">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal:</span>
                <span>${editItems.reduce((s, it) => s + (Number(it.total_price) || 0), 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-amber-600">
                <span>Discount:</span>
                <span>-${(Number(editDiscount) || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1 text-sm">
                <span>New Total:</span>
                <span>${Math.max(0, editItems.reduce((s, it) => s + (Number(it.total_price) || 0), 0) - (Number(editDiscount) || 0)).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving Changes...' : 'Save & Recalculate Invoice'}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

export default BillingManager;
