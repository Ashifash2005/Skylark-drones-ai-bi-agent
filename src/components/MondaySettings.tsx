import React, { useState, useEffect } from 'react';
import { MondayConfig } from '../types';
import { ToggleLeft, ToggleRight, Key, Layers, RefreshCw, CheckCircle, Info } from 'lucide-react';

interface MondaySettingsProps {
  config: MondayConfig;
  onUpdateConfig: (newConfig: any) => void;
  onTriggerSync: () => Promise<void>;
  syncing: boolean;
}

export default function MondaySettings({ config, onUpdateConfig, onTriggerSync, syncing }: MondaySettingsProps) {
  const [dealsBoardId, setDealsBoardId] = useState(config.dealsBoardId || '');
  const [workOrdersBoardId, setWorkOrdersBoardId] = useState(config.workOrdersBoardId || '');
  const [useDemoMode, setUseDemoMode] = useState(config.useDemoMode);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setDealsBoardId(config.dealsBoardId || '');
    setWorkOrdersBoardId(config.workOrdersBoardId || '');
    setUseDemoMode(config.useDemoMode);
  }, [config]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      dealsBoardId,
      workOrdersBoardId,
      useDemoMode: config.isProduction ? false : useDemoMode
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="monday-settings-grid">
      
      {/* Settings Form */}
      <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs" id="monday-settings-form-container">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-50">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Monday.com Connection Settings</h3>
            <p className="text-xs text-slate-500">Configure your board integrations securely without exposing credentials</p>
          </div>
          <button
            id="demo-mode-toggle-btn"
            type="button"
            onClick={() => !config.isProduction && setUseDemoMode(!useDemoMode)}
            disabled={config.isProduction}
            className={`flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700 ${config.isProduction ? 'cursor-not-allowed opacity-80' : ''}`}
          >
            {config.isProduction ? (
              <>
                <span className="text-blue-600 font-extrabold">Production Live Mode</span>
                <ToggleLeft className="w-8 h-8 text-blue-600 rotate-180" />
              </>
            ) : useDemoMode ? (
              <>
                <span className="text-emerald-600">Demo (In-Memory) Active</span>
                <ToggleRight className="w-8 h-8 text-emerald-600" />
              </>
            ) : (
              <>
                <span className="text-blue-600">Live Monday API Ingestion</span>
                <ToggleLeft className="w-8 h-8 text-blue-600" />
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5" id="monday-settings-form">
          <div className="space-y-1.5 bg-slate-50 p-4 rounded-xl border border-slate-200/60" id="token-status-box">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-slate-400" />
                Monday.com API Token Status (Server-side)
              </label>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                config.isApiKeySet ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-red-100 text-red-800 border border-red-200'
              }`}>
                {config.isApiKeySet ? '● SECURELY CONFIGURED' : '○ MISSING'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              {config.isApiKeySet 
                ? "The MONDAY_API_TOKEN is loaded securely from server-side environment variables and is never exposed or transmitted to the browser UI."
                : "Please configure MONDAY_API_TOKEN in your server's .env file or environment variables to enable live Monday.com synchronization."
              }
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                Deals Funnel Board ID
              </label>
              <input
                id="deals-board-id-input"
                type="text"
                value={dealsBoardId}
                disabled={config.isProduction && !!config.dealsBoardId}
                onChange={(e) => setDealsBoardId(e.target.value)}
                placeholder="e.g. 12948194"
                className="w-full bg-slate-50 disabled:bg-slate-100/50 border border-slate-200 text-xs text-slate-800 rounded-xl px-4 py-2.5 focus:outline-none focus:border-blue-500 transition-all font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                Work Orders Board ID
              </label>
              <input
                id="work-orders-board-id-input"
                type="text"
                value={workOrdersBoardId}
                disabled={config.isProduction && !!config.workOrdersBoardId}
                onChange={(e) => setWorkOrdersBoardId(e.target.value)}
                placeholder="e.g. 12948195"
                className="w-full bg-slate-50 disabled:bg-slate-100/50 border border-slate-200 text-xs text-slate-800 rounded-xl px-4 py-2.5 focus:outline-none focus:border-blue-500 transition-all font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-50">
            <button
              id="save-settings-btn"
              type="submit"
              className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              {saveSuccess ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                  Configuration Saved
                </>
              ) : 'Save Connection Configuration'}
            </button>
            
            {(!useDemoMode || config.isProduction) && (
              <button
                id="test-monday-sync-btn"
                type="button"
                onClick={onTriggerSync}
                disabled={syncing || !config.isApiKeySet}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing Monday Boards...' : 'Test & Ingest Live Boards'}
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Connection Guide Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between" id="integrators-manual-card">
        <div className="space-y-4">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Info className="w-4 h-4 text-slate-400" />
            Integrator's Manual
          </h4>
          <div className="space-y-3.5 text-xs text-slate-600 leading-relaxed font-normal">
            <p>
              By default, this application boots into <strong>Demo Mode</strong> during local development, utilizing the precise CSV snapshot dataset provided by Skylark Drones.
            </p>
            <p>
              To ingest real-time board mutations securely:
            </p>
            <ol className="list-decimal list-inside space-y-2 font-medium">
              <li>Open Monday.com &gt; Admin &gt; API</li>
              <li>Generate a Personal API Token</li>
              <li>Set <code>MONDAY_API_TOKEN</code> in your environment variables or <code>.env</code> file</li>
              <li>Specify your Board IDs for Deal Funnel and Work Order Tracker</li>
            </ol>
            <p className="text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-slate-500 font-medium leading-relaxed">
              <strong>Production Note:</strong> Demo Mode is disabled in production. A direct, authenticated Monday.com API v2 connection is strictly enforced.
            </p>
          </div>
        </div>
        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-4">
          Security standard: Zero Client-Side Secret Leakage
        </div>
      </div>

    </div>
  );
}
