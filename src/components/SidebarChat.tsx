import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare, Sparkles, RefreshCw, AlertCircle, TrendingUp, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area 
} from 'recharts';
import { ChatMessage, MondayConfig } from '../types';

interface SidebarChatProps {
  onSelectAction: (actionPrompt: string) => void;
  config: MondayConfig;
}

const COLORS = ['#0F172A', '#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

const SAMPLE_QUESTIONS = [
  "How is our pipeline looking for the energy/powerline sector?",
  "What is the total billed value vs outstanding receivables?",
  "Prepare a comprehensive Q3 Leadership Update",
  "Show me the worst performing sectors by win rate",
  "Which work orders are currently stuck or in pause status?",
  "List some of the data cleaning anomalies and caveats"
];

export default function SidebarChat({ onSelectAction, config }: SidebarChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: "Hello! I am your **Skylark Monday BI Agent**. I have ingested, cleaned, and synthesized the active monday.com Deals and Work Orders datasets. \n\nAsk me anything about sector performance, pipeline health, outstanding AR, or ask me to **'Prepare a Leadership Update'** for your next board meeting!",
      timestamp: new Date().toLocaleTimeString()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userQuery: text })
      });

      const data = await response.json();
      
      if (response.ok) {
        // Parse custom inline chart JSON configurations if present in text
        const parsedResult = parseChartFromMessage(data.text);

        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: parsedResult.cleanText,
          timestamp: new Date().toLocaleTimeString(),
          charts: parsedResult.charts
        }]);
      } else {
        throw new Error(data.details || "API Call failed");
      }
    } catch (error: any) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: `⚠️ **Error generating insights:** ${error.message}.${config.isProduction ? ' Please check your server logs or configuration.' : ' Please verify your server connection or switch back to Demo Mode.'}`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const parseChartFromMessage = (rawText: string) => {
    const charts: any[] = [];
    let cleanText = rawText;

    // Detect markdown JSON blocks for charts
    const chartRegex = /```json\s*(\{\s*"chart"[\s\S]*?\})\s*```/g;
    let match;

    while ((match = chartRegex.exec(rawText)) !== null) {
      try {
        const json = JSON.parse(match[1]);
        if (json.chart) {
          charts.push(json.chart);
        }
        // Remove the chart block from clean text
        cleanText = cleanText.replace(match[0], '');
      } catch (err) {
        console.error("Failed to parse chart JSON from agent", err);
      }
    }

    return { cleanText: cleanText.trim(), charts };
  };

  const handleQuickQuestion = (question: string) => {
    sendMessage(question);
  };

  const renderInlineChart = (chart: any) => {
    const { type, title, xAxisKey, yAxisKey, data } = chart;
    
    return (
      <div key={title} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm my-4">
        <h4 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-blue-600" />
          {title}
        </h4>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {type === 'bar' ? (
              <BarChart data={data}>
                <XAxis dataKey={xAxisKey} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : v.toLocaleString()} />
                <Tooltip formatter={(value: any) => [parseFloat(value).toLocaleString(), 'Value']} />
                <Bar dataKey={yAxisKey} fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : type === 'pie' ? (
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  outerRadius={60}
                  fill="#8884d8"
                  dataKey={yAxisKey}
                  nameKey={xAxisKey}
                >
                  {data.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => parseFloat(value).toLocaleString()} />
              </PieChart>
            ) : type === 'line' ? (
              <LineChart data={data}>
                <XAxis dataKey={xAxisKey} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value: any) => parseFloat(value).toLocaleString()} />
                <Line type="monotone" dataKey={yAxisKey} stroke="#2563EB" strokeWidth={2} />
              </LineChart>
            ) : (
              <AreaChart data={data}>
                <XAxis dataKey={xAxisKey} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value: any) => parseFloat(value).toLocaleString()} />
                <Area type="monotone" dataKey={yAxisKey} fill="#DBEAFE" stroke="#2563EB" />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 border-r border-slate-200">
      {/* Header */}
      <div className="p-4 bg-white border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-sm">BI Conversational Agent</h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`w-2 h-2 rounded-full ${config.isProduction ? 'bg-blue-600 animate-pulse' : (config.useDemoMode ? 'bg-emerald-500' : 'bg-blue-500 animate-pulse')}`}></span>
              <span className="text-xs text-slate-500 font-medium">
                {config.isProduction ? 'Live Production Mode' : (config.useDemoMode ? 'Demo In-Memory Mode' : 'Connected to Monday.com')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[90%] rounded-2xl p-3.5 ${
              msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-tr-none' 
                : 'bg-white border border-slate-100 text-slate-800 rounded-tl-none shadow-sm'
            }`}>
              {/* Message text */}
              <div className="text-sm leading-relaxed max-w-none">
                {msg.role === 'user' ? (
                  <div className="whitespace-pre-line text-white font-medium">{msg.text}</div>
                ) : (
                  <div className="markdown-body">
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
                      {msg.text}
                    </Markdown>
                  </div>
                )}
              </div>

              {/* Inline visual reports / charts */}
              {msg.charts && msg.charts.map(chart => renderInlineChart(chart))}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1 font-medium">{msg.timestamp}</span>
          </div>
        ))}

        {isTyping && (
          <div className="flex flex-col items-start">
            <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-none p-4 shadow-sm flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce"></span>
              <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-2.5 h-2.5 bg-blue-600 rounded-full animate-bounce [animation-delay:0.4s]"></span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Suggested Questions */}
      <div className="px-4 py-2 bg-slate-50 border-t border-slate-100">
        <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block mb-1.5 flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5 text-blue-500" />
          Suggested BI Inquiries:
        </span>
        <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => handleQuickQuestion(q)}
              className="text-xs bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 py-1.5 px-3 rounded-full border border-slate-200 transition-colors whitespace-nowrap cursor-pointer shadow-sm flex-shrink-0"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Footer input */}
      <div className="p-4 bg-white border-t border-slate-200">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputValue);
          }}
          className="flex gap-2"
        >
          <input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Query sector performance, revenue metrics..."
            className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isTyping}
            className="p-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white rounded-xl transition-colors cursor-pointer shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
