import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getTreatmentsApi } from '../../api/endpoints.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { HeartPulse, Search, Calendar, User, DollarSign, ArrowUpDown } from 'lucide-react';

const TreatmentList = () => {
  const { tenant } = useAuth();
  const toothStandardLabel = tenant?.tooth_numbering_system?.toLowerCase().includes('universal')
    ? 'Universal'
    : tenant?.tooth_numbering_system?.toLowerCase().includes('palmer')
    ? 'Palmer'
    : 'FDI';

  const [treatments, setTreatments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchTreatments();
  }, []);

  const fetchTreatments = async () => {
    setLoading(true);
    try {
      const res = await getTreatmentsApi();
      setTreatments(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching treatments:', err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = treatments.filter(t =>
    t.patient_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.service_name?.toLowerCase().includes(search.toLowerCase()) ||
    t.tooth_number?.toLowerCase().includes(search.toLowerCase()) ||
    t.doctor_id?.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Dental Treatments & Procedures</h1>
          <p className="text-xs text-slate-500">Record of dental restorations, extractions, RCT, orthodontics, and implants</p>
        </div>
      </div>

      {/* Treatments Container (Flat sides, clean modern ledger design) */}
      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        {/* Search Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 no-print px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Patient Name, Service, Tooth Number (e.g. 24), or Doctor..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="hidden sm:flex items-center px-3.5 py-2 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 font-mono text-xs whitespace-nowrap">
            <span className="font-bold text-blue-600 mr-1.5">{filtered.length}</span> Procedures
          </div>
        </div>

        {/* Table View */}
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 m-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">
            No dental treatments found.
          </div>
        ) : (
          <div className="w-full overflow-x-auto border-t border-slate-200">
            <table className="w-full min-w-[980px] text-left border-collapse table-auto">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Date <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Patient / Customer <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Dental Procedure <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Tooth # ({toothStandardLabel}) <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Doctor <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                    <span className="inline-flex items-center gap-1.5 justify-end">
                      Price ($) <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap text-right">
                    Payment Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => (
                  <tr key={t._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                    <td className="py-3.5 px-5 text-slate-600 font-mono text-xs whitespace-nowrap">
                      {new Date(t.treatment_date).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 block text-xs">{t.patient_id?.name || 'Patient'}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{t.patient_id?.patient_number}</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-semibold text-slate-800 block text-xs">{t.service_name}</span>
                      {t.treatment_notes && (
                        <span className="text-[11px] text-slate-400 block truncate max-w-xs">{t.treatment_notes}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-blue-600 text-xs">
                      {t.tooth_number || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 text-xs font-medium">
                      Dr. {(t.doctor_id?.full_name || t.doctor_id?.username || '').replace(/^Dr\.\s*/i, '')}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-slate-900 text-xs">
                      ${t.price.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <StatusBadge status={t.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TreatmentList;
