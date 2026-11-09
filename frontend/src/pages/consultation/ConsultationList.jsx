import React, { useState, useEffect } from 'react';
import { getConsultationsApi } from '../../api/endpoints.js';
import { Stethoscope, Search, User, Calendar, FileText, Activity, ArrowUpDown } from 'lucide-react';

const ConsultationList = () => {
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchConsultations();
  }, []);

  const fetchConsultations = async () => {
    setLoading(true);
    try {
      const res = await getConsultationsApi();
      setConsultations(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching consultations:', err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = consultations.filter(c => 
    c.patient_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.diagnosis?.primary_diagnosis?.toLowerCase().includes(search.toLowerCase()) ||
    c.doctor_id?.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Doctor Consultations & Clinical Diagnoses</h1>
          <p className="text-xs text-slate-500">History of patient examinations, symptoms, diagnoses, and treatment plans</p>
        </div>
      </div>

      {/* Consultations Container (Flat sides, clean modern ledger design) */}
      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        {/* Search Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 no-print px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Patient Name, Diagnosis, or Doctor..."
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
            <span className="font-bold text-blue-600 mr-1.5">{filtered.length}</span> Consultations
          </div>
        </div>

        {/* Table View */}
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 m-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">
            No consultation records found.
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
                      Consulting Doctor <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Primary Diagnosis <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Decision <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    Clinical Observations
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                    <td className="py-3.5 px-5 text-slate-600 font-mono text-xs whitespace-nowrap">
                      {new Date(c.consultation_date).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 block text-xs">{c.patient_id?.name || 'Patient'}</span>
                      <span className="text-[11px] text-slate-400 font-mono">{c.patient_id?.patient_number}</span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 text-xs font-medium">
                      Dr. {(c.doctor_id?.full_name || c.doctor_id?.username || '').replace(/^Dr\.\s*/i, '')}
                    </td>
                    <td className="py-3.5 px-5 font-bold text-blue-700 text-xs">
                      {c.diagnosis?.primary_diagnosis || '—'}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {c.treatment_decision || 'N/A'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 text-xs truncate max-w-xs">
                      {c.examination?.clinical_observations || c.complaint?.main_complaint || '—'}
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

export default ConsultationList;
