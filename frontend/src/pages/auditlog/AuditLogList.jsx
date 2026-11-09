import React, { useState, useEffect } from 'react';
import { getAuditLogsApi } from '../../api/endpoints.js';
import { History, Search, User, Clock, Shield, ArrowUpDown } from 'lucide-react';

const AuditLogList = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await getAuditLogsApi({ limit: 150 });
      setLogs(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = logs.filter(l =>
    l.username?.toLowerCase().includes(search.toLowerCase()) ||
    l.action?.toLowerCase().includes(search.toLowerCase()) ||
    l.entity?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">System Audit Trail & Activity Logs</h1>
          <p className="text-xs text-slate-500">Immutable audit record of user logins, medical registrations, billing, and clinical changes</p>
        </div>
      </div>

      {/* Audit Logs Container (Flat sides, clean modern ledger design) */}
      <div className="bg-white border-y sm:border border-slate-200 rounded-none shadow-2xs">
        {/* Search Toolbar */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 no-print px-4 sm:px-5 pt-4 sm:pt-5 pb-4 sm:pb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Username, Action (e.g. RECORD_PAYMENT, LOGIN), or Entity..."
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
            <span className="font-bold text-blue-600 mr-1.5">{filtered.length}</span> Events
          </div>
        </div>

        {/* Table View */}
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 m-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">No audit logs found.</div>
        ) : (
          <div className="w-full overflow-x-auto border-t border-slate-200">
            <table className="w-full min-w-[980px] text-left border-collapse table-auto">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 select-none">
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap w-[170px]">
                    <span className="inline-flex items-center gap-1.5">
                      Timestamp <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      User <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Role <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      Action <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </span>
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    Entity
                  </th>
                  <th className="py-3 px-5 text-xs font-semibold text-slate-500 whitespace-nowrap">
                    Event Details
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l._id} className="border-b border-slate-100 hover:bg-slate-50/75 transition-colors group bg-white">
                    <td className="py-3.5 px-5 text-slate-400 font-mono text-xs whitespace-nowrap">
                      {new Date(l.date_time || l.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 font-bold text-slate-900 text-xs">
                      @{l.username}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {l.role || 'User'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-blue-700 text-xs">
                      {l.action}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 font-medium text-xs">
                      {l.entity}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 font-mono text-xs truncate max-w-sm">
                      {typeof l.details === 'object' ? JSON.stringify(l.details) : String(l.details)}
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

export default AuditLogList;
