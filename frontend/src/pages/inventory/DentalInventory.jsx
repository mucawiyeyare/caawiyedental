import React, { useState, useEffect } from 'react';
import {
  getInventoryApi,
  createInventoryApi,
  updateInventoryApi,
  recordItemUsageApi,
  deleteInventoryApi,
  recordInventoryPaymentApi,
  paySupplierApi,
  deleteInventoryPaymentApi
} from '../../api/endpoints.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Modal from '../../components/ui/Modal.jsx';
import {
  Boxes,
  Plus,
  Search,
  Printer,
  Edit2,
  Trash2,
  AlertCircle,
  MinusCircle,
  X,
  ArrowUpDown,
  Wallet,
  CheckCircle,
  CreditCard
} from 'lucide-react';

const SUPPLIER_PAYMENT_METHODS = ['Cash', 'EVC Plus', 'eDahab', 'Bank Transfer', 'Card', 'Cheque', 'Other'];

const todayStr = () => new Date().toISOString().split('T')[0];

const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;

// Supplier payment summary (falls back to client-side calculation for safety)
const getPaymentSummary = (item) => {
  const total = Number(item?.total_purchase_cost ?? (Number(item?.quantity_purchased) || 0) * (Number(item?.unit_price) || 0)) || 0;
  const paid = item?.amount_paid !== undefined
    ? Number(item.amount_paid) || 0
    : (item?.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const balance = item?.balance_due !== undefined ? Number(item.balance_due) || 0 : Math.max(0, total - paid);
  const status = item?.payment_status || (total <= 0 || paid >= total - 0.001 ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid');
  return { total, paid, balance, status };
};

const createEmptyMaterialRow = () => ({
  _key: `${Date.now()}-${Math.random()}`,
  name: '',
  quantity_purchased: '1',
  unit_price: ''
});

const DentalInventory = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const isDoctor = user?.role === 'Doctor';
  const canManage = isAdmin || isDoctor;

  const [items, setItems] = useState([]);
  const [metrics, setMetrics] = useState({
    totalItems: 0,
    totalValue: 0,
    totalUnitsAvailable: 0,
    inStockCount: 0,
    outOfStockCount: 0,
    totalPaid: 0,
    totalOutstanding: 0,
    unpaidCount: 0
  });

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');

  // Supplier Payment Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedItemForPayment, setSelectedItemForPayment] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_date: todayStr(),
    payment_method: 'Cash',
    reference: '',
    notes: ''
  });
  const [paymentErrorMsg, setPaymentErrorMsg] = useState('');
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState('');

  // Pay Credit Modal (lump-sum payment deducted from total valuation owed)
  const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);
  const [creditForm, setCreditForm] = useState({
    amount: '',
    supplier: '',
    payment_method: 'Cash',
    payment_date: todayStr()
  });
  const [creditErrorMsg, setCreditErrorMsg] = useState('');
  const [creditSuccessMsg, setCreditSuccessMsg] = useState('');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedItemForUsage, setSelectedItemForUsage] = useState(null);

  // Edit Single Material Form State
  const [formData, setFormData] = useState({
    name: '',
    quantity_purchased: '1',
    unit_price: '',
    supplier: '',
    purchase_date: new Date().toISOString().split('T')[0]
  });

  // Add Multiple Materials Form State
  const [batchHeader, setBatchHeader] = useState({
    supplier: '',
    purchase_date: new Date().toISOString().split('T')[0],
    paid_in_full: false,
    payment_method: 'Cash'
  });
  const [materialRows, setMaterialRows] = useState([createEmptyMaterialRow()]);

  // Usage Form State
  const [usageForm, setUsageForm] = useState({
    quantity_used: 1,
    notes: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [usageErrorMsg, setUsageErrorMsg] = useState('');

  useEffect(() => {
    fetchInventory();
  }, [statusFilter]);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;

      const res = await getInventoryApi(params);
      setItems(res.data?.data || []);
      setMetrics(res.data?.metrics || {
        totalItems: 0,
        totalValue: 0,
        totalUnitsAvailable: 0,
        inStockCount: 0,
        outOfStockCount: 0,
        totalPaid: 0,
        totalOutstanding: 0,
        unpaidCount: 0
      });
      return res.data?.data || [];
    } catch (err) {
      console.error('Error fetching inventory:', err);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddModal = (item = null) => {
    setErrorMsg('');
    const today = new Date().toISOString().split('T')[0];

    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name || '',
        quantity_purchased: item.quantity_purchased !== undefined ? String(item.quantity_purchased) : '1',
        unit_price: item.unit_price !== undefined ? String(item.unit_price) : '',
        supplier: item.supplier || '',
        purchase_date: item.purchase_date ? new Date(item.purchase_date).toISOString().split('T')[0] : today
      });
    } else {
      setEditingItem(null);
      setBatchHeader({
        supplier: '',
        purchase_date: today,
        paid_in_full: false,
        payment_method: 'Cash'
      });
      setMaterialRows([createEmptyMaterialRow()]);
    }
    setIsAddModalOpen(true);
  };

  const handleAddMaterialRow = () => {
    setMaterialRows(prev => [...prev, createEmptyMaterialRow()]);
  };

  const handleUpdateMaterialRow = (index, field, value) => {
    setMaterialRows(prev =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveMaterialRow = (index) => {
    setMaterialRows(prev => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleOpenUsageModal = (item) => {
    setSelectedItemForUsage(item);
    setUsageErrorMsg('');
    setUsageForm({
      quantity_used: 1,
      notes: ''
    });
    setIsUsageModalOpen(true);
  };

  const handleSubmitItem = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      if (editingItem) {
        const qty = Number(formData.quantity_purchased);
        const price = formData.unit_price === '' ? 0 : Number(formData.unit_price);
        if (!formData.name.trim()) {
          setErrorMsg('Material name is required.');
          setSubmitting(false);
          return;
        }
        if (Number.isNaN(qty) || qty < 1) {
          setErrorMsg('Quantity purchased must be at least 1.');
          setSubmitting(false);
          return;
        }
        if (Number.isNaN(price) || price < 0) {
          setErrorMsg('Unit price must be a valid non-negative number.');
          setSubmitting(false);
          return;
        }

        await updateInventoryApi(editingItem._id, {
          name: formData.name.trim(),
          quantity_purchased: qty,
          unit_price: price,
          supplier: formData.supplier.trim(),
          purchase_date: formData.purchase_date
        });
      } else {
        if (!batchHeader.supplier.trim()) {
          setErrorMsg('Supplier name is required.');
          setSubmitting(false);
          return;
        }

        const preparedItems = [];
        for (let i = 0; i < materialRows.length; i++) {
          const row = materialRows[i];
          const label = `Material #${i + 1}`;
          if (!row.name.trim()) {
            setErrorMsg(`${label}: Please enter a material name.`);
            setSubmitting(false);
            return;
          }
          const qty = Number(row.quantity_purchased);
          if (Number.isNaN(qty) || qty < 1) {
            setErrorMsg(`${label}: Quantity must be at least 1.`);
            setSubmitting(false);
            return;
          }
          const price = row.unit_price === '' ? 0 : Number(row.unit_price);
          if (Number.isNaN(price) || price < 0) {
            setErrorMsg(`${label}: Unit price must be a valid non-negative number.`);
            setSubmitting(false);
            return;
          }

          preparedItems.push({
            name: row.name.trim(),
            quantity_purchased: qty,
            unit_price: price
          });
        }

        await createInventoryApi({
          supplier: batchHeader.supplier.trim(),
          purchase_date: batchHeader.purchase_date,
          paid_in_full: batchHeader.paid_in_full,
          payment_method: batchHeader.payment_method,
          items: preparedItems
        });
      }

      setIsAddModalOpen(false);
      fetchInventory();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Error saving inventory item');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUsage = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setUsageErrorMsg('');
    try {
      await recordItemUsageApi(selectedItemForUsage._id, {
        quantity_used: Number(usageForm.quantity_used),
        notes: usageForm.notes
      });
      setIsUsageModalOpen(false);
      setUsageForm({ quantity_used: 1, notes: '' });
      fetchInventory();
    } catch (err) {
      console.error('Error recording usage:', err);
      setUsageErrorMsg(err.response?.data?.message || 'Failed to record usage deduction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (id, name) => {
    if (window.confirm(`Are you sure you want to delete "${name}" from inventory?`)) {
      try {
        await deleteInventoryApi(id);
        fetchInventory();
      } catch (err) {
        console.error('Error deleting inventory item:', err);
      }
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // ── Supplier Payments ──
  const handleOpenPaymentModal = (item) => {
    const { balance } = getPaymentSummary(item);
    setSelectedItemForPayment(item);
    setPaymentErrorMsg('');
    setPaymentSuccessMsg('');
    setPaymentForm({
      amount: balance > 0 ? balance.toFixed(2) : '',
      payment_date: todayStr(),
      payment_method: 'Cash',
      reference: '',
      notes: ''
    });
    setIsPaymentModalOpen(true);
  };

  const refreshSelectedPaymentItem = (updatedItem) => {
    if (!updatedItem) return;
    setSelectedItemForPayment(updatedItem);
    setItems(prev => prev.map(i => (i._id === updatedItem._id ? updatedItem : i)));
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!selectedItemForPayment) return;
    const { balance } = getPaymentSummary(selectedItemForPayment);
    const amount = Number(paymentForm.amount);

    setPaymentErrorMsg('');
    setPaymentSuccessMsg('');
    if (Number.isNaN(amount) || amount <= 0) {
      setPaymentErrorMsg('Please enter a payment amount greater than $0.00.');
      return;
    }
    if (amount > balance + 0.001) {
      setPaymentErrorMsg(`Payment cannot exceed the outstanding supplier balance of ${money(balance)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordInventoryPaymentApi(selectedItemForPayment._id, {
        amount,
        payment_date: paymentForm.payment_date,
        payment_method: paymentForm.payment_method,
        reference: paymentForm.reference,
        notes: paymentForm.notes
      });
      const updated = res.data?.data;
      refreshSelectedPaymentItem(updated);
      const newBalance = getPaymentSummary(updated).balance;
      setPaymentSuccessMsg(res.data?.message || 'Supplier payment recorded.');
      setPaymentForm(prev => ({
        ...prev,
        amount: newBalance > 0 ? newBalance.toFixed(2) : '',
        reference: '',
        notes: ''
      }));
      fetchInventory();
    } catch (err) {
      setPaymentErrorMsg(err.response?.data?.message || 'Failed to record supplier payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePayment = async (payment) => {
    if (!selectedItemForPayment) return;
    if (!window.confirm(`Remove this supplier payment of ${money(payment.amount)}? The balance owed will increase.`)) return;
    setPaymentErrorMsg('');
    setPaymentSuccessMsg('');
    try {
      const res = await deleteInventoryPaymentApi(selectedItemForPayment._id, payment._id);
      const updated = res.data?.data;
      refreshSelectedPaymentItem(updated);
      const newBalance = getPaymentSummary(updated).balance;
      setPaymentForm(prev => ({ ...prev, amount: newBalance > 0 ? newBalance.toFixed(2) : '' }));
      setPaymentSuccessMsg(res.data?.message || 'Supplier payment removed.');
      fetchInventory();
    } catch (err) {
      setPaymentErrorMsg(err.response?.data?.message || 'Failed to remove supplier payment');
    }
  };

  // ── Pay Credit (lump sum deducted from total valuation owed, oldest purchases first) ──
  const supplierCredits = Object.values(
    items.reduce((acc, i) => {
      const name = (i.supplier || '').trim();
      if (!name) return acc;
      const key = name.toLowerCase();
      const { balance } = getPaymentSummary(i);
      if (!acc[key]) acc[key] = { name, balance: 0 };
      acc[key].balance += balance;
      return acc;
    }, {})
  ).filter(s => s.balance > 0.001).sort((a, b) => a.name.localeCompare(b.name));

  const totalCreditOwed = items.reduce((s, i) => s + getPaymentSummary(i).balance, 0);

  const getCreditTargetBalance = (supplier) =>
    supplier
      ? (supplierCredits.find(s => s.name.toLowerCase() === supplier.toLowerCase())?.balance || 0)
      : totalCreditOwed;

  const handleOpenCreditModal = () => {
    setCreditErrorMsg('');
    setCreditSuccessMsg('');
    setCreditForm({ amount: '', supplier: '', payment_method: 'Cash', payment_date: todayStr() });
    setIsCreditModalOpen(true);
  };

  const handleSubmitCredit = async (e) => {
    e.preventDefault();
    const amount = Number(creditForm.amount);
    const owed = getCreditTargetBalance(creditForm.supplier);
    setCreditErrorMsg('');
    setCreditSuccessMsg('');

    if (Number.isNaN(amount) || amount <= 0) {
      setCreditErrorMsg('Please enter the cost you are paying (greater than $0.00).');
      return;
    }
    if (owed <= 0) {
      setCreditErrorMsg('There is no outstanding credit to pay.');
      return;
    }
    if (amount > owed + 0.001) {
      setCreditErrorMsg(`You cannot pay more than the outstanding credit of ${money(owed)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await paySupplierApi({
        supplier: creditForm.supplier || undefined,
        amount,
        payment_method: creditForm.payment_method,
        payment_date: creditForm.payment_date
      });
      setCreditSuccessMsg(res.data?.message || 'Credit payment recorded.');
      setCreditForm(prev => ({ ...prev, amount: '' }));
      await fetchInventory();
    } catch (err) {
      setCreditErrorMsg(err.response?.data?.message || 'Failed to record credit payment');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = items.filter(i =>
    (
      i.name?.toLowerCase().includes(search.toLowerCase()) ||
      i.item_code?.toLowerCase().includes(search.toLowerCase()) ||
      i.supplier?.toLowerCase().includes(search.toLowerCase())
    ) &&
    (!paymentFilter || getPaymentSummary(i).status === paymentFilter)
  );

  const getPaymentBadge = (item) => {
    const { status } = getPaymentSummary(item);
    if (status === 'Paid') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          ✓ Paid
        </span>
      );
    }
    if (status === 'Partially Paid') {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
          ◐ Partial
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
        ○ Unpaid
      </span>
    );
  };

  const getStatusBadge = (available) => {
    if ((Number(available) || 0) > 0) {
      return (
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          ● In Stock ({available})
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
        ✕ Out of Stock
      </span>
    );
  };

  const batchTotalQuantity = materialRows.reduce(
    (sum, r) => sum + (Number(r.quantity_purchased) || 0),
    0
  );
  const batchGrandTotal = materialRows.reduce(
    (sum, r) => sum + (Number(r.quantity_purchased) || 0) * (Number(r.unit_price) || 0),
    0
  );

  return (
    <div className="space-y-6">
      
      {/* ── Page Header & Action Controls ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Boxes className="w-6 h-6 text-blue-600" />
            <span>Dental Inventory & Supplies</span>
          </h1>
          <p className="text-xs text-slate-500">
            Track dental materials, clinic supplies, purchases, and clinical usage deductions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {canManage && (
            <button
              onClick={() => handleOpenAddModal()}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Dental Material</span>
            </button>
          )}

          {canManage && (
            <button
              onClick={handleOpenCreditModal}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
              title="Pay outstanding credit — deducted from total valuation"
            >
              <CreditCard className="w-4 h-4" />
              <span>Pay Credit</span>
            </button>
          )}

          <button
            onClick={handlePrint}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
            title="Print Inventory Stock Report"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Total Items</span>
          <p className="text-2xl font-black text-slate-900 font-mono">{metrics.totalItems}</p>
          <span className="text-[10px] text-slate-500 block">Registered materials</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Total Valuation</span>
          <p className="text-2xl font-black text-slate-800 font-mono">
            {money(Math.max(0, (Number(metrics.totalValue) || 0) - (Number(metrics.totalPaid) || 0)))}
          </p>
          {Number(metrics.totalPaid) > 0 ? (
            <span className="text-[10px] text-slate-500 font-bold block">
              <span className="line-through text-slate-400">{money(metrics.totalValue)}</span>
              <span className="text-emerald-600"> − {money(metrics.totalPaid)} credit paid</span>
            </span>
          ) : (
            <span className="text-[10px] text-slate-500 font-bold block">Total purchase value</span>
          )}
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Paid to Suppliers</span>
          <p className="text-2xl font-black text-emerald-600 font-mono">{money(metrics.totalPaid)}</p>
          <span className="text-[10px] text-emerald-600 font-bold block">Money given to suppliers</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Owed to Suppliers</span>
          <p className={`text-2xl font-black font-mono ${Number(metrics.totalOutstanding) > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
            {money(metrics.totalOutstanding)}
          </p>
          <span className="text-[10px] text-amber-600 font-bold block">{metrics.unpaidCount ?? 0} purchases not fully paid</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Available Units</span>
          <p className="text-2xl font-black text-blue-600 font-mono">{metrics.totalUnitsAvailable ?? 0}</p>
          <span className="text-[10px] text-blue-600 font-bold block">{metrics.inStockCount ?? 0} items in stock</span>
        </div>

      </div>

      {/* ── Search & Filter Controls & Table (Flat sides, clean modern ledger design) ── */}
      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 no-print px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search materials by name, item code, supplier..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="In Stock">In Stock</option>
              <option value="Out of Stock">Out of Stock</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white cursor-pointer"
            >
              <option value="">All Payments</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Fully Paid</option>
            </select>

            <div className="hidden sm:flex items-center px-3.5 py-2 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 font-mono text-xs whitespace-nowrap">
              <span className="font-bold text-blue-600 mr-1.5">{filteredItems.length}</span> Items
            </div>
          </div>

        </div>

        {/* ── Table & Cards View ── */}
        {loading ? (
          <div className="text-center py-16">
            <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2.5" />
            <p className="text-xs text-slate-400 font-medium">Loading inventory...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16 m-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6">
            <Boxes className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No inventory materials found</p>
            <p className="text-xs text-slate-400 mt-0.5">Click "Add Dental Material" to register inventory supplies.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden lg:block w-full overflow-x-auto border-t border-slate-200">
              <table className="w-full min-w-[1400px] text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap w-[150px]">
                      <span className="inline-flex items-center gap-1.5">
                        Item Code <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        Material / Device <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        Supplier <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      <span className="inline-flex items-center gap-1.5 justify-center">
                        Purchased <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      <span className="inline-flex items-center gap-1.5 justify-center">
                        Used <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      <span className="inline-flex items-center gap-1.5 justify-center">
                        Available <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        Unit Price <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </span>
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Total Cost
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Paid
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Balance Owed
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      Payment
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      Status
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const pay = getPaymentSummary(item);
                    return (
                    <tr key={item._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                      <td className="py-3.5 px-5 font-mono font-bold text-blue-600 text-xs whitespace-nowrap">
                        {item.item_code || 'INV-MAT'}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="font-bold text-slate-900 block text-xs">{item.name}</span>
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 font-medium text-xs">
                        {item.supplier}
                      </td>
                      <td className="py-3.5 px-5 text-center font-mono font-bold text-slate-700 text-xs">
                        {item.quantity_purchased}
                      </td>
                      <td className="py-3.5 px-5 text-center font-mono font-bold text-rose-600 text-xs">
                        {item.quantity_used || 0}
                      </td>
                      <td className="py-3.5 px-5 text-center font-mono font-bold text-emerald-700 text-xs">
                        {item.quantity_available}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-slate-900 text-xs">
                        ${Number(item.unit_price || 0).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-slate-900 text-xs">
                        {money(pay.total)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-emerald-700 text-xs">
                        {money(pay.paid)}
                      </td>
                      <td className={`py-3.5 px-5 text-right font-mono font-black text-xs ${pay.balance > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                        {money(pay.balance)}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        {getPaymentBadge(item)}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        {getStatusBadge(item.quantity_available)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canManage && (
                            <>
                              <button
                                onClick={() => handleOpenPaymentModal(item)}
                                title={pay.balance > 0 ? 'Pay supplier for this material' : 'View supplier payment history'}
                                className={`px-2.5 py-1 font-bold rounded-lg text-[11px] transition cursor-pointer flex items-center gap-1 ${
                                  pay.balance > 0
                                    ? 'bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                <span>{pay.balance > 0 ? 'Pay' : 'Payments'}</span>
                              </button>

                              <button
                                onClick={() => handleOpenUsageModal(item)}
                                title="Deduct Used Materials in Clinical Procedure"
                                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-700 font-bold rounded-lg text-[11px] transition cursor-pointer flex items-center gap-1"
                              >
                                <MinusCircle className="w-3.5 h-3.5" />
                                <span>Use</span>
                              </button>

                              <button
                                onClick={() => handleOpenAddModal(item)}
                                title="Edit Material"
                                className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {isAdmin && (
                                <button
                                  onClick={() => handleDeleteItem(item._id, item.name)}
                                  title="Delete Item"
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Responsive Cards */}
            <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredItems.map((item) => (
                <div key={item._id} className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-blue-600 text-xs">{item.item_code}</span>
                      <h4 className="font-bold text-slate-900 text-sm">{item.name}</h4>
                    </div>
                    {getStatusBadge(item.quantity_available)}
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-white p-2 rounded-xl border border-slate-100 text-center font-mono">
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Purchased</span>
                      <span className="text-xs font-bold text-slate-800">{item.quantity_purchased}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Used</span>
                      <span className="text-xs font-bold text-rose-600">{item.quantity_used || 0}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Available</span>
                      <span className="text-xs font-black text-emerald-600">{item.quantity_available}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[10px] text-slate-500 pt-2 border-t border-slate-200/60">
                    <span>Supplier: <strong>{item.supplier}</strong></span>
                    <span className="font-mono font-bold text-slate-800">${Number(item.unit_price || 0).toFixed(2)}/unit</span>
                  </div>

                  {(() => {
                    const pay = getPaymentSummary(item);
                    return (
                      <div className="grid grid-cols-3 gap-2 bg-white p-2 rounded-xl border border-slate-100 text-center font-mono">
                        <div>
                          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Total</span>
                          <span className="text-xs font-bold text-slate-800">{money(pay.total)}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Paid</span>
                          <span className="text-xs font-bold text-emerald-700">{money(pay.paid)}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Owed</span>
                          <span className={`text-xs font-black ${pay.balance > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{money(pay.balance)}</span>
                        </div>
                      </div>
                    );
                  })()}

                  {canManage && (
                    <div className="flex justify-end items-center gap-1.5 pt-1">
                      <span className="mr-auto">{getPaymentBadge(item)}</span>
                      <button
                        onClick={() => handleOpenPaymentModal(item)}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg text-xs"
                      >
                        {getPaymentSummary(item).balance > 0 ? 'Pay Supplier' : 'Payments'}
                      </button>
                      <button
                        onClick={() => handleOpenUsageModal(item)}
                        className="px-3 py-1.5 bg-amber-500 text-white font-bold rounded-lg text-xs"
                      >
                        Record Usage
                      </button>
                      <button
                        onClick={() => handleOpenAddModal(item)}
                        className="px-3 py-1.5 bg-slate-200 text-slate-700 font-bold rounded-lg text-xs"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD MULTIPLE / EDIT DENTAL MATERIAL                              */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        icon={Boxes}
        title={editingItem ? 'Edit Dental Material or Device' : 'Add Dental Material or Device'}
        subtitle={
          editingItem
            ? 'Update stock quantity, unit pricing, and supplier information.'
            : 'Add one or multiple dental materials at once with quantities, unit pricing, and supplier details.'
        }
        maxWidth={editingItem ? 'max-w-xl' : 'max-w-2xl'}
      >
        <form onSubmit={handleSubmitItem} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {editingItem ? (
            <>
              {/* Single-Item Edit Mode */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Device / Material Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. 3M Filtek Composite Resin Shade A2, NiTi Archwires"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity Purchased *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.quantity_purchased}
                    onChange={(e) => setFormData({ ...formData, quantity_purchased: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit Price ($) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formData.unit_price}
                    onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                  />
                </div>
              </div>

              <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl flex justify-between items-center text-xs font-bold text-blue-900">
                <span>Total Purchase Cost:</span>
                <span className="text-sm font-mono font-black text-blue-700">
                  ${((Number(formData.quantity_purchased) || 0) * (Number(formData.unit_price) || 0)).toFixed(2)}
                </span>
              </div>

              {getPaymentSummary(editingItem).paid > 0 && (
                <div className="p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-xl flex justify-between items-center text-[11px] font-bold text-emerald-800">
                  <span>Already paid to supplier (cost cannot go below this):</span>
                  <span className="font-mono font-black">{money(getPaymentSummary(editingItem).paid)}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.supplier}
                    onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                    placeholder="e.g. DentalDirect, MedEquip Somalia"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={formData.purchase_date}
                    onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition font-medium cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Multi-Material Add Mode */}
              {/* Shared Supplier & Purchase Date */}
              <div className="p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier Name *</label>
                  <input
                    type="text"
                    required
                    value={batchHeader.supplier}
                    onChange={(e) => setBatchHeader({ ...batchHeader, supplier: e.target.value })}
                    placeholder="e.g. DentalDirect, MedEquip Somalia"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={batchHeader.purchase_date}
                    onChange={(e) => setBatchHeader({ ...batchHeader, purchase_date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition font-medium cursor-pointer"
                  />
                </div>
              </div>

              {/* Section Header */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-slate-700 uppercase tracking-wide">
                  Materials List ({materialRows.length})
                </span>
              </div>

              {/* Dynamic Material Rows */}
              <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
                {materialRows.map((row, idx) => {
                  const rowTotal = (Number(row.quantity_purchased) || 0) * (Number(row.unit_price) || 0);
                  return (
                    <div
                      key={row._key}
                      className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs"
                    >
                      {/* Row Header */}
                      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50 border-b border-slate-200">
                        <span className="text-[11px] font-black text-slate-700">
                          Material #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2.5">
                          <span className="text-[11px] font-mono font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-lg">
                            Subtotal: ${rowTotal.toFixed(2)}
                          </span>
                          {materialRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMaterialRow(idx)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition cursor-pointer"
                              title="Remove material row"
                            >
                              <X className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Row Fields: Material Name + Quantity + Unit Price */}
                      <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Material / Device Name *</label>
                          <input
                            type="text"
                            required
                            value={row.name}
                            onChange={(e) => handleUpdateMaterialRow(idx, 'name', e.target.value)}
                            placeholder="e.g. Suction Tips, Composite Resin, Gloves"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition font-semibold"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity *</label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={row.quantity_purchased}
                            onChange={(e) => handleUpdateMaterialRow(idx, 'quantity_purchased', e.target.value)}
                            placeholder="1"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit Price ($) *</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={row.unit_price}
                            onChange={(e) => handleUpdateMaterialRow(idx, 'unit_price', e.target.value)}
                            placeholder="0.00"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* + Add Another Material Button */}
              <button
                type="button"
                onClick={handleAddMaterialRow}
                className="w-full py-2.5 px-4 border-2 border-dashed border-blue-200 hover:border-blue-400 bg-blue-50/40 hover:bg-blue-50 text-blue-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Material</span>
              </button>

              {/* Grand Total Summary */}
              <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl flex justify-between items-center text-xs font-bold text-blue-900">
                <span>
                  Total Purchase Cost ({materialRows.length} {materialRows.length === 1 ? 'material' : 'materials'} · {batchTotalQuantity} {batchTotalQuantity === 1 ? 'unit' : 'units'}):
                </span>
                <span className="text-sm font-mono font-black text-blue-700">
                  ${batchGrandTotal.toFixed(2)}
                </span>
              </div>

              {/* Supplier Payment at Purchase */}
              <div className={`p-3 rounded-xl border transition ${batchHeader.paid_in_full ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50/80 border-slate-200'}`}>
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={batchHeader.paid_in_full}
                    onChange={(e) => setBatchHeader({ ...batchHeader, paid_in_full: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                  <span className="font-bold text-slate-800">
                    I paid the supplier in full now ({money(batchGrandTotal)})
                  </span>
                </label>
                {batchHeader.paid_in_full ? (
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">Payment Method:</span>
                    <select
                      value={batchHeader.payment_method}
                      onChange={(e) => setBatchHeader({ ...batchHeader, payment_method: e.target.value })}
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      {SUPPLIER_PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-500 mt-1.5 ml-6.5">
                    Leave unchecked if you will pay later. The full amount will be recorded as owed to the supplier, and you can pay it (fully or in parts) using the <strong>Pay</strong> button.
                  </p>
                )}
              </div>
            </>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingItem
                ? 'Save Updates'
                : materialRows.length > 1
                ? `Add ${materialRows.length} Materials to Inventory`
                : 'Add to Inventory'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 2: RECORD USAGE / DISPENSE DENTAL MATERIAL                          */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isUsageModalOpen}
        onClose={() => setIsUsageModalOpen(false)}
        icon={Boxes}
        title={`Record Usage: ${selectedItemForUsage?.name}`}
        subtitle="Deduct materials used in clinical dental procedures."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitUsage} className="space-y-3.5 text-xs">
          {usageErrorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{usageErrorMsg}</span>
            </div>
          )}

          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Currently Available:</span>
              <span className="font-mono font-bold text-blue-700">{selectedItemForUsage?.quantity_available} units</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Previously Used:</span>
              <span className="font-mono font-semibold text-rose-600">{selectedItemForUsage?.quantity_used || 0} units</span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity Used in Clinical Procedures *</label>
            <input
              type="number"
              min="1"
              max={selectedItemForUsage?.quantity_available || 100}
              required
              value={usageForm.quantity_used}
              onChange={(e) => setUsageForm({ ...usageForm, quantity_used: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-rose-300 font-mono font-black text-base text-rose-600 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 bg-rose-50/20 transition"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Usage Notes / Procedure Reference</label>
            <input
              type="text"
              value={usageForm.notes}
              onChange={(e) => setUsageForm({ ...usageForm, notes: e.target.value })}
              placeholder="e.g. Used for root canal restoration cases"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white transition"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsUsageModalOpen(false)}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Recording...' : 'Deduct from Stock'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 3: PAY SUPPLIER FOR PURCHASED MATERIAL                              */}
      {/* ========================================================================= */}
      {(() => {
        const payItem = selectedItemForPayment;
        const pay = getPaymentSummary(payItem);
        const enteredAmount = Number(paymentForm.amount) || 0;
        const exceeds = enteredAmount > pay.balance + 0.001;
        const remainingAfter = Math.max(0, pay.balance - enteredAmount);
        const history = [...(payItem?.payments || [])].sort(
          (a, b) => new Date(b.payment_date) - new Date(a.payment_date)
        );

        return (
          <Modal
            isOpen={isPaymentModalOpen}
            onClose={() => setIsPaymentModalOpen(false)}
            icon={Wallet}
            title={`Pay Supplier: ${payItem?.supplier || ''}`}
            subtitle={`${payItem?.name || ''} · ${payItem?.item_code || ''} · ${payItem?.quantity_purchased || 0} units × ${money(payItem?.unit_price)}`}
            maxWidth="max-w-lg"
          >
            <div className="space-y-4 text-xs">
              {paymentErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{paymentErrorMsg}</span>
                </div>
              )}
              {paymentSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{paymentSuccessMsg}</span>
                </div>
              )}

              {/* Purchase vs Paid Summary */}
              <div className="bg-slate-900 text-white p-4 rounded-2xl grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Purchase Cost</span>
                  <span className="font-mono font-black text-sm">{money(pay.total)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Paid So Far</span>
                  <span className="font-mono font-black text-sm text-emerald-400">{money(pay.paid)}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Balance Owed</span>
                  <span className={`font-mono font-black text-sm ${pay.balance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {money(pay.balance)}
                  </span>
                </div>
              </div>

              {pay.balance > 0 ? (
                <form onSubmit={handleSubmitPayment} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-slate-700">Amount to Pay ($) *</label>
                        <button
                          type="button"
                          onClick={() => setPaymentForm({ ...paymentForm, amount: pay.balance.toFixed(2) })}
                          className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Pay full balance
                        </button>
                      </div>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        max={pay.balance}
                        required
                        value={paymentForm.amount}
                        onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                        placeholder="0.00"
                        className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-black text-base focus:outline-none transition ${
                          exceeds
                            ? 'border-rose-400 bg-rose-50/50 text-rose-700 ring-1 ring-rose-400'
                            : 'border-emerald-300 bg-emerald-50/30 text-emerald-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Date</label>
                      <input
                        type="date"
                        value={paymentForm.payment_date}
                        onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500 bg-white font-medium cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Method</label>
                      <select
                        value={paymentForm.payment_method}
                        onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white cursor-pointer"
                      >
                        {SUPPLIER_PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Reference / Receipt #</label>
                      <input
                        type="text"
                        value={paymentForm.reference}
                        onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                        placeholder="e.g. TXN-12345"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes</label>
                    <input
                      type="text"
                      value={paymentForm.notes}
                      onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                      placeholder="e.g. First installment"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 bg-white"
                    />
                  </div>

                  <div className={`p-2.5 rounded-xl border flex justify-between items-center font-bold ${
                    exceeds ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-blue-50/70 border-blue-100 text-blue-900'
                  }`}>
                    <span>{exceeds ? `Cannot pay more than ${money(pay.balance)}` : 'Balance after this payment:'}</span>
                    {!exceeds && <span className="font-mono font-black text-sm">{money(remainingAfter)}</span>}
                  </div>

                  <div className="flex justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPaymentModalOpen(false)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || exceeds || enteredAmount <= 0}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{submitting ? 'Recording...' : `Pay ${money(enteredAmount)} to Supplier`}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    This purchase is fully paid to the supplier.
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}

              {/* Payment History */}
              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-black text-slate-700 uppercase tracking-wide block mb-2">
                  Payment History ({history.length})
                </span>
                {history.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-3 border border-dashed border-slate-200 rounded-xl">
                    No payments made to the supplier yet.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {history.map((p) => (
                      <div key={p._id} className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <div className="min-w-0">
                          <span className="font-mono font-black text-emerald-700 text-sm">{money(p.amount)}</span>
                          <span className="text-[10px] text-slate-500 block truncate">
                            {new Date(p.payment_date).toLocaleDateString()} · {p.payment_method}
                            {p.reference ? ` · Ref: ${p.reference}` : ''}
                            {p.notes ? ` · ${p.notes}` : ''}
                          </span>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(p)}
                            title="Remove payment"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 4: PAY CREDIT (deducted from total valuation owed)                  */}
      {/* ========================================================================= */}
      {(() => {
        const owed = getCreditTargetBalance(creditForm.supplier);
        const entered = Number(creditForm.amount) || 0;
        const exceeds = entered > owed + 0.001;
        const remainingAfter = Math.max(0, owed - entered);

        return (
          <Modal
            isOpen={isCreditModalOpen}
            onClose={() => setIsCreditModalOpen(false)}
            icon={CreditCard}
            title="Pay Credit"
            subtitle="The amount you pay is deducted from the total valuation (oldest purchases are settled first)."
            maxWidth="max-w-md"
          >
            <form onSubmit={handleSubmitCredit} className="space-y-3.5 text-xs">
              {creditErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{creditErrorMsg}</span>
                </div>
              )}
              {creditSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold text-xs flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{creditSuccessMsg}</span>
                </div>
              )}

              <div className="bg-slate-900 text-white p-4 rounded-2xl flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-slate-400">Outstanding Credit</span>
                <span className={`font-mono font-black text-lg ${owed > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {money(owed)}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Enter cost you are paying ($) *</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  autoFocus
                  value={creditForm.amount}
                  onChange={(e) => setCreditForm({ ...creditForm, amount: e.target.value })}
                  placeholder="0.00"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-black text-base focus:outline-none transition ${
                    exceeds
                      ? 'border-rose-400 bg-rose-50/50 text-rose-700 ring-1 ring-rose-400'
                      : 'border-emerald-300 bg-emerald-50/30 text-emerald-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier</label>
                  <select
                    value={creditForm.supplier}
                    onChange={(e) => setCreditForm({ ...creditForm, supplier: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white cursor-pointer"
                  >
                    <option value="">All suppliers</option>
                    {supplierCredits.map(s => (
                      <option key={s.name} value={s.name}>{s.name} ({money(s.balance)})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={creditForm.payment_method}
                    onChange={(e) => setCreditForm({ ...creditForm, payment_method: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white cursor-pointer"
                  >
                    {SUPPLIER_PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>

              <div className={`p-2.5 rounded-xl border flex justify-between items-center font-bold ${
                exceeds ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-blue-50/70 border-blue-100 text-blue-900'
              }`}>
                <span>{exceeds ? `Cannot pay more than ${money(owed)}` : 'Remaining after payment:'}</span>
                {!exceeds && <span className="font-mono font-black text-sm">{money(remainingAfter)}</span>}
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCreditModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submitting || exceeds || entered <= 0 || owed <= 0}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Paying...' : `Pay ${money(entered)}`}</span>
                </button>
              </div>
            </form>
          </Modal>
        );
      })()}

    </div>
  );
};

export default DentalInventory;
