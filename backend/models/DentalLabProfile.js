import mongoose from 'mongoose';

const dentalLabProfileSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    unique: true
  },
  lab_name: {
    type: String,
    trim: true,
    default: ''
  },
  lab_address: {
    type: String,
    trim: true,
    default: ''
  },
  lab_phone: {
    type: String,
    trim: true,
    default: ''
  },
  client_name: {
    type: String,
    trim: true,
    default: ''
  },
  opening_balance: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

export default mongoose.model('DentalLabProfile', dentalLabProfileSchema);
