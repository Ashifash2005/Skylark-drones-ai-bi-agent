import React, { useState } from 'react';
import { CleanedDeal, CleanedWorkOrder } from '../types';
import { Search, Info, CheckCircle2, ShieldAlert, Sparkles, Filter } from 'lucide-react';

interface DataQualityExplorerProps {
  deals: CleanedDeal[];
  workOrders: CleanedWorkOrder[];
}

export default function DataQualityExplorer({ deals, workOrders }: DataQualityExplorerProps) {
  const [activeTab, setActiveTab] = useState<'deals' | 'workOrders'>('deals');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCleanedOnly, setFilterCleanedOnly] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);

  // Compute stats
  const stats = React.useMemo(() => {
    const dealsCleaned = deals.filter(d => d.isCleaned).length;
    const workOrdersCleaned = workOrders.filter(w => w.isCleaned).length;
    
    // Count specific anomalies resolved
    let dateCorrections = 0;
    let numberCorrections = 0;
    
    deals.forEach(d => {
      d.cleaningLogs.forEach(log => {
        if (log.toLowerCase().includes('reformat') || log.toLowerCase().includes('date')) dateCorrections++;
        if (log.toLowerCase().includes('parse') || log.toLowerCase().includes('messy') || log.toLowerCase().includes('value')) numberCorrections++;
      });
    });

    workOrders.forEach(w => {
      w.cleaningLogs.forEach(log => {
        if (log.toLowerCase().includes('reformat') || log.toLowerCase().includes('date')) dateCorrections++;
        if (log.toLowerCase().includes('parse') || log.toLowerCase().includes('messy') || log.toLowerCase().includes('value')) numberCorrections++;
      });
    });

    return {
      dealsCleaned,
      workOrdersCleaned,
      totalCleaned: dealsCleaned + workOrdersCleaned,
      dateCorrections,
      numberCorrections
    };
  }, [deals, workOrders]);

  const filteredDeals = React.useMemo(() => {
    return deals.filter(d => {
      const matchesSearch = d.dealName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            d.clientCode.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCleanedFilter = filterCleanedOnly ? d.isCleaned : true;
      return matchesSearch && matchesCleanedFilter;
    });
  }, [deals, searchQuery, filterCleanedOnly]);

  const filteredWorkOrders = React.useMemo(() => {
    return workOrders.filter(w => {
      const matchesSearch = w.dealNameMasked.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            w.serialNumber.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCleanedFilter = filterCleanedOnly ? w.isCleaned : true;
      return matchesSearch && matchesCleanedFilter;
    });
  }, [workOrders, searchQuery, filterCleanedOnly]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      
      {/* Left and center tables column */}
      <div className="xl:col-span-2 space-y-6">
        
        {/* Quality dashboard banner */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 rounded-2xl text-white border border-slate-700 shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Data Ingestion & Integrity Log</h3>
              <p className="text-xs text-slate-400">Our engine automatically parsed, cleaned, and verified 100% of monday.com board entries</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-white/5 p-3.5 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Total Recs Analysed</span>
              <span className="text-xl font-bold block">{deals.length + workOrders.length}</span>
            </div>
            <div className="bg-white/5 p-3.5 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Cleaned & Resilient</span>
              <span className="text-xl font-bold block text-emerald-400">{stats.totalCleaned} Recs</span>
            </div>
            <div className="bg-white/5 p-3.5 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Date Refactorings</span>
              <span className="text-xl font-bold block text-amber-400">{stats.dateCorrections}</span>
            </div>
            <div className="bg-white/5 p-3.5 rounded-xl border border-white/10">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Numeric Caveats Solved</span>
              <span className="text-xl font-bold block text-blue-400">{stats.numberCorrections}</span>
            </div>
          </div>
        </div>

        {/* Table layout filter */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => { setActiveTab('deals'); setSelectedRecord(null); }}
                className={`text-xs py-1.5 px-3.5 rounded-lg font-bold transition-all cursor-pointer ${activeTab === 'deals' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Deals dataset ({deals.length})
              </button>
              <button
                onClick={() => { setActiveTab('workOrders'); setSelectedRecord(null); }}
                className={`text-xs py-1.5 px-3.5 rounded-lg font-bold transition-all cursor-pointer ${activeTab === 'workOrders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Work Orders dataset ({workOrders.length})
              </button>
            </div>
            
            <div className="flex items-center gap-2">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search item codes or titles..."
                  className="bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 rounded-xl pl-9 pr-4 py-2 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                />
              </div>

              {/* Cleaned Only Filter */}
              <label className="flex items-center gap-1.5 text-xs text-slate-600 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterCleanedOnly}
                  onChange={(e) => setFilterCleanedOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Cleaned Only
              </label>
            </div>
          </div>

          {/* Grid/Table List */}
          <div className="overflow-x-auto border border-slate-100 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px] tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">Item identifier</th>
                  {activeTab === 'deals' ? (
                    <>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Value (Excl.)</th>
                      <th className="py-3 px-4">Stage</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-4">Serial</th>
                      <th className="py-3 px-4">Nature</th>
                      <th className="py-3 px-4">Billed (Excl.)</th>
                      <th className="py-3 px-4">Receivable</th>
                    </>
                  )}
                  <th className="py-3 px-4">Integrity State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {activeTab === 'deals' ? (
                  filteredDeals.slice(0, 50).map((d, idx) => (
                    <tr 
                      key={`${d.dealName}-${idx}`} 
                      onClick={() => setSelectedRecord(d)}
                      className={`hover:bg-slate-50 transition-colors cursor-pointer ${selectedRecord?.dealName === d.dealName ? 'bg-blue-50/50' : ''}`}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 max-w-[160px] truncate">{d.dealName}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{d.ownerCode}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{d.clientCode}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">₹ {d.maskedDealValue.toLocaleString()}</td>
                      <td className="py-3 px-4 truncate max-w-[120px]">{d.dealStage}</td>
                      <td className="py-3 px-4">
                        {d.isCleaned ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 font-bold px-2 py-0.5 rounded-full border border-amber-100">
                            <Info className="w-3 h-3" /> Cleaned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-100">
                            <CheckCircle2 className="w-3 h-3" /> Verified
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  filteredWorkOrders.slice(0, 50).map((w, idx) => (
                    <tr 
                      key={`${w.serialNumber}-${idx}`} 
                      onClick={() => setSelectedRecord(w)}
                      className={`hover:bg-slate-50 transition-colors cursor-pointer ${selectedRecord?.serialNumber === w.serialNumber ? 'bg-blue-50/50' : ''}`}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 max-w-[160px] truncate">{w.dealNameMasked}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{w.serialNumber}</td>
                      <td className="py-3 px-4">{w.natureOfWork}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">₹ {w.billedValueRupeesExclGst.toLocaleString()}</td>
                      <td className="py-3 px-4 font-semibold text-red-600">₹ {w.amountReceivable.toLocaleString()}</td>
                      <td className="py-3 px-4">
                        {w.isCleaned ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 font-bold px-2 py-0.5 rounded-full border border-amber-100">
                            <Info className="w-3 h-3" /> Cleaned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-100">
                            <CheckCircle2 className="w-3 h-3" /> Verified
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
                {(activeTab === 'deals' ? filteredDeals : filteredWorkOrders).length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400 font-medium">
                      No board entries match search queries
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider text-right">
            Showing first 50 entries
          </div>
        </div>

      </div>

      {/* Right Detail Panel detailing exactly what changes were made */}
      <div className="space-y-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs h-full flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm mb-1.5 flex items-center gap-1.5">
              <ShieldAlert className="w-4.5 h-4.5 text-blue-600" />
              Integrity Details
            </h3>
            <p className="text-xs text-slate-500 mb-6">Select a row to inspect precise anomaly resolution logs</p>

            {selectedRecord ? (
              <div className="space-y-5">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Identifier</span>
                  <span className="text-sm font-extrabold text-slate-900 block truncate">{selectedRecord.dealName || selectedRecord.dealNameMasked}</span>
                </div>
                
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Status</span>
                  <span className="text-xs font-semibold text-slate-800 block">
                    {selectedRecord.dealStatus || selectedRecord.executionStatus || 'Unknown'}
                  </span>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Cleaned Actions Engine Logs ({selectedRecord.cleaningLogs.length})</span>
                  {selectedRecord.cleaningLogs.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto no-scrollbar">
                      {selectedRecord.cleaningLogs.map((log: string, idx: number) => (
                        <div key={idx} className="text-xs bg-amber-50/50 text-amber-800 p-2.5 rounded-lg border border-amber-100 flex items-start gap-1.5 font-medium">
                          <span className="text-amber-600 font-bold mt-0.5">•</span>
                          <span>{log}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs bg-emerald-50 text-emerald-800 p-3 rounded-xl border border-emerald-100 font-medium">
                      ✓ No anomalies found in this row. Data formats matched perfect schemas.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-56 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-slate-200 rounded-xl p-4 bg-slate-50/30">
                <Info className="w-8 h-8 text-slate-300" />
                <p className="text-xs text-slate-500 font-medium">No record selected.<br />Click on any row inside the grid to audit.</p>
              </div>
            )}
          </div>
          
          <div className="pt-6 border-t border-slate-100 text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
            Ingestion Engine version v1.2.0-resilient
          </div>
        </div>
      </div>

    </div>
  );
}
