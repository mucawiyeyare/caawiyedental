import React, { useState, useEffect } from 'react';
import {
  getInventoryApi,
  createInventoryApi,
  updateInventoryApi,
  recordItemUsageApi,
  deleteInventoryApi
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
  ArrowUpDown
} from 'lucide-react';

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
    outOfStockCount: 0
  });

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
    purchase_date: new Date().toISOString().split('T')[0]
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
        outOfStockCount: 0
      });
    } catch (err) {
      console.error('Error fetching inventory:', err);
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
        purchase_date: today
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

  const filteredItems = items.filter(i =>
    i.name?.toLowerCase().includes(search.toLowerCase()) ||
    i.item_code?.toLowerCase().includes(search.toLowerCase()) ||
    i.supplier?.toLowerCase().includes(search.toLowerCase())
  );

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Total Items</span>
          <p className="text-2xl font-black text-slate-900 font-mono">{metrics.totalItems}</p>
          <span className="text-[10px] text-slate-500 block">Registered materials</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Total Valuation</span>
          <p className="text-2xl font-black text-emerald-600 font-mono">${Number(metrics.totalValue || 0).toFixed(2)}</p>
          <span className="text-[10px] text-emerald-600 font-bold block">Total purchase value</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Available Units</span>
          <p className="text-2xl font-black text-blue-600 font-mono">{metrics.totalUnitsAvailable ?? 0}</p>
          <span className="text-[10px] text-blue-600 font-bold block">{metrics.inStockCount ?? 0} items in stock</span>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-100 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Out of Stock</span>
          <p className="text-2xl font-black text-rose-600 font-mono">{metrics.outOfStockCount ?? 0}</p>
          <span className="text-[10px] text-rose-600 font-bold block">Zero units remaining</span>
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
              <table className="w-full min-w-[1100px] text-left border-collapse table-auto">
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
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-center">
                      Status
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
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
                      <td className="py-3.5 px-5 text-center">
                        {getStatusBadge(item.quantity_available)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canManage && (
                            <>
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
                  ))}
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

                  {canManage && (
                    <div className="flex justify-end gap-1.5 pt-1">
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

    </div>
  );
};

export default DentalInventory;
