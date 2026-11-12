import mongoose from 'mongoose';

const treatmentSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  visit_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Visit',
    required: false
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  service_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DentalService',
    required: false
  },
  service_name: {
    type: String
  },
  tooth_number: {
    type: String, // e.g. '#14', '26', 'Upper Arch', or empty/null
    default: ''
  },
  diagnosis: {
    type: String,
    default: ''
  },
  procedure_details: {
    type: String,
    default: ''
  },
  treatment_notes: {
    type: String,
    default: ''
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  discount: {
    type: Number,
    default: 0,
    min: 0
  },
  payment_status: {
    type: String,
    enum: ['Unpaid', 'Pending', 'Paid', 'Cancelled'],
    default: 'Unpaid'
  },
  followup_date: {
    type: Date
  },
  treatment_date: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

export default mongoose.model('Treatment', treatmentSchema);
