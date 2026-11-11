import React from 'react';
import { Printer, CheckCircle, ArrowLeft, X, TestTube2, User, Stethoscope, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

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

  return {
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
    tests
  } = normalized;

  const origin = window.location.origin;
  const rawLogo = tenant?.logo || '/logo.png';
  const clinicLogo = rawLogo.startsWith('/') ? `${origin}${rawLogo}` : rawLogo;
  const fallbackLogo = `${origin}/logo.png`;

  const clinicName = tenant?.display_name || tenant?.name || 'SNAB DENTAL MS';
  const clinicSubtitle = 'OFFICIAL LABORATORY DIAGNOSTIC REPORT';
  const clinicAddress = tenant?.address
    ? `${tenant.address}${tenant.phone ? ' • Tel: ' + tenant.phone : ''}${tenant.email ? ' • ' + tenant.email : ''}`
    : 'Mogadishu Main Road, Isgoyska howalwadaag • Tel: +252 61 2339093 • info@snabdental.com';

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

  const cardsHtml = tests
    .map((t) => {
      const resLower = (t.result || '').toLowerCase();
      const isPos =
        resLower.includes('positive') ||
        (resLower.includes('reactive') && !resLower.includes('non-reactive'));
      const isNeg = resLower.includes('negative') || resLower.includes('non-reactive');

      const resultColor = isPos ? '#be123c' : isNeg ? '#1d4ed8' : '#1d4ed8';
      const itemDate = new Date(t.result_date || resultDate).toLocaleString();

      return `
        <div class="result-card">
          <div class="result-card-header">
            <span class="test-title">${escapeHtml(t.test_name)}</span>
            <span class="verified-pill">${escapeHtml(t.verification_status || verificationStatus || 'Verified')}</span>
          </div>
          <div class="result-inner-box">
            <div class="result-line">
              <span class="result-label">Test Result:</span>
              <span class="result-val" style="color: ${resultColor};">${escapeHtml(t.result)}</span>
            </div>
            <div class="result-line">
              <span class="result-label">Reference Range:</span>
              <span class="result-ref">${escapeHtml(t.reference_range || 'Negative / Non-Reactive')}</span>
            </div>
            <div class="result-line">
              <span class="result-label">Interpretation:</span>
              <span class="result-interp">${escapeHtml(t.clinical_interpretation || 'Normal')}</span>
            </div>
          </div>
          <div class="result-card-footer">
            <span>Staff: <strong>${escapeHtml(t.performed_by || performedBy)}</strong></span>
            <span>${escapeHtml(itemDate)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const tableRowsHtml = tests
    .map((t, idx) => {
      const resLower = (t.result || '').toLowerCase();
      const isPos =
        resLower.includes('positive') ||
        (resLower.includes('reactive') && !resLower.includes('non-reactive'));
      const isNeg = resLower.includes('negative') || resLower.includes('non-reactive');

      const badgeClass = isPos ? 'badge-pos' : isNeg ? 'badge-neg' : 'badge-info';

      return `
        <tr>
          <td style="font-family: monospace; color: #64748b;">${idx + 1}</td>
          <td style="font-weight: 800; color: #0f172a; font-size: 12.5px;">${escapeHtml(t.test_name)}</td>
          <td><span class="outcome-badge ${badgeClass}">${escapeHtml(t.result)}</span></td>
          <td style="color: #475569;">${escapeHtml(t.reference_range || 'Negative / Non-Reactive')}</td>
          <td style="font-weight: 700; color: #1e293b;">${escapeHtml(t.clinical_interpretation || 'Normal')}</td>
          <td><span class="verified-inline">✓ ${escapeHtml(t.verification_status || 'Verified')}</span></td>
        </tr>
      `;
    })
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
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    @page { size: A4 portrait; margin: 14mm; }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: 'Inter', Arial, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }

    body {
      background: #ffffff;
      color: #0f172a;
      font-size: 12px;
      line-height: 1.5;
      padding: 16px;
      max-width: 740px;
      margin: 0 auto;
    }

    .letter-container {
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 24px 28px;
      background: #ffffff;
    }

    /* Official Header with Dental Logo */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      border-bottom: 2px solid #f1f5f9;
      padding-bottom: 18px;
      margin-bottom: 18px;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .clinic-logo {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      object-fit: cover;
      border: 2.5px solid #f59e0b;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      flex-shrink: 0;
      background: #ffffff;
    }

    .clinic-name {
      font-size: 18px;
      font-weight: 900;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: -0.01em;
    }

    .clinic-subtitle {
      font-size: 11px;
      font-weight: 800;
      color: #d97706;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-top: 2px;
    }

    .clinic-address {
      font-size: 10.5px;
      color: #64748b;
      margin-top: 3px;
    }

    .file-badge {
      background: #eff6ff;
      border: 1px solid #dbeafe;
      border-radius: 14px;
      padding: 10px 14px;
      text-align: right;
      flex-shrink: 0;
    }

    .file-badge-label {
      font-size: 9px;
      font-weight: 800;
      color: #2563eb;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      display: block;
    }

    .file-badge-val {
      font-family: 'Courier New', monospace;
      font-size: 15px;
      font-weight: 900;
      color: #1e3a8a;
      display: block;
      margin-top: 2px;
    }

    .file-badge-sub {
      font-size: 9.5px;
      color: #475569;
      font-family: 'Courier New', monospace;
      display: block;
      margin-top: 2px;
    }

    /* Patient Bio Grid */
    .patient-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 14px 16px;
      margin-bottom: 18px;
    }

    .bio-label {
      font-size: 9.5px;
      font-weight: 700;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      display: block;
    }

    .bio-val {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
      display: block;
    }

    /* Section Heading */
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .section-title {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
    }

    .section-meta {
      font-size: 10.5px;
      font-weight: 600;
      color: #64748b;
    }

    /* Highlighted Lab Result Card (matches UI card style) */
    .cards-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
      margin-bottom: 18px;
    }

    .result-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 16px;
    }

    .result-card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }

    .test-title {
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
    }

    .verified-pill {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      font-size: 10.5px;
      font-weight: 700;
      padding: 3px 12px;
      border-radius: 999px;
    }

    .result-inner-box {
      background: #ffffff;
      border: 1px solid #f1f5f9;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 10px;
    }

    .result-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 0;
      font-size: 12px;
    }

    .result-label {
      color: #64748b;
      font-weight: 500;
    }

    .result-val {
      font-family: 'Courier New', monospace;
      font-weight: 800;
      font-size: 13px;
    }

    .result-ref {
      color: #64748b;
      font-size: 11.5px;
    }

    .result-interp {
      color: #1e293b;
      font-weight: 700;
      font-size: 11.5px;
    }

    .result-card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10.5px;
      color: #94a3b8;
      padding-top: 4px;
    }

    /* Summary Table */
    .results-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
    }

    .results-table th {
      background: #f1f5f9;
      padding: 9px 12px;
      text-align: left;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #475569;
      border-bottom: 1px solid #e2e8f0;
    }

    .results-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 11.5px;
    }

    .outcome-badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 11px;
      font-family: 'Courier New', monospace;
    }

    .badge-pos { background: #ffe4e6; color: #9f1239; border: 1px solid #fecdd3; }
    .badge-neg { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
    .badge-info { background: #f1f5f9; color: #0f172a; border: 1px solid #e2e8f0; }

    .verified-inline {
      color: #059669;
      font-weight: 700;
      font-size: 10.5px;
    }

    .notes-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 10px 14px;
      font-size: 11px;
      color: #92400e;
      margin-bottom: 18px;
    }

    /* Signatures */
    .signatures {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 28px;
      padding-top: 16px;
      border-top: 1px dashed #cbd5e1;
    }

    .sig-block {
      width: 210px;
      text-align: center;
    }

    .sig-line {
      border-bottom: 1px solid #94a3b8;
      height: 28px;
      margin-bottom: 6px;
    }

    .sig-name {
      font-size: 11px;
      font-weight: 800;
      color: #1e293b;
    }

    .sig-role {
      font-size: 9.5px;
      color: #64748b;
    }

    .footer {
      text-align: center;
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #f1f5f9;
      font-size: 9.5px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="letter-container">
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

      <div class="file-badge">
        <span class="file-badge-label">Patient File Number</span>
        <span class="file-badge-val">${escapeHtml(patient.patient_number || 'N/A')}</span>
        <span class="file-badge-sub">Ref: ${escapeHtml(requestNumber)}</span>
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

    <!-- Laboratory Results Archive Card(s) -->
    <div class="section-header">
      <span class="section-title">Laboratory Diagnostic Result</span>
      <span class="section-meta">${escapeHtml(reason)}${visitNumber ? ` • Visit: ${escapeHtml(visitNumber)}` : ''}</span>
    </div>

    <div class="cards-grid">
      ${cardsHtml}
    </div>

    ${tests.length > 1 ? `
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
    ` : ''}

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
  const { tenant } = useAuth();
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

  const clinicName = tenant?.display_name || tenant?.name || 'SNAB DENTAL MS';
  const clinicAddress = tenant?.address
    ? `${tenant.address}${tenant.phone ? ' • Tel: ' + tenant.phone : ''}${tenant.email ? ' • ' + tenant.email : ''}`
    : 'Mogadishu Main Road, Isgoyska howalwadaag • Tel: +252 61 2339093 • info@snabdental.com';
  const clinicLogo = tenant?.logo || '/logo.png';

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
                  e.target.src = '/logo.png';
                }}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-amber-500 shadow-md shrink-0"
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
