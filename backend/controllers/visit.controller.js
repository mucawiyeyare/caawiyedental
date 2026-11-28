import Visit from '../models/Visit.js';
import Patient from '../models/Patient.js';
import User from '../models/User.js';
import Invoice from '../models/Invoice.js';
import Setting from '../models/Setting.js';
import Consultation from '../models/Consultation.js';
import LabRequest from '../models/LabRequest.js';
import LabResult from '../models/LabResult.js';
import Treatment from '../models/Treatment.js';
import Payment from '../models/Payment.js';
import Followup from '../models/Followup.js';
import Prescription from '../models/Prescription.js';
import Medicine from '../models/Medicine.js';
import { generateVisitNumber, generateInvoiceNumber } from '../utils/generateId.js';
import { logAudit } from '../middleware/audit.js';

export const getVisits = async (req, res, next) => {
  try {
    const { status, doctor_id, patient_id, today, search, exclude_completed } = req.query;
    let filter = { tenant_id: req.tenantId };

    // Strict Doctor Scoping: Doctors ONLY see their assigned visits
    if (req.user?.role === 'Doctor') {
      filter.doctor_id = req.user._id;
    } else if (doctor_id) {
      filter.doctor_id = doctor_id;
    }

    if (patient_id) filter.patient_id = patient_id;
    if (status) filter.status = status;

    // exclude_completed: show only in-progress visits (for prescription patient selector)
    if (exclude_completed === 'true' && !status) {
      filter.status = { $nin: ['Completed', 'Cancelled', 'Paid'] };
    }

    if (today === 'true') {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      filter.visit_date = { $gte: startOfDay, $lte: endOfDay };
    }

    let visits = await Visit.find(filter)
      .populate('patient_id')
      .populate('doctor_id', 'full_name username email')
      .sort({ createdAt: -1 });

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      visits = visits.filter(v => 
        v.visit_number?.toLowerCase().includes(q) ||
        v.patient_id?.name?.toLowerCase().includes(q) ||
        v.patient_id?.telephone?.toLowerCase().includes(q) ||
        v.patient_id?.patient_number?.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, count: visits.length, data: visits });
  } catch (error) {
    next(error);
  }
};

export const getVisitById = async (req, res, next) => {
  try {
    const visit = await Visit.findOne({ _id: req.params.id, tenant_id: req.tenantId })
      .populate('patient_id')
      .populate('doctor_id', 'full_name username email');

    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found' });
    }

    // Strict Doctor Scoping: verify visit belongs to this doctor
    if (req.user?.role === 'Doctor' && visit.doctor_id?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view visits assigned to you.'
      });
    }

    let [consultations, labRequests, labResults, treatments, invoices, payments, followups] = await Promise.all([
      Consultation.find({ visit_id: visit._id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name'),
      LabRequest.find({ visit_id: visit._id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name').populate('tests.test_id').sort({ createdAt: -1 }),
      LabResult.find({ visit_id: visit._id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name').sort({ createdAt: -1 }),
      Treatment.find({ visit_id: visit._id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name').populate('service_id'),
      Invoice.find({ visit_id: visit._id, tenant_id: req.tenantId }),
      Payment.find({ visit_id: visit._id, tenant_id: req.tenantId }).populate('received_by', 'full_name username'),
      Followup.find({ visit_id: visit._id, tenant_id: req.tenantId })
    ]);

    // Fallback: If no lab results/requests found directly under visit_id, check patient_id history
    if (labRequests.length === 0 && visit.patient_id) {
      labRequests = await LabRequest.find({ patient_id: visit.patient_id._id || visit.patient_id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name').populate('tests.test_id').sort({ createdAt: -1 });
    }
    if (labResults.length === 0 && visit.patient_id) {
      labResults = await LabResult.find({ patient_id: visit.patient_id._id || visit.patient_id, tenant_id: req.tenantId }).populate('doctor_id', 'full_name').sort({ createdAt: -1 });
    }

    res.json({
      success: true,
      data: {
        visit,
        consultations,
        labRequests,
        labResults,
        treatments,
        invoices,
        payments,
        followups
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createVisit = async (req, res, next) => {
  try {
    const { patient_id, doctor_id, reason, complaint, visit_type } = req.body;

    const patient = await Patient.findOne({ _id: patient_id, tenant_id: req.tenantId });
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const isFirstVisit = visit_type === 'first';
    const visit_number = await generateVisitNumber(req.tenantId);

    const VISIT_TYPE_LABELS = {
      first: 'First Visit',
      'follow-up': 'Follow-up Visit',
      emergency: 'Emergency Visit',
      review: 'Review Visit'
    };
    const visitTypeLabel = VISIT_TYPE_LABELS[visit_type] || 'Visit';

    // Use provided consultation_fee for ANY visit type, or fall back to clinic setting on first visit
    let consultationFee = 0;
    const hasExplicitFee =
      req.body.consultation_fee !== undefined &&
      req.body.consultation_fee !== null &&
      req.body.consultation_fee !== '';

    if (hasExplicitFee) {
      const parsedFee = Number(req.body.consultation_fee);
      if (Number.isNaN(parsedFee) || parsedFee < 0) {
        return res.status(400).json({
          success: false,
          message: 'Consultation fee must be a valid non-negative number'
        });
      }
      consultationFee = parsedFee;
    } else if (isFirstVisit && req.body.consultation_fee === undefined) {
      const settings = await Setting.findOne({ tenant_id: req.tenantId });
      consultationFee = settings?.consultation_fee !== undefined ? settings.consultation_fee : 3;
    }

    const isFeeRequired = consultationFee > 0;

    // Update patient assigned doctor if not set or provided
    if (doctor_id) {
      const doc = await User.findOne({ _id: doctor_id, tenant_id: req.tenantId });
      patient.assigned_doctor_id = doctor_id;
      patient.assigned_doctor_name = doc?.full_name || doc?.username || '';
      if (!patient.primary_doctor_id) patient.primary_doctor_id = doctor_id;
      await patient.save();
    }

    const visit = await Visit.create({
      tenant_id: req.tenantId,
      visit_number,
      patient_id,
      doctor_id,
      reason: reason || 'General Dental Consultation',
      complaint: complaint || '',
      visit_type: visit_type || 'follow-up',
      consultation_fee: consultationFee,
      consultation_paid: !isFeeRequired,
      status: isFeeRequired ? 'Waiting for Payment' : 'Waiting for Doctor',
      status_history: [{
        status: isFeeRequired ? 'Waiting for Payment' : 'Waiting for Doctor',
        changed_by: req.user._id,
        changed_at: new Date(),
        notes: isFeeRequired
          ? `${visitTypeLabel} - Consultation fee $${consultationFee.toFixed(2)} applied`
          : isFirstVisit
          ? 'First Visit - Free Consultation (No fee) - Queued for Doctor'
          : `${visitTypeLabel} created at Reception - Queued for Doctor`
      }]
    });

    // Create consultation invoice whenever a consultation fee > 0 is applied
    if (isFeeRequired) {
      const invoice_number = await generateInvoiceNumber(req.tenantId);
      await Invoice.create({
        tenant_id: req.tenantId,
        invoice_number,
        visit_id:   visit._id,
        patient_id: patient._id,
        doctor_id:  doctor_id,
        items: [{
          item_type: 'Consultation',
          description: `Consultation Fee – ${visitTypeLabel}`,
          quantity: 1,
          unit_price: consultationFee,
          total_price: consultationFee,
          paid_status: 'Unpaid'
        }],
        subtotal:     consultationFee,
        discount:     0,
        total_amount: consultationFee,
        paid_amount:  0,
        balance:      consultationFee,
        status:       'Unpaid'
      });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'CREATE_VISIT',
      entity: 'Visit',
      entity_id: visit._id,
      details: { visit_number: visit.visit_number, patient_name: patient.name, visit_type, consultationFee }
    });

    const populatedVisit = await Visit.findOne({ _id: visit._id, tenant_id: req.tenantId }).populate('patient_id').populate('doctor_id', 'full_name username');
    res.status(201).json({
      success: true,
      message: isFeeRequired
        ? `${visitTypeLabel} created with $${consultationFee.toFixed(2)} consultation fee`
        : 'Patient visit created and queued for Doctor',
      data: populatedVisit
    });
  } catch (error) {
    next(error);
  }
};

export const updateVisitStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const visit = await Visit.findOne({ _id: req.params.id, tenant_id: req.tenantId });

    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found' });
    }

    visit.status = status;
    visit.status_history.push({
      status,
      changed_by: req.user._id,
      changed_at: new Date(),
      notes: notes || `Status updated to ${status}`
    });

    await visit.save();

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_VISIT_STATUS',
      entity: 'Visit',
      entity_id: visit._id,
      details: { visit_number: visit.visit_number, new_status: status }
    });

    const updated = await Visit.findOne({ _id: visit._id, tenant_id: req.tenantId }).populate('patient_id').populate('doctor_id', 'full_name username');
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteVisit = async (req, res, next) => {
  try {
    const visit = await Visit.findOne({ _id: req.params.id, tenant_id: req.tenantId })
      .populate('patient_id', 'name patient_number')
      .populate('doctor_id', 'full_name username');

    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found' });
    }

    // Strict Doctor Scoping: doctors can only delete visits assigned to them
    const visitDoctorId = (visit.doctor_id?._id || visit.doctor_id)?.toString();
    if (req.user?.role === 'Doctor' && visitDoctorId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete visits assigned to you.'
      });
    }

    const visitId = visit._id;

    // Collect linked invoices, lab requests, and prescriptions before deletion
    const [visitInvoices, visitLabRequests, visitPrescriptions] = await Promise.all([
      Invoice.find({ visit_id: visitId, tenant_id: req.tenantId }).select('_id'),
      LabRequest.find({ visit_id: visitId, tenant_id: req.tenantId }).select('_id'),
      Prescription.find({ visit_id: visitId, tenant_id: req.tenantId })
    ]);

    const invoiceIds = visitInvoices.map(inv => inv._id);
    const labRequestIds = visitLabRequests.map(lr => lr._id);

    // Restore medicine stock for any dispensed items belonging to this visit
    for (const rx of visitPrescriptions) {
      if (rx.status === 'Dispensed' && Array.isArray(rx.items)) {
        for (const item of rx.items) {
          if (item.medicine_id && item.is_purchased && item.status === 'Dispensed' && item.quantity > 0) {
            await Medicine.findOneAndUpdate(
              { _id: item.medicine_id, tenant_id: req.tenantId },
              { $inc: { stock_quantity: item.quantity } }
            );
          }
        }
      }
    }

    const paymentQuery = invoiceIds.length > 0
      ? { tenant_id: req.tenantId, $or: [{ visit_id: visitId }, { invoice_id: { $in: invoiceIds } }] }
      : { tenant_id: req.tenantId, visit_id: visitId };

    const labResultQuery = labRequestIds.length > 0
      ? { tenant_id: req.tenantId, $or: [{ visit_id: visitId }, { request_id: { $in: labRequestIds } }] }
      : { tenant_id: req.tenantId, visit_id: visitId };

    await Promise.all([
      Visit.deleteOne({ _id: visitId, tenant_id: req.tenantId }),
      Consultation.deleteMany({ visit_id: visitId, tenant_id: req.tenantId }),
      Treatment.deleteMany({ visit_id: visitId, tenant_id: req.tenantId }),
      LabRequest.deleteMany({ visit_id: visitId, tenant_id: req.tenantId }),
      LabResult.deleteMany(labResultQuery),
      Prescription.deleteMany({ visit_id: visitId, tenant_id: req.tenantId }),
      Invoice.deleteMany({ visit_id: visitId, tenant_id: req.tenantId }),
      Payment.deleteMany(paymentQuery),
      Followup.deleteMany({ visit_id: visitId, tenant_id: req.tenantId })
    ]);

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'DELETE_VISIT',
      entity: 'Visit',
      entity_id: visitId,
      details: {
        visit_number: visit.visit_number,
        patient_name: visit.patient_id?.name || '',
        patient_number: visit.patient_id?.patient_number || '',
        doctor_name: visit.doctor_id?.full_name || visit.doctor_id?.username || '',
        status: visit.status
      }
    });

    res.json({
      success: true,
      message: `Visit ${visit.visit_number} and associated records deleted successfully.`
    });
  } catch (error) {
    next(error);
  }
};
