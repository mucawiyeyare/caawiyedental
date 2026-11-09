import mongoose from 'mongoose';

const dentalServiceSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  service_code: {
    type: String,
    required: true
  },
  service_name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    enum: ['General Dentistry', 'Orthodontics', 'Endodontics', 'Periodontics', 'Prosthodontics', 'Oral Surgery', 'Cosmetic Dentistry', 'Pediatric Dentistry', 'Diagnostic / X-Ray', 'Other'],
    default: 'General Dentistry'
  },
  description: {
    type: String,
    default: ''
  },
  price: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active'
  }
}, { timestamps: true });

dentalServiceSchema.index({ tenant_id: 1, service_code: 1 }, { unique: true });

export default mongoose.model('DentalService', dentalServiceSchema);
