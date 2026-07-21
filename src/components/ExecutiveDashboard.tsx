import React, { useMemo } from 'react';
import { CleanedDeal, CleanedWorkOrder } from '../types';
import { 
  DollarSign, TrendingUp, Briefcase, AlertTriangle, CheckCircle, 
  Layers, Wallet, BarChart2 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, LineChart, Line 
} from 'recharts';

interface ExecutiveDashboardProps {
  deals: CleanedDeal[];
  workOrders: CleanedWorkOrder[];
  dataSource?: 'monday_api' | 'demo_csv' | null;
  lastIngestionTime?: string | null;
  dealsCount?: number;
  workOrdersCount?: number;
}

const COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'];

export default function ExecutiveDashboard({ 
  deals, 
  workOrders, 
  dataSource = 'demo_csv', 
  lastIngestionTime,
  dealsCount = 0,
  workOrdersCount = 0
}: ExecutiveDashboardProps) {
  
  // Calculate high-level BI metrics safely and elegantly
  const metrics = useMemo(() => {
    // 1. Total Deals Value (Won vs Open vs Pipeline)
    let totalPipeline = 0;
    let totalWonDealsValue = 0;
    let wonCount = 0;
    let deadCount = 0;

    deals.forEach(d => {
      const val = d.maskedDealValue;
      if (d.dealStatus === 'Open') {
        totalPipeline += val;
      } else if (d.dealStatus === 'Won') {
        totalWonDealsValue += val;
        wonCount++;
      } else if (d.dealStatus === 'Dead') {
        deadCount++;
      }
    });

    const winRate = (wonCount + deadCount) > 0 
      ? Math.round((wonCount / (wonCount + deadCount)) * 100) 
      : 0;

    // 2. Work Orders calculations
    let totalWOBudget = 0;
    let totalBilled = 0;
    let totalCollected = 0;
    let totalToBill = 0;
    let totalReceivable = 0;
    let stuckCount = 0;

    workOrders.forEach(w => {
      totalWOBudget += w.amountRupeesExclGst;
      totalBilled += w.billedValueRupeesExclGst;
      totalCollected += w.collectedAmountRupeesInclGst; // Let's use Incl GST for total collection
      totalToBill += w.amountToBeBilledExclGst;
      totalReceivable += w.amountReceivable;
      
      const status = (w.executionStatus || '').toLowerCase();
      if (status.includes('struck') || status.includes('pause') || status.includes('hold')) {
        stuckCount++;
      }
    });

    const collectionRate = totalBilled > 0 
      ? Math.round((totalCollected / (totalBilled * 1.18)) * 100) // approx incl. GST conversion for billed vs collected
      : 0;

    return {
      totalPipeline,
      totalWonDealsValue,
      winRate,
      totalWOBudget,
      totalBilled,
      totalCollected,
      totalToBill,
      totalReceivable,
      stuckCount,
      dealsCount: deals.length,
      workOrdersCount: workOrders.length
    };
  }, [deals, workOrders]);

  // Aggregate Sector metrics (revenue & pipe)
  const sectorData = useMemo(() => {
    const map: Record<string, { sector: string; pipeline: number; revenue: number }> = {};

    deals.forEach(d => {
      const sec = d.sectorService || 'Others';
      if (!map[sec]) {
        map[sec] = { sector: sec, pipeline: 0, revenue: 0 };
      }
      if (d.dealStatus === 'Open') {
        map[sec].pipeline += d.maskedDealValue;
      }
    });

    workOrders.forEach(w => {
      const sec = w.sector || 'Others';
      if (!map[sec]) {
        map[sec] = { sector: sec, pipeline: 0, revenue: 0 };
      }
      map[sec].revenue += w.billedValueRupeesExclGst;
    });

    return Object.values(map).filter(item => item.pipeline > 0 || item.revenue > 0);
  }, [deals, workOrders]);

  // Stage breakdown
  const stageData = useMemo(() => {
    const map: Record<string, number> = {};
    deals.forEach(d => {
      if (d.dealStatus === 'Open') {
        map[d.dealStage] = (map[d.dealStage] || 0) + d.maskedDealValue;
      }
    });
    return Object.entries(map).map(([stage, value]) => ({ stage, value }));
  }, [deals]);

  // Status distribution for Work Orders
  const woStatusData = useMemo(() => {
    const map: Record<string, number> = {};
    workOrders.forEach(w => {
      const status = w.executionStatus || 'Unknown';
      map[status] = (map[status] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [workOrders]);

  const formatCurrency = (val: number) => {
    if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
    if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
    return `₹ ${val.toLocaleString()}`;
  };

  return (
    <div className="space-y-6">
      
      {/* Dynamic Data Ingestion Status Banner */}
      <div id="data-ingestion-status-banner" className="bg-white px-6 py-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${dataSource === 'monday_api' ? 'bg-blue-600 animate-pulse' : 'bg-emerald-500'}`} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold tracking-wider uppercase text-slate-800">
                Data Source: {dataSource === 'monday_api' ? 'LIVE MONDAY API' : 'DEMO SNAPSHOT'}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.25 rounded-md ${dataSource === 'monday_api' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'}`}>
                {dataSource === 'monday_api' ? 'Live Ingestion Synchronized' : 'Offline Mode'}
              </span>
            </div>
            {lastIngestionTime && (
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Last Ingestion Timestamp: <strong className="font-semibold text-slate-700">{lastIngestionTime}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-slate-600 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-50">
          <div className="bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            <span>Deals: <strong className="font-extrabold text-slate-800">{dealsCount}</strong></span>
          </div>
          <div className="bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>Work Orders: <strong className="font-extrabold text-slate-800">{workOrdersCount}</strong></span>
          </div>
        </div>
      </div>

      {/* Top row metric cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Metric 1: Pipeline */}
        <div id="metric-pipeline" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Active Pipeline</span>
            <span className="text-2xl font-extrabold text-slate-900 block">{formatCurrency(metrics.totalPipeline)}</span>
            <span className="text-xs text-blue-600 font-medium bg-blue-50 py-0.5 px-2 rounded-full inline-block">
              {metrics.dealsCount} deals registered
            </span>
          </div>
          <div className="p-3.5 bg-blue-50 text-blue-600 rounded-2xl">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 2: Revenue Billed */}
        <div id="metric-billed" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Total Billed Excl. GST</span>
            <span className="text-2xl font-extrabold text-slate-900 block">{formatCurrency(metrics.totalBilled)}</span>
            <span className="text-xs text-emerald-600 font-medium bg-emerald-50 py-0.5 px-2 rounded-full inline-block">
              Budget: {formatCurrency(metrics.totalWOBudget)}
            </span>
          </div>
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 3: AR & Receivables */}
        <div id="metric-outstanding" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Outstanding Receivable</span>
            <span className="text-2xl font-extrabold text-slate-900 block">{formatCurrency(metrics.totalReceivable)}</span>
            <span className="text-xs text-amber-600 font-medium bg-amber-50 py-0.5 px-2 rounded-full inline-block">
              To be billed: {formatCurrency(metrics.totalToBill)}
            </span>
          </div>
          <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Metric 4: Operational Risks */}
        <div id="metric-risks" className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Execution Risks</span>
            <span className="text-2xl font-extrabold text-red-600 block">{metrics.stuckCount} Stuck / Paused</span>
            <span className="text-xs text-red-600 font-medium bg-red-50 py-0.5 px-2 rounded-full inline-block">
              Win Rate: {metrics.winRate}%
            </span>
          </div>
          <div className="p-3.5 bg-red-50 text-red-50 rounded-2xl">
            <AlertTriangle className="w-6 h-6 text-red-600" />
          </div>
        </div>

      </div>

      {/* Main visual layouts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sector Analytics Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Sector Performance Summary</h3>
              <p className="text-xs text-slate-500">Cross-comparing Revenue Billed vs Active open pipeline across Skylark key sectors</p>
            </div>
            <BarChart2 className="w-5 h-5 text-slate-400" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorData}>
                <XAxis dataKey="sector" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v.toLocaleString()} />
                <Tooltip formatter={(value) => [formatCurrency(parseFloat(value.toString())), 'Amount']} />
                <Legend />
                <Bar name="Billed Revenue" dataKey="revenue" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar name="Active Pipeline" dataKey="pipeline" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Work Order execution status breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Execution Status distribution</h3>
              <p className="text-xs text-slate-500">Active Work Order project delivery status</p>
            </div>
            <Layers className="w-5 h-5 text-slate-400" />
          </div>
          <div className="h-60 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={woStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {woStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 max-h-24 overflow-y-auto no-scrollbar">
            {woStatusData.map((item, index) => (
              <div key={item.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                <span className="truncate">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Second Row: Deal Stages pipeline mapping */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Deal stage funnel value */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Pipeline Value by Stage</h3>
            <p className="text-xs text-slate-500 mb-4">Total worth of deals currently locked in key qualification states</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={stageData}>
                <XAxis type="number" tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(0)}M` : v.toLocaleString()} />
                <YAxis dataKey="stage" type="category" width={110} tick={{ fontSize: 9 }} />
                <Tooltip formatter={(v) => [formatCurrency(parseFloat(v.toString())), 'Pipeline']} />
                <Bar dataKey="value" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AR Collection Tracker & Priority list */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Critical Outstanding Receivables</h3>
            <p className="text-xs text-slate-500 mb-4">High priority accounts with outstanding AR and invoice statuses</p>
          </div>
          <div className="overflow-y-auto max-h-64 space-y-3 pr-1">
            {workOrders
              .filter(w => w.amountReceivable > 500000)
              .slice(0, 10)
              .map((w, index) => (
                <div key={`${w.serialNumber}-${index}`} className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors border border-slate-100">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-800">{w.dealNameMasked}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] bg-slate-200 text-slate-700 py-0.5 px-1.5 rounded-sm font-mono">{w.serialNumber}</span>
                      <span className="text-[10px] text-red-600 bg-red-50 px-1 rounded-sm font-semibold uppercase">{w.arPriorityAccount || 'Standard'}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-slate-900 block">{formatCurrency(w.amountReceivable)}</span>
                    <span className="text-[10px] text-slate-500 font-medium">{w.invoiceStatus || 'No Invoice status'}</span>
                  </div>
                </div>
              ))}
          </div>
        </div>

      </div>

    </div>
  );
}
