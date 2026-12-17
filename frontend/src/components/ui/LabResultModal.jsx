import React from 'react';
import { Printer, CheckCircle, ArrowLeft, X, TestTube2, User, Stethoscope, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getClinicDetails } from '../../utils/clinicInfo.js';

/**
 * Normalizes a single LabResult, an array of LabResults, or a LabRequest
 * into a unified structure for previewing and printing an official Lab Result Letter.
 */
export const normalizeLabLetterData = (labData, patientProp = null) => {
  if (!labData) return null;

  const isArray = Array.isArray(labData);
  const firstItem = isArray ? labData[0] : labData;
  if (!firstItem) return null;

  const rawPatient =
    (firstItem.patient_id && typeof firstItem.patient_id === 'object' ? firstItem.patient_id : null) ||
    patientProp ||
    {};

  const rawDoctor =
    (firstItem.doctor_id && typeof firstItem.doctor_id === 'object' ? firstItem.doctor_id : null) ||
    (rawPatient.assigned_doctor_id && typeof rawPatient.assigned_doctor_id === 'object'
      ? rawPatient.assigned_doctor_id
      : null);

  const doctorNameRaw =
    rawDoctor?.full_name ||
    rawDoctor?.username ||
    rawPatient?.assigned_doctor_name ||
    (typeof firstItem.doctor_id === 'string' && !/^[0-9a-fA-F]{24}$/.test(firstItem.doctor_id)
      ? firstItem.doctor_id
      : '');

  const formattedDoctor = doctorNameRaw
    ? doctorNameRaw.replace(/^Dr\.?\s*/i, '')
      ? `Dr. ${doctorNameRaw.replace(/^Dr\.?\s*/i, '')}`
      : 'Attending Doctor'
    : 'Attending Doctor';

  const requestNumber =
    firstItem.request_number ||
    firstItem.request_id?.request_number ||
    (firstItem._id ? `LAB-${String(firstItem._id).slice(-6).toUpperCase()}` : 'LAB-REPORT');

  const visitNumber =
    firstItem.visit_id?.visit_number ||
    (typeof firstItem.visit_number === 'string' ? firstItem.visit_number : '');

  const reason =
    firstItem.reason ||
    firstItem.request_id?.reason ||
    'Clinical diagnostic screening';

  const performedBy = firstItem.performed_by || 'Lab Staff';
  const resultDate = firstItem.result_date || firstItem.completed_date || firstItem.updatedAt || firstItem.createdAt || new Date();
  const verificationStatus = firstItem.verification_status || 'Verified';
  const notes = isArray
    ? labData.map(item => item.notes).filter(Boolean).join(' • ')
    : (firstItem.notes || '');

  let tests = [];
  if (isArray) {
    tests = labData.map((r) => ({
      _id: r._id,
      test_name: r.test_name || 'Laboratory Test',
      result: r.result || 'Completed',
      reference_range: r.reference_range || 'Negative / Non-Reactive',
      clinical_interpretation: r.clinical_interpretation || 'Normal',
      verification_status: r.verification_status || 'Verified',
      performed_by: r.performed_by || performedBy,
      result_date: r.result_date || r.createdAt || resultDate
    }));
  } else if (Array.isArray(firstItem.tests) && firstItem.tests.length > 0) {
    tests = firstItem.tests.map((t) => ({
      _id: t._id || t.test_id,
      test_name: t.test_name || 'Laboratory Test',
      result: t.result || 'Completed',
      reference_range: t.reference_range || 'Negative / Non-Reactive',
      clinical_interpretation: t.clinical_interpretation || 'Normal',
      verification_status: firstItem.verification_status || 'Verified',
      performed_by: firstItem.performed_by || performedBy,
      result_date: firstItem.completed_date || firstItem.result_date || resultDate
    }));
  } else {
    tests = [
      {
        _id: firstItem._id,
        test_name: firstItem.test_name || 'Laboratory Test',
        result: firstItem.result || 'Completed',
        reference_range: firstItem.reference_range || 'Negative / Non-Reactive',
        clinical_interpretation: firstItem.clinical_interpretation || 'Normal',
        verification_status: firstItem.verification_status || 'Verified',
        performed_by: firstItem.performed_by || performedBy,
        result_date: firstItem.result_date || firstItem.completed_date || resultDate
      }
    ];
  }

  const feeByRequest = new Map();
  (isArray ? labData : [firstItem]).forEach((item, i) => {
    const request = item.request_id && typeof item.request_id === 'object' ? item.request_id : null;
    const key = String(request?._id || item.request_id || item._id || i);
    feeByRequest.set(key, Number(request?.total_cost ?? item.total_cost ?? item.cost) || 0);
  });
  const labCost = [...feeByRequest.values()].reduce((sum, fee) => sum + fee, 0);

  return {
    labCost,
    patient: rawPatient,
    doctorName: formattedDoctor,
    requestNumber,
    visitNumber,
    reason,
    performedBy,
    resultDate,
    verificationStatus,
    notes,
    tests
  };
};

/**
 * Opens a standalone local print window with the official Dental Clinic Logo
 * and prints ONLY the selected Laboratory Result Letter.
 */
export const printLabResultLetter = (labData, patientProp = null, tenant = null) => {
  const normalized = normalizeLabLetterData(labData, patientProp);
  if (!normalized) return;

  const {
    patient,
    doctorName,
    requestNumber,
    visitNumber,
    reason,
    performedBy,
    resultDate,
    verificationStatus,
    notes,
    tests,
    labCost
  } = normalized;

  const origin = window.location.origin;
  const rawLogo = tenant?.logo || '/logo.svg';
  const clinicLogo = rawLogo.startsWith('/') ? `${origin}${rawLogo}` : rawLogo;
  const fallbackLogo = `${origin}/logo.svg`;

  const clinic = getClinicDetails(tenant);
  const clinicName = clinic.name;
  const clinicSubtitle = 'OFFICIAL LABORATORY DIAGNOSTIC REPORT';
  const clinicAddress = clinic.contactLine ? `${clinic.contactLine}${clinic.webLine ? ' • ' + clinic.webLine : ''}` : clinic.webLine || '';

  const formattedDate = new Date(resultDate).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const tableRowsHtml = tests
    .map(
      (t, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td class="strong">${escapeHtml(t.test_name)}</td>
          <td class="strong">${escapeHtml(t.result)}</td>
          <td>${escapeHtml(t.reference_range || 'Negative / Non-Reactive')}</td>
          <td>${escapeHtml(t.clinical_interpretation || 'Normal')}</td>
          <td>${escapeHtml(t.verification_status || verificationStatus || 'Verified')}</td>
        </tr>
      `
    )
    .join('');

  const printWindow = window.open('', '_blank', 'width=820,height=1050');
  if (!printWindow) {
    alert('Popup blocker prevented the print window from opening. Please allow popups for this site.');
    return;
  }

  printWindow.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Laboratory Result Letter – ${escapeHtml(patient.name || 'Patient')}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; }
    body { background: #fff; font-size: 12px; line-height: 1.4; padding: 12mm; max-width: 210mm; margin: 0 auto; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 12px; }
    .header-left { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .clinic-logo { width: 84px; height: 84px; object-fit: contain; flex-shrink: 0; }
    .clinic-name { font-size: 18px; font-weight: 700; text-transform: uppercase; }
    .clinic-subtitle { font-size: 12px; font-weight: 700; text-transform: uppercase; }
    .clinic-address { font-size: 11px; }
    .file-info { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; }
    .file-info .bio-label, .file-info .bio-val { display: inline; }
    .patient-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 16px; margin-bottom: 14px; }
    .bio-label { display: block; font-size: 10px; text-transform: uppercase; }
    .bio-val { display: block; font-size: 12.5px; font-weight: 700; }
    .section-header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 6px; }
    .section-title { font-size: 14px; font-weight: 700; }
    .results-table { width: 100%; border-collapse: collapse; }
    .results-table th, .results-table td { border: 1px solid #000; padding: 5px 8px; text-align: left; font-size: 12px; }
    .results-table th { font-size: 10.5px; text-transform: uppercase; }
    thead { display: table-header-group; }
    tr, .signatures { break-inside: avoid; page-break-inside: avoid; }
    .strong { font-weight: 700; }
    .notes-box { margin-top: 10px; }
    .cost-box { width: fit-content; margin: 8px 0 0 auto; border: 1px solid #000; padding: 4px 12px; font-size: 12px; font-weight: 700; }
    .signatures { display: flex; justify-content: space-between; margin-top: 30px; }
    .sig-block { width: 230px; text-align: center; }
    .sig-line { border-bottom: 1px solid #000; height: 28px; margin-bottom: 4px; }
    .sig-name { font-weight: 700; }
    .sig-role { font-size: 10px; }
    .footer { text-align: center; margin-top: 16px; font-size: 10px; }
  </style>
</head>
<body>
  <div>
    <!-- Official Clinic Header with Dental Logo -->
    <div class="header">
      <div class="header-left">
        <img
          src="${clinicLogo}"
          alt="${escapeHtml(clinicName)}"
          class="clinic-logo"
          onerror="this.onerror=null;this.src='${fallbackLogo}';"
        />
        <div>
          <div class="clinic-name">${escapeHtml(clinicName)}</div>
          <div class="clinic-subtitle">${escapeHtml(clinicSubtitle)}</div>
          <div class="clinic-address">${escapeHtml(clinicAddress)}</div>
        </div>
      </div>

      <div class="file-info">
        <span><span class="bio-label">Patient File Number: </span>
        <span class="bio-val">${escapeHtml(patient.patient_number || 'N/A')}</span></span>
        <span>Ref: ${escapeHtml(requestNumber)}</span>
      </div>
    </div>

    <!-- Patient Bio Information -->
    <div class="patient-grid">
      <div>
        <span class="bio-label">Patient Full Name</span>
        <span class="bio-val">${escapeHtml(patient.name || 'Patient')}</span>
      </div>
      <div>
        <span class="bio-label">Age / Gender</span>
        <span class="bio-val">${patient.age ? `${escapeHtml(patient.age)} years` : '—'} • ${escapeHtml(patient.gender || '—')}</span>
      </div>
      <div>
        <span class="bio-label">Telephone</span>
        <span class="bio-val">${escapeHtml(patient.telephone || '—')}</span>
      </div>
      <div>
        <span class="bio-label">Requesting Doctor</span>
        <span class="bio-val">${escapeHtml(doctorName)}</span>
      </div>
      <div>
        <span class="bio-label">Laboratory Staff</span>
        <span class="bio-val">${escapeHtml(performedBy)}</span>
      </div>
      <div>
        <span class="bio-label">Report Date &amp; Time</span>
        <span class="bio-val">${escapeHtml(formattedDate)}</span>
      </div>
    </div>

    <!-- Laboratory Results: all tests in one table -->
    <div class="section-header">
      <span class="section-title">Laboratory Diagnostic Result</span>
      <span>${escapeHtml(reason)}${visitNumber ? ` • Visit: ${escapeHtml(visitNumber)}` : ''}</span>
    </div>

    <table class="results-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Test / Investigation</th>
          <th>Test Result</th>
          <th>Reference Range</th>
          <th>Interpretation</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${tableRowsHtml}
      </tbody>
    </table>

    ${labCost > 0 ? `<div class="cost-box">Lab Cost: $${labCost.toFixed(2)}</div>` : ''}

    ${notes ? `
    <div class="notes-box">
      <strong>Laboratory Notes / Remarks:</strong> ${escapeHtml(notes)}
    </div>
    ` : ''}

    <!-- Signatures -->
    <div class="signatures">
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-name">${escapeHtml(performedBy)}</div>
        <div class="sig-role">Laboratory Technician / Staff Signature</div>
      </div>

      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-name">${escapeHtml(doctorName)}</div>
        <div class="sig-role">Attending Dental Surgeon Signature &amp; Stamp</div>
      </div>
    </div>

    <div class="footer">
      Official Laboratory Result Letter issued by ${escapeHtml(clinicName)} • Printed on ${escapeHtml(new Date().toLocaleString())}
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
        window.onafterprint = function() { window.close(); };
      }, 350);
    };
  <\/script>
</body>
</html>`);
  printWindow.document.close();
};

const LabResultModal = ({ isOpen, onClose, labData, patient: patientProp }) => {
  const { tenant, user } = useAuth();
  if (!isOpen || !labData) return null;

  const normalized = normalizeLabLetterData(labData, patientProp);
  if (!normalized) return null;

  const {
    patient,
    doctorName,
    requestNumber,
    visitNumber,
    reason,
    performedBy,
    resultDate,
    verificationStatus,
    notes,
    tests
  } = normalized;

  const clinic = getClinicDetails(tenant, user);
  const clinicName = clinic.name;
  const clinicAddress = clinic.contactLine ? `${clinic.contactLine}${clinic.webLine ? ' • ' + clinic.webLine : ''}` : clinic.webLine || '';
  const clinicLogo = clinic.logo;

  const handlePrint = () => {
    printLabResultLetter(labData, patientProp, tenant);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Top Action Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white/95 backdrop-blur-xs shadow-2xs">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Lab Result Letter</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Letter Preview Body */}
        <div className="p-6 sm:p-8 text-slate-800 bg-white text-xs space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Official Dental Clinic Header with Logo */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 border-b border-slate-200 pb-5 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={clinicLogo}
                alt={clinicName}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = '/logo.svg';
                }}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-md object-contain bg-white border border-slate-200 p-1.5 shadow-2xs shrink-0"
              />
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-tight">
                  {clinicName}
                </h2>
                <p className="text-xs font-bold text-amber-600 uppercase">
                  Official Laboratory Diagnostic Report
                </p>
                <p className="text-[11px] text-slate-500">{clinicAddress}</p>
              </div>
            </div>

            <div className="bg-blue-50/80 p-3 rounded-2xl border border-blue-100 text-center sm:text-right shrink-0">
              <span className="text-[10px] font-bold text-blue-600 uppercase block">Patient File Number</span>
              <span className="font-mono text-base font-black text-blue-900">{patient.patient_number || 'N/A'}</span>
              <span className="font-mono text-[10px] text-slate-500 block">Ref: {requestNumber}</span>
            </div>
          </div>

          {/* Patient Bio Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Patient Full Name</span>
              <span className="font-bold text-slate-900 text-sm">{patient.name || 'Patient'}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Age / Gender</span>
              <span className="font-semibold text-slate-800">
                {patient.age ? `${patient.age} years` : '—'} • {patient.gender || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Telephone</span>
              <span className="font-bold text-slate-800">{patient.telephone || '—'}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Requesting Doctor</span>
              <span className="font-bold text-slate-800">{doctorName}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Laboratory Staff</span>
              <span className="font-semibold text-slate-700">{performedBy}</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] font-bold uppercase block">Report Date</span>
              <span className="font-medium text-slate-700">{new Date(resultDate).toLocaleString()}</span>
            </div>
          </div>

          {/* Lab Result Cards */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <TestTube2 className="w-4 h-4 text-blue-600" />
                <span>Laboratory Diagnostic Result</span>
              </h4>
              <span className="text-[11px] text-slate-500 font-medium">
                {reason}{visitNumber ? ` • Visit ${visitNumber}` : ''}
              </span>
            </div>

            <div className="space-y-3">
              {tests.map((t, idx) => (
                <div key={t._id || idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 text-sm">{t.test_name}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {t.verification_status || verificationStatus || 'Verified'}
                    </span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-100 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Test Result:</span>
                      <span className="font-mono font-bold text-blue-700 text-xs">{t.result}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px] text-slate-500">
                      <span>Reference Range:</span>
                      <span>{t.reference_range || 'Negative / Non-Reactive'}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px] text-slate-500">
                      <span>Interpretation:</span>
                      <span className="font-semibold text-slate-800">{t.clinical_interpretation || 'Normal'}</span>
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 pt-0.5">
                    <span>Staff: {t.performed_by || performedBy}</span>
                    <span>{new Date(t.result_date || resultDate).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {notes && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
              <strong>Laboratory Notes:</strong> {notes}
            </div>
          )}

          {/* Signatures */}
          <div className="flex justify-between items-end pt-6 border-t border-dashed border-slate-200 text-[11px] text-slate-500">
            <div className="text-center w-44">
              <div className="border-b border-slate-300 h-6 mb-1"></div>
              <p className="font-bold text-slate-800">{performedBy}</p>
              <p className="text-[10px] text-slate-400">Laboratory Staff Signature</p>
            </div>
            <div className="text-center w-44">
              <div className="border-b border-slate-300 h-6 mb-1"></div>
              <p className="font-bold text-slate-800">{doctorName}</p>
              <p className="text-[10px] text-slate-400">Attending Doctor Signature</p>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Close</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Lab Result Letter</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LabResultModal;
