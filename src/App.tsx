import React, { useState, useEffect } from 'react';
import { 
  getCleanedDataset 
} from './data/normalizer';
import SidebarChat from './components/SidebarChat';
import ExecutiveDashboard from './components/ExecutiveDashboard';
import DataQualityExplorer from './components/DataQualityExplorer';
import LeadershipReport from './components/LeadershipReport';
import MondaySettings from './components/MondaySettings';
import { CleanedDeal, CleanedWorkOrder, MondayConfig } from './types';
import { 
  TrendingUp, Database, Sparkles, HelpCircle, FileText, 
  Settings, RefreshCw, AlertCircle, LayoutDashboard, DatabaseZap, CheckCircle
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'quality' | 'report' | 'settings'>('dashboard');
  const [deals, setDeals] = useState<CleanedDeal[]>([]);
  const [workOrders, setWorkOrders] = useState<CleanedWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(null);

  const [dataSource, setDataSource] = useState<'monday_api' | 'demo_csv' | null>(null);
  const [lastIngestionTime, setLastIngestionTime] = useState<string | null>(null);
  const [dealsCount, setDealsCount] = useState<number>(0);
  const [workOrdersCount, setWorkOrdersCount] = useState<number>(0);

  const [config, setConfig] = useState<MondayConfig>({
    dealsBoardId: '',
    workOrdersBoardId: '',
    useDemoMode: true,
    isApiKeySet: false,
    isProduction: false
  });

  // Fetch settings on mount
  useEffect(() => {
    const initApp = async () => {
      try {
        const settingsRes = await fetch('/api/settings');
        if (settingsRes.ok) {
          const settingsData = await settingsRes.json();
          setConfig(settingsData);
        }
      } catch (err) {
        console.error("Failed to load connection settings from server:", err);
      }
    };
    initApp();
  }, []);

  // Fetch data on config change or mount
  useEffect(() => {
    fetchData();
  }, [config.useDemoMode]);

  const fetchData = async () => {
    setLoading(true);
    setSyncError(null);
    setSyncSuccessMessage(null);
    try {
      const response = await fetch('/api/data');
      const data = await response.json();
      
      if (response.ok) {
        setDeals(data.deals || []);
        setWorkOrders(data.workOrders || []);
        setDataSource(data.source || null);
        setLastIngestionTime(data.timestamp || null);
        setDealsCount(data.dealsCount || 0);
        setWorkOrdersCount(data.workOrdersCount || 0);
      } else {
        throw new Error(data.details || data.error || 'Failed to fetch datasets');
      }
    } catch (err: any) {
      console.warn("API unavailable:", err);
      
      if (config.isProduction) {
        setSyncError(`Production Connection Error: ${err.message}. Fallback demo mode is strictly disabled in production.`);
        setDeals([]);
        setWorkOrders([]);
        setDataSource(null);
        setLastIngestionTime(null);
        setDealsCount(0);
        setWorkOrdersCount(0);
      } else {
        setSyncError(`Local fallback: ${err.message}. Using offline in-memory datasets.`);
        const offlineData = getCleanedDataset();
        setDeals(offlineData.deals);
        setWorkOrders(offlineData.workOrders);
        setDataSource('demo_csv');
        const now = new Date();
        const pad = (n: number) => n.toString().padStart(2, '0');
        const fallbackTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        setLastIngestionTime(fallbackTime);
        setDealsCount(offlineData.deals.length);
        setWorkOrdersCount(offlineData.workOrders.length);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateConfig = async (newConfig: Omit<MondayConfig, 'isApiKeySet' | 'isProduction'>) => {
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newConfig)
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.config) {
          setConfig(data.config);
        }
      }
    } catch (err) {
      console.error("Failed to persist settings on server.", err);
    }
  };

  const handleTriggerSync = async () => {
    setSyncing(true);
    setSyncError(null);
    setSyncSuccessMessage(null);
    try {
      const response = await fetch('/api/data');
      const data = await response.json();
      if (response.ok) {
        setDeals(data.deals || []);
        setWorkOrders(data.workOrders || []);
        setDataSource(data.source || null);
        setLastIngestionTime(data.timestamp || null);
        setDealsCount(data.dealsCount || 0);
        setWorkOrdersCount(data.workOrdersCount || 0);

        if (data.source === 'monday_api') {
          setSyncSuccessMessage(`Successfully ingested live boards! Fetched ${data.dealsCount} Deals and ${data.workOrdersCount} Work Orders dynamically from Monday.com API.`);
        } else {
          setSyncSuccessMessage(`Successfully loaded Demo CSV Snapshot: ${data.dealsCount} Deals and ${data.workOrdersCount} Work Orders loaded.`);
        }

        setActiveTab('dashboard');
      } else {
        throw new Error(data.details || data.error || 'Monday Board sync failed');
      }
    } catch (err: any) {
      // Direct notification on failure, do not silently fall back
      setSyncError(`Live Monday.com Connection Failed: ${err.message}. Live ingestion aborted.`);
      if (config.isProduction) {
        setDeals([]);
        setWorkOrders([]);
        setDataSource(null);
        setLastIngestionTime(null);
        setDealsCount(0);
        setWorkOrdersCount(0);
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div id="skylark-app" className="flex h-screen bg-slate-50 text-slate-800 font-sans overflow-hidden">
      
      {/* LEFT COLUMN: Conversational BI AI Agent Panel */}
      <div className="w-[380px] lg:w-[420px] hidden md:block h-full border-r border-slate-200 bg-slate-50 flex-shrink-0">
        <SidebarChat 
          config={config}
          onSelectAction={(prompt) => {
            // Can trigger specific questions or actions
          }}
        />
      </div>

      {/* RIGHT COLUMN: Interactive Workspaces */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Main Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-slate-900 text-white rounded-lg">
              <DatabaseZap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-sm tracking-tight">Skylark Monday.com BI</h1>
              <p className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase">Executive Control Center</p>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
                activeTab === 'dashboard' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Executive Dashboard
            </button>
            <button
              onClick={() => setActiveTab('quality')}
              className={`flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
                activeTab === 'quality' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Data Quality Log
            </button>
            <button
              onClick={() => setActiveTab('report')}
              className={`flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
                activeTab === 'report' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Briefing Slate
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-lg transition-all cursor-pointer ${
                activeTab === 'settings' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Monday Connection
            </button>
          </nav>
        </header>

        {/* Sync Error Toast */}
        {syncError && (
          <div className="bg-red-50 border-y border-red-200 text-red-800 px-6 py-3 text-xs font-medium flex items-center justify-between gap-2 animate-fade-in flex-shrink-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4.5 h-4.5 text-red-600 flex-shrink-0" />
              <span>{syncError}</span>
            </div>
            <button 
              onClick={() => setSyncError(null)}
              className="text-red-600 hover:text-red-900 font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Sync Success Toast */}
        {syncSuccessMessage && (
          <div className="bg-emerald-50 border-y border-emerald-200 text-emerald-800 px-6 py-3 text-xs font-medium flex items-center justify-between gap-2 animate-fade-in flex-shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4.5 h-4.5 text-emerald-600 flex-shrink-0" />
              <span>{syncSuccessMessage}</span>
            </div>
            <button 
              onClick={() => setSyncSuccessMessage(null)}
              className="text-emerald-600 hover:text-emerald-900 font-bold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Primary Screen Area */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Ingesting, Cleaning, and Aggregating Monday.com Boards...</p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <ExecutiveDashboard 
                  deals={deals} 
                  workOrders={workOrders} 
                  dataSource={dataSource}
                  lastIngestionTime={lastIngestionTime}
                  dealsCount={dealsCount}
                  workOrdersCount={workOrdersCount}
                />
              )}
              {activeTab === 'quality' && <DataQualityExplorer deals={deals} workOrders={workOrders} />}
              {activeTab === 'report' && <LeadershipReport deals={deals} workOrders={workOrders} />}
              {activeTab === 'settings' && (
                <MondaySettings 
                  config={config} 
                  onUpdateConfig={handleUpdateConfig}
                  onTriggerSync={handleTriggerSync}
                  syncing={syncing}
                />
              )}
            </>
          )}
        </main>
      </div>

    </div>
  );
}
