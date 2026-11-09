import React, { useState, useEffect } from 'react';
import { getFollowupsApi, updateFollowupStatusApi } from '../../api/endpoints.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { Clock, Search, CheckCircle, Calendar, User, Phone, ArrowUpDown } from 'lucide-react';

const FollowupList = () => {
  const [followups, setFollowups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchFollowups();
  }, []);

  const fetchFollowups = async () => {
    setLoading(true);
    try {
      const res = await getFollowupsApi();
      setFollowups(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching followups:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await updateFollowupStatusApi(id, { status });
      fetchFollowups();
    } catch (err) {
      console.error('Error updating followup status:', err);
    }
  };

  const filtered = followups.filter(f =>
    f.patient_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
    f.reason?.toLowerCase().includes(search.toLowerCase()) ||
    f.doctor_id?.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Patient Follow-ups & Post-Treatment Care</h1>
          <p className="text-xs text-slate-500">Track routine post-op check-ups, braces adjustments, and healing observations</p>
        </div>
      </div>

      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        {/* Search Toolbar */}
        <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Patient Name, Reason, or Doctor..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold cursor-pointer">Clear</button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-xs border-t border-slate-200">No follow-ups scheduled.</div>
        ) : (
          <div className="w-full overflow-x-auto border-t border-slate-200">
            <table className="w-full min-w-[800px] text-left border-collapse table-auto text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Due Date <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Patient <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Telephone <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Doctor <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Reason / Instructions <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">Status <ArrowUpDown className="w-3 h-3 text-slate-400" /></span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(f => (
                  <tr key={f._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                    <td className="py-3.5 px-5 font-bold text-slate-900 font-mono">
                      {new Date(f.followup_date).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 block">{f.patient_id?.name}</span>
                      <span className="text-[11px] text-slate-400">{f.patient_id?.patient_number}</span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">
                      {f.patient_id?.telephone}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700">
                      Dr. {f.doctor_id?.full_name || f.doctor_id?.username}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600">
                      <span className="font-semibold block">{f.reason}</span>
                      {f.instructions && <span className="text-[10px] text-slate-400 block">{f.instructions}</span>}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={f.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-1.5 whitespace-nowrap">
                      {f.status === 'Pending' && (
                        <>
                          <button
                            onClick={() => handleStatusChange(f._id, 'Attended')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 font-bold rounded-lg transition text-xs cursor-pointer"
                          >
                            Mark Attended
                          </button>
                          <button
                            onClick={() => handleStatusChange(f._id, 'Missed')}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-bold rounded-lg transition text-xs cursor-pointer"
                          >
                            Missed
                          </button>
                        </>
                      )}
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

export default FollowupList;
