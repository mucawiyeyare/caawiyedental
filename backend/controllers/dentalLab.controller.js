import DentalLabOrder from '../models/DentalLabOrder.js';
import DentalLabPayment from '../models/DentalLabPayment.js';
import DentalLabProfile from '../models/DentalLabProfile.js';
import Patient from '../models/Patient.js';
import Setting from '../models/Setting.js';
import { generateDentalLabOrderCode } from '../utils/generateId.js';
import { logAudit } from '../middleware/audit.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseStartOfDay = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const parseEndOfDay = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T23:59:59.999Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const sanitizeQuadrant = (val) => {
  if (val === undefined || val === null) return '';
  return String(val).replace(/[^0-9A-Za-z,\s-]/g, '').trim().slice(0, 24);
};

const getOrInitProfile = async (tenantId, tenantDoc) => {
  let profile = await DentalLabProfile.findOne({ tenant_id: tenantId });
  if (!profile) {
    const setting = await Setting.findOne({ tenant_id: tenantId }).lean().catch(() => null);
    profile = await DentalLabProfile.create({
      tenant_id: tenantId,
      lab_name: setting?.clinic_name || tenantDoc?.name || 'Dental Lab',
      lab_address: setting?.address || tenantDoc?.address || '',
      lab_phone: setting?.phone || tenantDoc?.phone || '',
      client_name: setting?.clinic_name || tenantDoc?.name || '',
      opening_balance: 0
    });
  }
  return profile;
};

// GET /api/dental-lab
export const getDentalLabData = async (req, res, next) => {
  try {
    const { from, to, search, status, case_type } = req.query;
    const fromDate = parseStartOfDay(from);
    const toDate = parseEndOfDay(to);

    const profile = await getOrInitProfile(req.tenantId, req.tenant);

    // Build order query for current period
    const orderFilter = { tenant_id: req.tenantId };
    if (fromDate || toDate) {
      orderFilter.order_date = {};
      if (fromDate) orderFilter.order_date.$gte = fromDate;
      if (toDate) orderFilter.order_date.$lte = toDate;
    }
    if (status) orderFilter.status = status;
    if (case_type) orderFilter.case_type = case_type;
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      orderFilter.$or = [
        { patient_name: rx },
        { case_number: rx },
        { case_type: rx },
        { order_code: rx },
        { notes: rx }
      ];
    }

    // Build payment query for current period
    const paymentFilter = { tenant_id: req.tenantId };
    if (fromDate || toDate) {
      paymentFilter.payment_date = {};
      if (fromDate) paymentFilter.payment_date.$gte = fromDate;
      if (toDate) paymentFilter.payment_date.$lte = toDate;
    }

    // Previous balance: opening_balance + orders before fromDate - payments before fromDate
    const priorQueries = fromDate
      ? [
          DentalLabOrder.aggregate([
            {
              $match: {
                tenant_id: req.tenantId,
                status: { $ne: 'Cancelled' },
                order_date: { $lt: fromDate }
              }
            },
            { $group: { _id: null, total: { $sum: '$total_price' } } }
          ]),
          DentalLabPayment.aggregate([
            {
              $match: {
                tenant_id: req.tenantId,
                payment_date: { $lt: fromDate }
              }
            },
            { $group: { _id: null, total: { $sum: '$amount' } } }
          ])
        ]
      : [Promise.resolve([]), Promise.resolve([])];

    const [orders, payments, priorOrdersAgg, priorPaymentsAgg] = await Promise.all([
      DentalLabOrder.find(orderFilter)
        .populate('patient_id', 'name patient_number telephone')
        .populate('created_by', 'full_name username')
        .sort({ order_date: 1, createdAt: 1 }),
      DentalLabPayment.find(paymentFilter)
        .populate('recorded_by', 'full_name username')
        .sort({ payment_date: -1, createdAt: -1 }),
      ...priorQueries
    ]);

    const activeOrders = orders.filter(o => o.status !== 'Cancelled');
    const totalUnits = activeOrders.reduce((acc, o) => acc + (Number(o.quantity) || 0), 0);
    const periodTotal = Number(
      activeOrders.reduce((acc, o) => acc + (Number(o.total_price) || 0), 0).toFixed(2)
    );

    const priorOrdersTotal = priorOrdersAgg?.[0]?.total || 0;
    const priorPaymentsTotal = priorPaymentsAgg?.[0]?.total || 0;
    const previousBalance = Number(
      ((Number(profile.opening_balance) || 0) + priorOrdersTotal - priorPaymentsTotal).toFixed(2)
    );

    const paidDuringPeriod = Number(
      payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0).toFixed(2)
    );

    const totalAmountDue = Number(
      (previousBalance + periodTotal - paidDuringPeriod).toFixed(2)
    );

    res.json({
      success: true,
      data: {
        profile,
        orders,
        payments,
        summary: {
          totalUnits,
          periodTotal,
          previousBalance,
          paidDuringPeriod,
          totalAmountDue,
          orderCount: orders.length
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/dental-lab/orders
export const createDentalLabOrder = async (req, res, next) => {
  try {
    // Support BOTH batch multi-case payloads ({ cases: [...] }) and single-case payloads
    const isBatch = Array.isArray(req.body.cases) && req.body.cases.length > 0;
    const rawEntries = isBatch ? req.body.cases : [req.body];

    const validatedEntries = [];
    for (let i = 0; i < rawEntries.length; i++) {
      const entry = rawEntries[i] || {};
      const label = isBatch ? `Case #${i + 1}` : 'Case';

      const {
        teeth = {},
        case_type,
        shade,
        quantity,
        order_date,
        patient_id,
        patient_name,
        case_number,
        status,
        unit_price,
        notes
      } = entry;

      if (!case_type || !String(case_type).trim()) {
        return res.status(400).json({ success: false, message: `${label}: Case type is required.` });
      }

      const parsedQty = Number(quantity);
      if (Number.isNaN(parsedQty) || parsedQty < 1) {
        return res.status(400).json({ success: false, message: `${label}: Quantity must be at least 1.` });
      }

      const parsedUnitPrice = unit_price === '' || unit_price === undefined ? 0 : Number(unit_price);
      if (Number.isNaN(parsedUnitPrice) || parsedUnitPrice < 0) {
        return res.status(400).json({
          success: false,
          message: `${label}: Unit price must be a valid non-negative number.`
        });
      }

      let resolvedPatientName = typeof patient_name === 'string' ? patient_name.trim() : '';
      let resolvedPatientId = null;
      if (patient_id) {
        const patientDoc = await Patient.findOne({ _id: patient_id, tenant_id: req.tenantId }).lean();
        if (patientDoc) {
          resolvedPatientId = patientDoc._id;
          if (!resolvedPatientName) resolvedPatientName = patientDoc.name;
        }
      }

      const parsedDate = order_date
        ? new Date(`${String(order_date).slice(0, 10)}T12:00:00.000Z`)
        : new Date();

      validatedEntries.push({
        teeth: {
          upper_right: sanitizeQuadrant(teeth?.upper_right),
          upper_left: sanitizeQuadrant(teeth?.upper_left),
          lower_right: sanitizeQuadrant(teeth?.lower_right),
          lower_left: sanitizeQuadrant(teeth?.lower_left)
        },
        case_type: String(case_type).trim(),
        shade: typeof shade === 'string' ? shade.trim() : '',
        quantity: parsedQty,
        order_date: Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
        patient_id: resolvedPatientId,
        patient_name: resolvedPatientName,
        case_number: typeof case_number === 'string' ? case_number.trim() : '',
        status: status || 'Sent to Lab',
        unit_price: parsedUnitPrice,
        total_price: Number((parsedQty * parsedUnitPrice).toFixed(2)),
        notes: typeof notes === 'string' ? notes.trim() : ''
      });
    }

    const createdOrders = [];
    for (const item of validatedEntries) {
      const order_code = await generateDentalLabOrderCode(req.tenantId);

      const order = await DentalLabOrder.create({
        tenant_id: req.tenantId,
        order_code,
        ...item,
        created_by: req.user._id
      });

      await logAudit({
        user: req.user,
        tenant_id: req.tenantId,
        action: 'CREATE_DENTAL_LAB_ORDER',
        entity: 'DentalLabOrder',
        entity_id: order._id,
        details: {
          order_code: order.order_code,
          case_type: order.case_type,
          quantity: order.quantity,
          total_price: order.total_price,
          patient_name: order.patient_name
        }
      });

      const populated = await DentalLabOrder.findById(order._id)
        .populate('patient_id', 'name patient_number telephone')
        .populate('created_by', 'full_name username');
      createdOrders.push(populated);
    }

    res.status(201).json({
      success: true,
      count: createdOrders.length,
      message: isBatch
        ? `${createdOrders.length} dental lab case(s) recorded successfully.`
        : 'Dental lab case recorded successfully.',
      data: isBatch ? createdOrders : createdOrders[0]
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/dental-lab/orders/:id
export const updateDentalLabOrder = async (req, res, next) => {
  try {
    const order = await DentalLabOrder.findOne({ _id: req.params.id, tenant_id: req.tenantId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Dental lab order not found.' });
    }

    const {
      teeth,
      case_type,
      shade,
      quantity,
      order_date,
      patient_id,
      patient_name,
      case_number,
      status,
      unit_price,
      notes
    } = req.body;

    if (teeth !== undefined) {
      order.teeth = {
        upper_right: sanitizeQuadrant(teeth?.upper_right),
        upper_left: sanitizeQuadrant(teeth?.upper_left),
        lower_right: sanitizeQuadrant(teeth?.lower_right),
        lower_left: sanitizeQuadrant(teeth?.lower_left)
      };
    }

    if (case_type !== undefined) {
      if (!String(case_type).trim()) {
        return res.status(400).json({ success: false, message: 'Case type cannot be empty.' });
      }
      order.case_type = String(case_type).trim();
    }

    if (shade !== undefined) order.shade = String(shade).trim();

    if (quantity !== undefined) {
      const parsedQty = Number(quantity);
      if (Number.isNaN(parsedQty) || parsedQty < 1) {
        return res.status(400).json({ success: false, message: 'Quantity must be at least 1.' });
      }
      order.quantity = parsedQty;
    }

    if (unit_price !== undefined) {
      const parsedPrice = unit_price === '' ? 0 : Number(unit_price);
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ success: false, message: 'Unit price must be a valid non-negative number.' });
      }
      order.unit_price = parsedPrice;
    }

    if (order_date) {
      const parsedDate = new Date(`${String(order_date).slice(0, 10)}T12:00:00.000Z`);
      if (!Number.isNaN(parsedDate.getTime())) {
        order.order_date = parsedDate;
      }
    }

    if (patient_id !== undefined) {
      if (patient_id) {
        const patientDoc = await Patient.findOne({ _id: patient_id, tenant_id: req.tenantId }).lean();
        order.patient_id = patientDoc ? patientDoc._id : null;
      } else {
        order.patient_id = null;
      }
    }

    if (patient_name !== undefined) order.patient_name = String(patient_name).trim();
    if (case_number !== undefined) order.case_number = String(case_number).trim();
    if (status !== undefined) order.status = status;
    if (notes !== undefined) order.notes = String(notes).trim();

    await order.save();

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_DENTAL_LAB_ORDER',
      entity: 'DentalLabOrder',
      entity_id: order._id,
      details: { order_code: order.order_code, case_type: order.case_type, status: order.status, total_price: order.total_price }
    });

    const populated = await DentalLabOrder.findById(order._id)
      .populate('patient_id', 'name patient_number telephone')
      .populate('created_by', 'full_name username');

    res.json({
      success: true,
      message: 'Dental lab case updated successfully.',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/dental-lab/orders/:id
export const deleteDentalLabOrder = async (req, res, next) => {
  try {
    const order = await DentalLabOrder.findOneAndDelete({ _id: req.params.id, tenant_id: req.tenantId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Dental lab order not found.' });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'DELETE_DENTAL_LAB_ORDER',
      entity: 'DentalLabOrder',
      entity_id: order._id,
      details: { order_code: order.order_code, case_type: order.case_type }
    });

    res.json({ success: true, message: 'Dental lab case deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// POST /api/dental-lab/payments
export const createDentalLabPayment = async (req, res, next) => {
  try {
    const { payment_date, amount, payment_method, reference, notes } = req.body;
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than 0.' });
    }

    const parsedDate = payment_date ? new Date(`${String(payment_date).slice(0, 10)}T12:00:00.000Z`) : new Date();

    const payment = await DentalLabPayment.create({
      tenant_id: req.tenantId,
      payment_date: Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate,
      amount: Number(parsedAmount.toFixed(2)),
      payment_method: payment_method || 'Cash',
      reference: typeof reference === 'string' ? reference.trim() : '',
      notes: typeof notes === 'string' ? notes.trim() : '',
      recorded_by: req.user._id
    });

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'CREATE_DENTAL_LAB_PAYMENT',
      entity: 'DentalLabPayment',
      entity_id: payment._id,
      details: { amount: payment.amount, payment_method: payment.payment_method }
    });

    res.status(201).json({
      success: true,
      message: 'Dental lab payment recorded successfully.',
      data: payment
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/dental-lab/payments/:id
export const deleteDentalLabPayment = async (req, res, next) => {
  try {
    const payment = await DentalLabPayment.findOneAndDelete({ _id: req.params.id, tenant_id: req.tenantId });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'DELETE_DENTAL_LAB_PAYMENT',
      entity: 'DentalLabPayment',
      entity_id: payment._id,
      details: { amount: payment.amount }
    });

    res.json({ success: true, message: 'Dental lab payment deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// PUT /api/dental-lab/profile
export const updateDentalLabProfile = async (req, res, next) => {
  try {
    const { lab_name, lab_address, lab_phone, client_name, opening_balance } = req.body;

    const parsedOpening = opening_balance === '' || opening_balance === undefined ? 0 : Number(opening_balance);
    if (Number.isNaN(parsedOpening)) {
      return res.status(400).json({ success: false, message: 'Opening / previous balance must be a valid number.' });
    }

    const profile = await DentalLabProfile.findOneAndUpdate(
      { tenant_id: req.tenantId },
      {
        tenant_id: req.tenantId,
        lab_name: typeof lab_name === 'string' ? lab_name.trim() : '',
        lab_address: typeof lab_address === 'string' ? lab_address.trim() : '',
        lab_phone: typeof lab_phone === 'string' ? lab_phone.trim() : '',
        client_name: typeof client_name === 'string' ? client_name.trim() : '',
        opening_balance: Number(parsedOpening.toFixed(2))
      },
      { upsert: true, new: true, runValidators: true }
    );

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_DENTAL_LAB_PROFILE',
      entity: 'DentalLabProfile',
      entity_id: profile._id,
      details: { lab_name: profile.lab_name, client_name: profile.client_name, opening_balance: profile.opening_balance }
    });

    res.json({
      success: true,
      message: 'Dental lab letterhead settings updated.',
      data: profile
    });
  } catch (error) {
    next(error);
  }
};
