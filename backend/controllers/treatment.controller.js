import Treatment from '../models/Treatment.js';
import Visit from '../models/Visit.js';
import DentalService from '../models/DentalService.js';
import Invoice from '../models/Invoice.js';
import Followup from '../models/Followup.js';
import { generateInvoiceNumber } from '../utils/generateId.js';
import { logAudit } from '../middleware/audit.js';

export const getTreatments = async (req, res, next) => {
  try {
    const { visit_id, patient_id, doctor_id } = req.query;
    let filter = { tenant_id: req.tenantId };

    // Strict Doctor Scoping: Doctors ONLY see their assigned treatments
    if (req.user?.role === 'Doctor') {
      filter.doctor_id = req.user._id;
    } else if (doctor_id) {
      filter.doctor_id = doctor_id;
    }

    if (visit_id) filter.visit_id = visit_id;
    if (patient_id) filter.patient_id = patient_id;

    const treatments = await Treatment.find(filter)
      .populate('patient_id', 'name patient_number telephone')
      .populate('doctor_id', 'full_name username')
      .populate('service_id')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: treatments.length, data: treatments });
  } catch (error) {
    next(error);
  }
};

export const createTreatment = async (req, res, next) => {
  try {
    // ── Support BOTH single-service (legacy) and multi-service (new) payloads ──
    // Multi-service: req.body.services = [{ service_id, service_name, tooth_number, price, discount, treatment_notes }, ...]
    // Single-service: req.body fields directly (backward-compatible)
    const isMultiService = Array.isArray(req.body.services) && req.body.services.length > 0;

    const {
      visit_id,
      patient_id,
      followup_date,
      followup_instructions,
      // legacy single-service fields (still supported)
      service_id,
      service_name,
      tooth_number,
      tooth_numbers,
      diagnosis,
      procedure_details,
      treatment_notes,
      price,
      discount
    } = req.body;

    const visit = visit_id ? await Visit.findOne({ _id: visit_id, tenant_id: req.tenantId }) : null;
    if (visit_id && !visit) {
      return res.status(404).json({ success: false, message: 'Visit not found' });
    }

    // Resolve patient id
    const resolvedPatientId = patient_id || visit?.patient_id;

    // Build the services array — normalize both shapes into one list
    let servicesList = [];
    if (isMultiService) {
      servicesList = req.body.services;
    } else {
      servicesList = [{
        service_id,
        service_name,
        tooth_number,
        tooth_numbers,
        diagnosis,
        procedure_details,
        treatment_notes,
        price,
        discount
      }];
    }

    // Fetch or create the invoice for this visit (one invoice per visit)
    let invoice = visit ? await Invoice.findOne({ visit_id: visit._id, tenant_id: req.tenantId }) : null;
    if (!invoice) {
      const invoice_number = await generateInvoiceNumber(req.tenantId);
      invoice = await Invoice.create({
        tenant_id: req.tenantId,
        invoice_number,
        patient_id: resolvedPatientId,
        doctor_id: visit?.doctor_id || req.user._id,
        visit_id: visit?._id,
        items: [],
        subtotal: 0,
        total_amount: 0,
        paid_amount: 0,
        balance: 0,
        discount: 0,
        status: 'Unpaid'
      });
    }

    const createdTreatments = [];

    // ── Create one Treatment document per service ──
    for (const svc of servicesList) {
      const svcServiceId = svc.service_id;
      const svcServiceName = svc.service_name;
      const svcToothNumber = svc.tooth_number;
      const svcToothNumbers = svc.tooth_numbers;
      const svcDiagnosis = svc.diagnosis;
      const svcProcedureDetails = svc.procedure_details;
      const svcTreatmentNotes = svc.treatment_notes;
      const svcPrice = svc.price;
      const svcDiscount = Number(svc.discount || 0);

      const svcDentalService = svcServiceId
        ? await DentalService.findOne({ _id: svcServiceId, tenant_id: req.tenantId }).catch(() => null)
        : null;

      const resolvedServiceName = (svcServiceName && svcServiceName.trim()) || svcDentalService?.service_name || 'Dental Procedure';
      const servicePrice = svcPrice !== undefined ? Number(svcPrice) : (svcDentalService?.price || 0);

      // Validate discount does not exceed price
      const validatedDiscount = Math.min(svcDiscount, servicePrice);

      const teethTarget = svcToothNumbers && Array.isArray(svcToothNumbers)
        ? svcToothNumbers.join(', ')
        : (svcToothNumber ? svcToothNumber.trim() : '');

      const treatment = await Treatment.create({
        tenant_id: req.tenantId,
        visit_id: visit?._id,
        patient_id: resolvedPatientId,
        doctor_id: req.user._id,
        service_id: svcDentalService?._id || undefined,
        service_name: resolvedServiceName,
        tooth_number: teethTarget,
        diagnosis: svcDiagnosis || '',
        procedure_details: svcProcedureDetails || '',
        treatment_notes: svcTreatmentNotes || '',
        price: servicePrice,
        discount: validatedDiscount,
        payment_status: 'Unpaid',
        followup_date: followup_date ? new Date(followup_date) : undefined
      });

      createdTreatments.push({ treatment, resolvedServiceName, teethTarget, servicePrice, validatedDiscount });

      // Add invoice line item (gross price; doctor discount tracked separately on invoice)
      invoice.items.push({
        item_type: 'Treatment',
        reference_id: treatment._id,
        description: `${resolvedServiceName}${teethTarget ? ` (Tooth: ${teethTarget})` : ''}`,
        quantity: 1,
        unit_price: servicePrice,
        total_price: servicePrice,
        paid_status: 'Unpaid'
      });

      // Accumulate doctor discounts
      if (validatedDiscount > 0) {
        invoice.discount = (invoice.discount || 0) + validatedDiscount;
      }

      await logAudit({
        user: req.user,
        tenant_id: req.tenantId,
        action: 'RECORD_TREATMENT',
        entity: 'Treatment',
        entity_id: treatment._id,
        details: { service_name: resolvedServiceName, tooth: teethTarget, price: servicePrice, discount: validatedDiscount }
      });
    }

    // ── Auto-create a single followup for the visit (if date given) ──
    if (followup_date) {
      const serviceNames = createdTreatments.map(t => t.resolvedServiceName).join(', ');
      await Followup.create({
        tenant_id: req.tenantId,
        patient_id: resolvedPatientId,
        visit_id: visit?._id,
        doctor_id: req.user._id,
        followup_date: new Date(followup_date),
        reason: `Follow-up for: ${serviceNames}`,
        instructions: followup_instructions || 'Check healing and restoration integrity.',
        status: 'Pending'
      });
    }

    // ── Recalculate invoice totals ──
    invoice.subtotal = invoice.items.reduce((acc, item) => acc + item.total_price, 0);
    invoice.total_amount = Math.max(0, invoice.subtotal - (invoice.discount || 0));
    invoice.balance = Math.max(0, invoice.total_amount - (invoice.paid_amount || 0));
    if (invoice.balance > 0 && invoice.paid_amount > 0) {
      invoice.status = 'Partially Paid';
    } else if (invoice.balance > 0) {
      invoice.status = 'Unpaid';
    }
    await invoice.save();

    // ── Advance visit status ──
    if (visit) {
      const servicesSummary = createdTreatments.map(t => t.resolvedServiceName).join(', ');
      visit.status = 'Payment Pending';
      visit.status_history.push({
        status: 'Payment Pending',
        changed_by: req.user._id,
        changed_at: new Date(),
        notes: `${createdTreatments.length} treatment(s) completed: ${servicesSummary}`
      });
      await visit.save();
    }

    // Return all created treatments populated
    const populatedTreatments = await Treatment.find({
      _id: { $in: createdTreatments.map(t => t.treatment._id) },
      tenant_id: req.tenantId
    })
      .populate('patient_id')
      .populate('doctor_id', 'full_name username')
      .populate('service_id');

    res.status(201).json({
      success: true,
      count: populatedTreatments.length,
      data: isMultiService ? populatedTreatments : populatedTreatments[0]
    });
  } catch (error) {
    next(error);
  }
};

export const updateTreatment = async (req, res, next) => {
  try {
    const treatment = await Treatment.findOneAndUpdate(
      { _id: req.params.id, tenant_id: req.tenantId },
      req.body,
      { new: true, runValidators: true }
    ).populate('service_id');

    if (!treatment) {
      return res.status(404).json({ success: false, message: 'Treatment not found' });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_TREATMENT',
      entity: 'Treatment',
      entity_id: treatment._id,
      details: { service_name: treatment.service_name, tooth: treatment.tooth_number }
    });

    res.json({ success: true, data: treatment });
  } catch (error) {
    next(error);
  }
};
