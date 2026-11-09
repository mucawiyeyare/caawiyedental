import React from 'react';

const statusConfig = {
  // Positive / Active / Paid / Progress (Soft Green)
  'Paid': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Completed': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Consultation Paid': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Laboratory Paid': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Treatment Completed': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'In Stock': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Dispensed': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Active': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Verified': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Confirmed': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },
  'Progress': { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80', text: '' },

  // Pending / Open / Partially Paid / Low Stock (Soft Amber / Orange)
  'Pending': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Open': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Partially Paid': { bg: 'bg-orange-50 text-orange-600 border border-orange-200/80', text: '' },
  'Due': { bg: 'bg-orange-50 text-orange-600 border border-orange-200/80', text: '' },
  'Waiting for Payment': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Payment Pending': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Laboratory Payment Required': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Low Stock': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },
  'Expiring Soon': { bg: 'bg-amber-50 text-amber-700 border border-amber-200/80', text: '' },

  // Attention / Unpaid / On Hold / Expired / Cancelled (Soft Red / Rose)
  'Unpaid': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'On hold': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'On Hold': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'Cancelled': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'Out of Stock': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'Expired': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },
  'Overdue': { bg: 'bg-rose-50 text-rose-700 border border-rose-200/80', text: '' },

  // In-Clinic Flow (Soft Blue / Sky / Indigo)
  'Waiting for Doctor': { bg: 'bg-blue-50 text-blue-700 border border-blue-200/80', text: '' },
  'With Doctor': { bg: 'bg-indigo-50 text-indigo-700 border border-indigo-200/80', text: '' },
  'Treatment in Progress': { bg: 'bg-blue-50 text-blue-700 border border-blue-200/80', text: '' },
  'Waiting for Laboratory': { bg: 'bg-sky-50 text-sky-700 border border-sky-200/80', text: '' },
  'Laboratory Testing': { bg: 'bg-purple-50 text-purple-700 border border-purple-200/80', text: '' },
  'Laboratory Result Ready': { bg: 'bg-teal-50 text-teal-700 border border-teal-200/80', text: '' },
  'Returning to Doctor': { bg: 'bg-indigo-50 text-indigo-700 border border-indigo-200/80', text: '' },
  'Scheduled': { bg: 'bg-blue-50 text-blue-700 border border-blue-200/80', text: '' },
  'Follow-up Required': { bg: 'bg-blue-50 text-blue-700 border border-blue-200/80', text: '' },

  // Neutral / Record Only (Soft Slate)
  'Registered': { bg: 'bg-slate-100 text-slate-700 border border-slate-200/80', text: '' },
  'Record_Only': { bg: 'bg-slate-100 text-slate-700 border border-slate-200/80', text: '' },
  'External': { bg: 'bg-slate-100 text-slate-700 border border-slate-200/80', text: '' },
  'Inactive': { bg: 'bg-slate-100 text-slate-500 border border-slate-200/80', text: '' }
};

const StatusBadge = ({ status, className = '' }) => {
  const config = statusConfig[status] || { bg: 'bg-slate-100 text-slate-700 border border-slate-200/80', text: '' };

  return (
    <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${config.bg} ${config.text} ${className}`}>
      {status || 'Unknown'}
    </span>
  );
};

export default StatusBadge;
