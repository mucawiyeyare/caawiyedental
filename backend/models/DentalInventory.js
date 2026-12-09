import mongoose from 'mongoose';

export const SUPPLIER_PAYMENT_METHODS = ['Cash', 'EVC Plus', 'eDahab', 'Bank Transfer', 'Card', 'Cheque', 'Other'];

// Payment made to the supplier against this material's purchase cost
const supplierPaymentSchema = new mongoose.Schema({
  amount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0.01, 'Payment amount must be greater than 0']
  },
  payment_date: {
    type: Date,
    default: Date.now
  },
  payment_method: {
    type: String,
    enum: SUPPLIER_PAYMENT_METHODS,
    default: 'Cash'
  },
  reference: {
    type: String,
    trim: true,
    default: ''
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  recorded_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;

const dentalInventorySchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  item_code: {
    type: String,
    unique: true,
    sparse: true
  },
  name: {
    type: String,
    required: [true, 'Device/Material name is required'],
    trim: true
  },
  category: {
    type: String,
    trim: true,
    default: ''
  },
  quantity_purchased: {
    type: Number,
    required: [true, 'Quantity purchased is required'],
    min: 0,
    default: 0
  },
  unit_price: {
    type: Number,
    required: [true, 'Unit price is required'],
    min: 0,
    default: 0
  },
  total_purchase_cost: {
    type: Number,
    default: 0
  },
  supplier: {
    type: String,
    required: [true, 'Supplier is required'],
    trim: true
  },
  purchase_date: {
    type: Date,
    default: Date.now
  },
  quantity_used: {
    type: Number,
    default: 0,
    min: 0
  },
  quantity_available: {
    type: Number,
    default: 0,
    min: 0
  },
  expiry_date: {
    type: Date
  },
  batch_lot_number: {
    type: String,
    trim: true
  },
  reorder_level: {
    type: Number,
    default: 5
  },
  status: {
    type: String,
    enum: ['In Stock', 'Low Stock', 'Out of Stock', 'Expired'],
    default: 'In Stock'
  },
  notes: {
    type: String,
    trim: true
  },
  // Supplier payment ledger (money given to the supplier for this purchase)
  payments: {
    type: [supplierPaymentSchema],
    default: []
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ── Supplier payment summary (computed, so legacy items without payments work automatically) ──
dentalInventorySchema.virtual('amount_paid').get(function () {
  return roundMoney((this.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
});

dentalInventorySchema.virtual('balance_due').get(function () {
  const total = roundMoney((this.quantity_purchased || 0) * (this.unit_price || 0));
  return roundMoney(Math.max(0, total - this.amount_paid));
});

dentalInventorySchema.virtual('payment_status').get(function () {
  const total = roundMoney((this.quantity_purchased || 0) * (this.unit_price || 0));
  const paid = this.amount_paid;
  if (total <= 0 || paid >= total - 0.001) return 'Paid';
  if (paid > 0) return 'Partially Paid';
  return 'Unpaid';
});

// Pre-save hook to calculate total cost and available stock & status
dentalInventorySchema.pre('save', function () {
  this.total_purchase_cost = roundMoney((this.quantity_purchased || 0) * (this.unit_price || 0));
  this.quantity_available = Math.max(0, (this.quantity_purchased || 0) - (this.quantity_used || 0));

  // Determine stock status (In Stock vs Out of Stock)
  this.status = this.quantity_available > 0 ? 'In Stock' : 'Out of Stock';
});

export default mongoose.model('DentalInventory', dentalInventorySchema);
