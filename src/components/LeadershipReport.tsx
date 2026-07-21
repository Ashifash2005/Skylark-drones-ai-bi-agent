import React, { useState } from 'react';
import { CleanedDeal, CleanedWorkOrder } from '../types';
import { FileText, Copy, Printer, CheckCircle2, ChevronRight, RefreshCw, Send } from 'lucide-react';
import { motion } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface LeadershipReportProps {
  deals: CleanedDeal[];
  workOrders: CleanedWorkOrder[];
}

export default function LeadershipReport({ deals, workOrders }: LeadershipReportProps) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiReportText, setAiReportText] = useState<string | null>(null);

  // Compile offline/fallback analytical data for the slide cards
  const stats = React.useMemo(() => {
    let activeDealsVal = 0;
    let wonDealsVal = 0;
    let powerlinePipeline = 0;
    let renewablesPipeline = 0;

    deals.forEach(d => {
      const v = d.maskedDealValue;
      if (d.dealStatus === 'Open') {
        activeDealsVal += v;
        if ((d.sectorService || '').toLowerCase().includes('power')) powerlinePipeline += v;
        if ((d.sectorService || '').toLowerCase().includes('renew')) renewablesPipeline += v;
      } else if (d.dealStatus === 'Won') {
        wonDealsVal += v;
      }
    });

    let billedVal = 0;
    let collectedVal = 0;
    let receivableVal = 0;
    let totalWorkOrders = workOrders.length;
    let highRiskProjects: string[] = [];

    workOrders.forEach(w => {
      billedVal += w.billedValueRupeesExclGst;
      collectedVal += w.collectedAmountRupeesInclGst;
      receivableVal += w.amountReceivable;
      
      const status = (w.executionStatus || '').toLowerCase();
      if ((status.includes('struck') || status.includes('pause')) && !highRiskProjects.includes(w.dealNameMasked)) {
        highRiskProjects.push(w.dealNameMasked);
      }
    });

    return {
      activeDealsVal,
      wonDealsVal,
      powerlinePipeline,
      renewablesPipeline,
      billedVal,
      collectedVal,
      receivableVal,
      totalWorkOrders,
      highRiskProjects: highRiskProjects.slice(0, 5)
    };
  }, [deals, workOrders]);

  const generateReportText = () => {
    return `==========================================
SKYLARK DRONES EXECUTIVE LEADERSHIP UPDATE
Generated: ${new Date().toLocaleDateString()}
==========================================

1. FINANCIAL SUMMARY & REVENUE OUTLOOK
   • Total Active Pipeline: Rs. ${stats.activeDealsVal.toLocaleString()}
   • Cumulative Billed Revenue (Excl. GST): Rs. ${stats.billedVal.toLocaleString()}
   • Outstanding Accounts Receivable (AR): Rs. ${stats.receivableVal.toLocaleString()}
   • Collection Efficiency Rate: ${Math.round((stats.collectedVal / (stats.billedVal * 1.18)) * 100)}%

2. SECTOR & PIPELINE HEALTH
   • Powerline & Utilities Active Pipeline: Rs. ${stats.powerlinePipeline.toLocaleString()}
   • Renewables (Wind/Solar) Active Pipeline: Rs. ${stats.renewablesPipeline.toLocaleString()}
   • Deals in Pipeline Stage "Proposal Sent": Rs. ${deals.filter(d => d.dealStage === 'Proposal/Commercials Sent').reduce((sum, d) => sum + d.maskedDealValue, 0).toLocaleString()}

3. OPERATIONAL RISKS & STRATEGIC RECOMMENDATIONS
   • Identified High-Risk Projects (${stats.highRiskProjects.length}): ${stats.highRiskProjects.join(', ') || 'None'}
   • Recommendation 1: Deploy BD team to priority accounts showing > 30 days pending payment.
   • Recommendation 2: Streamline deliverables for software contracts showing 'Details pending from Client'.
   
==========================================`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(aiReportText || generateReportText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const compileAiReport = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userQuery: "Prepare a highly analytical Q3 executive leadership update with specific numbers and data anomalies." })
      });
      const data = await res.json();
      if (res.ok) {
        setAiReportText(data.text);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top action header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">Executive Briefing Slate</h3>
          <p className="text-xs text-slate-500">Slide-ready reporting modules for Skylark's Q3 review</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={compileAiReport}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 py-2 px-3 rounded-xl font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Compiling with AI...' : 'Compile with AI'}
          </button>
          <button
            onClick={copyToClipboard}
            className="flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 px-3 rounded-xl font-semibold transition-colors cursor-pointer"
          >
            {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Briefing' : 'Copy Briefing'}
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white py-2 px-3 rounded-xl font-semibold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Cards
          </button>
        </div>
      </div>

      {aiReportText ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            AI-Compiled Board Update
          </h4>
          <div className="text-sm prose text-slate-700 bg-slate-50 p-5 rounded-xl border border-slate-100 font-sans leading-relaxed">
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                table: ({node, ...props}) => <div className="overflow-x-auto my-3 border border-slate-100 rounded-xl shadow-xs"><table className="min-w-full divide-y divide-slate-100 text-left" {...props} /></div>,
                thead: ({node, ...props}) => <thead className="bg-slate-50/70" {...props} />,
                tbody: ({node, ...props}) => <tbody className="divide-y divide-slate-100/50 bg-white" {...props} />,
                tr: ({node, ...props}) => <tr className="hover:bg-slate-50/30 transition-colors" {...props} />,
                th: ({node, ...props}) => <th className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100" {...props} />,
                td: ({node, ...props}) => <td className="px-3 py-2 text-xs text-slate-600 font-medium whitespace-nowrap" {...props} />,
                ul: ({node, ...props}) => <ul className="list-disc pl-5 space-y-1.5 my-3 text-xs text-slate-600" {...props} />,
                ol: ({node, ...props}) => <ol className="list-decimal pl-5 space-y-1.5 my-3 text-xs text-slate-600" {...props} />,
                li: ({node, ...props}) => <li className="text-xs text-slate-600 leading-relaxed" {...props} />,
                p: ({node, ...props}) => <p className="text-xs text-slate-700 leading-relaxed my-2" {...props} />,
                h1: ({node, ...props}) => <h1 className="text-sm font-bold text-slate-900 mt-4 mb-2 border-b border-slate-100 pb-1" {...props} />,
                h2: ({node, ...props}) => <h2 className="text-xs font-bold text-slate-800 mt-3.5 mb-1.5 flex items-center gap-1.5" {...props} />,
                h3: ({node, ...props}) => <h3 className="text-xs font-semibold text-slate-800 mt-2.5 mb-1" {...props} />,
                strong: ({node, ...props}) => <strong className="font-semibold text-slate-900" {...props} />,
                em: ({node, ...props}) => <em className="italic text-slate-800" {...props} />,
              }}
            >
              {aiReportText}
            </Markdown>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Card 1: Revenue & Finance */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between h-72">
            <div className="space-y-4">
              <span className="text-[10px] uppercase font-bold text-blue-600 bg-blue-50 py-1 px-2.5 rounded-full inline-block">
                Slide 1: Finance Summary
              </span>
              <h4 className="text-base font-bold text-slate-800">Operational Invoicing & Receivables</h4>
              <ul className="text-xs text-slate-600 space-y-2.5">
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Billed (Excl. GST):</span>
                  <span className="font-semibold text-slate-900">₹ {stats.billedVal.toLocaleString()}</span>
                </li>
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Outstanding AR:</span>
                  <span className="font-semibold text-red-600">₹ {stats.receivableVal.toLocaleString()}</span>
                </li>
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Cash In-Flow:</span>
                  <span className="font-semibold text-emerald-600">₹ {stats.collectedVal.toLocaleString()}</span>
                </li>
              </ul>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Click Print or Copy to export full contents</div>
          </div>

          {/* Card 2: Sector and Pipelines */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between h-72">
            <div className="space-y-4">
              <span className="text-[10px] uppercase font-bold text-indigo-600 bg-indigo-50 py-1 px-2.5 rounded-full inline-block">
                Slide 2: Pipe Health
              </span>
              <h4 className="text-base font-bold text-slate-800">Utilities Sector Outlook</h4>
              <ul className="text-xs text-slate-600 space-y-2.5">
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Powerline Pipeline:</span>
                  <span className="font-semibold text-slate-900">₹ {stats.powerlinePipeline.toLocaleString()}</span>
                </li>
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Renewables Pipeline:</span>
                  <span className="font-semibold text-slate-900">₹ {stats.renewablesPipeline.toLocaleString()}</span>
                </li>
                <li className="flex justify-between border-b border-slate-50 pb-1">
                  <span>Total Active Pipe:</span>
                  <span className="font-bold text-indigo-600">₹ {stats.activeDealsVal.toLocaleString()}</span>
                </li>
              </ul>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Click Print or Copy to export full contents</div>
          </div>

          {/* Card 3: Strategic Action Recommendations */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between h-72">
            <div className="space-y-4">
              <span className="text-[10px] uppercase font-bold text-amber-600 bg-amber-50 py-1 px-2.5 rounded-full inline-block">
                Slide 3: Delivery Risk
              </span>
              <h4 className="text-base font-bold text-slate-800">Operational Risk Mitigation</h4>
              <ul className="text-xs text-slate-600 space-y-2">
                <li className="flex gap-2 items-start">
                  <ChevronRight className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>Deploy BD resource to <strong>{stats.highRiskProjects[0] || 'High value outstanding'}</strong> to recover payments.</span>
                </li>
                <li className="flex gap-2 items-start">
                  <ChevronRight className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>Flag <strong>{stats.highRiskProjects[1] || 'Stuck client contracts'}</strong> due to delivery pauses.</span>
                </li>
              </ul>
            </div>
            <div className="text-[10px] text-slate-400 font-medium">Click Print or Copy to export full contents</div>
          </div>

        </div>
      )}

    </div>
  );
}
