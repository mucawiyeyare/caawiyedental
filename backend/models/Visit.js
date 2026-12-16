import mongoose from 'mongoose';

export const VISIT_STATUSES = [
  'Registered',
  'Waiting for Payment',
  'Consultation Paid',
  'Waiting for Doctor',
  'With Doctor',
  'Laboratory Payment Required',
  'Laboratory Paid',
  'Waiting for Laboratory',
  'Laboratory Testing',
  'Laboratory Result Ready',
  'Returning to Doctor',
  'Treatment in Progress',
  'Treatment Completed',
  'Payment Pending',
  'Paid',
  'Completed',
  'Follow-up Required',
  'Cancelled'
];

const visitSchema = new mongoose.Schema({
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },
  visit_number: {
    type: String,
    required: true,
    unique: true
  },
  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Doctor's consultation (queue) number: 1, 2, 3 ... per doctor, restarting each day
  doctor_queue_number: {
    type: Number
  },
  visit_date: {
    type: Date,
    default: Date.now
  },
  reason: {
    type: String,
    default: 'General Consultation'
  },
  complaint: {
    type: String,
    default: ''
  },
  visit_type: {
    type: String,
    enum: ['first', 'follow-up', 'emergency', 'review'],
    default: 'follow-up'
  },
  consultation_fee: {
    type: Number,
    required: true,
    default: 3
  },
  consultation_paid: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: VISIT_STATUSES,
    default: 'Registered'
  },
  status_history: [{
    status: { type: String, required: true },
    changed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changed_at: { type: Date, default: Date.now },
    notes: { type: String }
  }],
  notes: {
    type: String,
    default: ''
  }
}, { timestamps: true });

visitSchema.index({ tenant_id: 1, visit_date: -1 });

visitSchema.pre('save', async function () {
  if (!this.isNew && !this.isModified('doctor_id')) return;

  const dayStart = new Date(this.visit_date || Date.now());
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const last = await this.constructor
    .findOne({
      _id: { $ne: this._id },
      tenant_id: this.tenant_id,
      doctor_id: this.doctor_id?._id || this.doctor_id,
      visit_date: { $gte: dayStart, $lt: dayEnd }
    })
    .sort({ doctor_queue_number: -1 })
    .select('doctor_queue_number')
    .lean();

  this.doctor_queue_number = (last?.doctor_queue_number || 0) + 1;
});

export default mongoose.model('Visit', visitSchema);
