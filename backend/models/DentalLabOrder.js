import mongoose from 'mongoose';

const dentalLabOrderSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  order_code: {
    type: String,
    unique: true,
    sparse: true
  },
  // Palmer 4-quadrant dental cross (digits like "5432", "345", "1", "45")
  teeth: {
    upper_right: { type: String, trim: true, default: '' },
    upper_left: { type: String, trim: true, default: '' },
    lower_right: { type: String, trim: true, default: '' },
    lower_left: { type: String, trim: true, default: '' }
  },
  case_type: {
    type: String,
    required: [true, 'Case type is required'],
    trim: true
  },
  shade: {
    type: String,
    trim: true,
    default: ''
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1'],
    default: 1
  },
  order_date: {
    type: Date,
    required: true,
    default: Date.now
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    default: null
  },
  patient_name: {
    type: String,
    trim: true,
    default: ''
  },
  case_number: {
    type: String,
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['Pending', 'Sent to Lab', 'In Progress', 'Received', 'Delivered', 'Completed', 'Cancelled'],
    default: 'Sent to Lab'
  },
  unit_price: {
    type: Number,
    required: [true, 'Unit price is required'],
    min: [0, 'Unit price cannot be negative'],
    default: 0
  },
  total_price: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  created_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

dentalLabOrderSchema.index({ tenant_id: 1, order_date: -1 });

dentalLabOrderSchema.pre('save', function () {
  const qty = Number(this.quantity) || 0;
  const price = Number(this.unit_price) || 0;
  this.total_price = Number((qty * price).toFixed(2));
});

export default mongoose.model('DentalLabOrder', dentalLabOrderSchema);
