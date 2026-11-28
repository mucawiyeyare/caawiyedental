import mongoose from 'mongoose';

const dentalLabPaymentSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  payment_date: {
    type: Date,
    required: true,
    default: Date.now
  },
  amount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0.01, 'Payment amount must be greater than 0']
  },
  payment_method: {
    type: String,
    enum: ['Cash', 'EVC Plus', 'eDahab', 'Bank Transfer', 'Card', 'Other'],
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

dentalLabPaymentSchema.index({ tenant_id: 1, payment_date: -1 });

export default mongoose.model('DentalLabPayment', dentalLabPaymentSchema);
