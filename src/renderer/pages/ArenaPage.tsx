import React, { useState, useEffect, useMemo } from 'react';
import { Bot, Zap, Clock, AlertTriangle, Maximize2, RotateCcw, Play, Activity, CheckCircle2, Trash2, Cpu, Settings, ChevronLeft, ChevronRight, HelpCircle, Trophy, Sidebar } from 'lucide-react';
import { motion } from 'framer-motion';
import { calculateCost } from '../lib/priceUtils';

// Types
interface ModelMetrics {
  ttft: number; // ms
  tps: number; // tokens/sec
  inputOutputRatio: number;
  jsonValid: boolean | null;
  cost: number;
  finishReason: 'stop' | 'length' | 'error' | null;
}

export interface ModelSession {
  id: string;
  modelId: string;
  name: string;
  provider: 'SiliconFlow' | 'OpenAI' | 'Anthropic';
  status: 'idle' | 'loading' | 'streaming' | 'completed' | 'error';
  content: string;
  metrics: ModelMetrics;
  error?: string;
}

// Available Models Configuration
const AVAILABLE_MODELS = [
    { id: 'deepseek-ai/DeepSeek-V3', name: 'DeepSeek-V3', provider: 'SiliconFlow' },
    { id: 'deepseek-ai/DeepSeek-R1', name: 'DeepSeek-R1', provider: 'SiliconFlow' },
    { id: 'Qwen/Qwen2-VL-72B-Instruct', name: 'Qwen2-VL-72B', provider: 'SiliconFlow' },
    { id: 'Qwen/Qwen2.5-72B-Instruct', name: 'Qwen2.5-72B', provider: 'SiliconFlow' },
    { id: 'meta-llama/Meta-Llama-3-70B-Instruct', name: 'Llama-3-70B', provider: 'SiliconFlow' },
    { id: 'google/gemma-2-27b-it', name: 'Gemma-2-27B', provider: 'SiliconFlow' }
];

// Helper for tooltips (now with props)
const HelpTip = ({ content, align = 'center', position = 'top' }: { content: string, align?: 'left' | 'center' | 'right', position?: 'top' | 'bottom' }) => (
    <div className="group relative inline-block ml-1 cursor-help">
        <HelpCircle size={10} className="text-slate-600 hover:text-slate-400" />
        <div className={`
            absolute z-50 px-2 py-1 text-[10px] text-white bg-slate-800 border border-slate-700 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap
            ${position === 'top' ? 'bottom-full mb-1' : 'top-full mt-1'}
            ${align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'}
        `}>
            {content}
        </div>
    </div>
);

// Mock Data
const MOCK_MODELS: ModelSession[] = [
    {
        id: '1',
        modelId: 'deepseek-ai/DeepSeek-V3',
        name: 'DeepSeek-V3',
        provider: 'SiliconFlow',
        status: 'idle',
        content: '',
        metrics: { ttft: 0, tps: 0, inputOutputRatio: 0, jsonValid: null, cost: 0, finishReason: null }
    },
    {
        id: '2',
        modelId: 'Qwen/Qwen2-VL-72B-Instruct',
        name: 'Qwen2-VL-72B',
        provider: 'SiliconFlow',
        status: 'idle',
        content: '',
        metrics: { ttft: 0, tps: 0, inputOutputRatio: 0, jsonValid: null, cost: 0, finishReason: null }
    }
];

const ArenaPage: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [models, setModels] = useState<ModelSession[]>(MOCK_MODELS);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [winnerId, setWinnerId] = useState<string | null>(null);

  // Derived Stats
  const totalCost = models.reduce((acc, m) => acc + (m.metrics.cost || 0), 0);
  const activeModels = models.filter(m => m.metrics.ttft > 0);
  const avgTTFT = activeModels.length > 0 
      ? Math.round(activeModels.reduce((acc, m) => acc + m.metrics.ttft, 0) / activeModels.length) 
      : 0;
  const totalTokens = models.reduce((acc, m) => acc + (m.metrics.tps > 0 ? 100 : 0), 0); // Placeholder estimation

  // Listen for Arena Updates
  useEffect(() => {
    const handleUpdate = (_event: any, data: any) => {
      setModels(prev => prev.map(m => {
        if (m.id !== data.modelId) return m;

        if (data.type === 'chunk') {
          const newMetrics = { ...m.metrics, ...data.metrics };
          
          // Calculate cost dynamically
          // Rough token estimation: chars / 4 (or use metrics.tps if available)
          const estimatedOutputTokens = m.content.length / 4; 
          newMetrics.cost = calculateCost(m.modelId, 0, estimatedOutputTokens);

          return {
            ...m,
            status: 'streaming',
            content: m.content + (data.content || ''),
            metrics: newMetrics
          };
        } else if (data.type === 'done') {
          // Final cost calculation using reported usage if available, else estimate
          // The backend might send usage in metrics, let's check
          // If backend metrics has totalTokens, use that.
          
          const finalMetrics = { ...m.metrics, ...data.metrics, finishReason: 'stop' };
          
          // If data.usage exists (depends on backend implementation), use it.
          // Otherwise fall back to content length
          const outputTokens = data.usage?.completion_tokens || (m.content.length / 3); // Slightly better estimate for Chinese
          const inputTokens = data.usage?.prompt_tokens || (prompt.length / 2);
          
          finalMetrics.cost = calculateCost(m.modelId, inputTokens, outputTokens);
          
          return {
            ...m,
            status: 'completed',
            metrics: finalMetrics
          };
        } else if (data.type === 'error') {
          return {
            ...m,
            status: 'error',
            error: data.error
          };
        }
        return m;
      }));
    };

    const ipc = (window as any).ipcRenderer?.arena;
    if (ipc) {
        // Ensure clean slate by removing all previous listeners
        // This prevents duplication if cleanup failed or in strict mode
        if (ipc.removeAllUpdateListeners) {
            ipc.removeAllUpdateListeners();
        } else {
            // Fallback if preload not updated yet (requires restart)
            // Try to remove this specific listener if it was somehow added
            ipc.removeUpdateListener(handleUpdate);
        }
        
        ipc.onUpdate(handleUpdate);
    }

    return () => {
       if (ipc) {
          ipc.removeUpdateListener(handleUpdate);
          if (ipc.removeAllUpdateListeners) {
              ipc.removeAllUpdateListeners();
          }
       }
    };
  }, []);

  // Check if all completed
  useEffect(() => {
     if (isRunning) {
         const allDone = models.every(m => ['completed', 'error', 'idle'].includes(m.status) && m.status !== 'loading' && m.status !== 'streaming');
         // Note: 'idle' shouldn't happen during run, but strictly checking active states
         const active = models.some(m => ['loading', 'streaming'].includes(m.status));
         if (!active && models.some(m => m.status !== 'idle')) {
             setIsRunning(false);
         }
     }
  }, [models, isRunning]);

  const handleRun = () => {
    if (!prompt.trim()) return;
    setIsRunning(true);
    
    // Reset models
    const resetModels = models.map(m => ({
      ...m,
      status: 'loading' as const,
      content: '',
      metrics: { ttft: 0, tps: 0, inputOutputRatio: 0, jsonValid: null, cost: 0, finishReason: null }
    }));
    setModels(resetModels);

    // Call Backend
    const ipc = (window as any).ipcRenderer?.arena;
    if (ipc) {
        ipc.startBattle(resetModels, prompt, systemPrompt);
    } else {
        console.error("Arena IPC not available");
        setIsRunning(false);
    }
  };

  const removeModel = (id: string) => {
    if (isRunning) return; // Prevent removal during run
    setModels(prev => prev.filter(m => m.id !== id));
  };

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-200 flex overflow-hidden font-sans selection:bg-indigo-500/30">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header / Control Bar */}
        <div className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur flex items-center px-4 gap-4 shrink-0 z-10">
          <div className="flex items-center gap-2 text-indigo-400 font-bold tracking-wider mr-4">
            <Cpu className="w-6 h-6" />
            <span>大模型竞技场</span>
          </div>

          <div className="flex-1 max-w-3xl flex items-center gap-2 bg-slate-800/50 rounded-lg p-1 border border-slate-700/50 focus-within:border-indigo-500/50 transition-colors">
            <input 
              type="text"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="系统提示词 (可选)"
              className="w-48 bg-transparent border-r border-slate-700 px-3 py-1.5 text-sm text-slate-300 focus:outline-none placeholder:text-slate-600 font-mono"
            />
            <input 
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="在此输入提示词开始对战..."
              className="flex-1 bg-transparent px-3 py-1.5 text-base text-slate-200 focus:outline-none placeholder:text-slate-500"
              onKeyDown={(e) => e.key === 'Enter' && handleRun()}
            />
            <button className="p-1.5 hover:bg-slate-700 rounded text-slate-400 hover:text-indigo-400 transition-colors">
              <Maximize2 size={18} />
            </button>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/50 px-3 py-1.5 rounded-full border border-slate-700/50">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                SiliconFlow
            </div>
            
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleRun}
              disabled={isRunning}
              className={`
                px-6 py-2 rounded-lg font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-500/20
                ${isRunning 
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }
              `}
            >
              {isRunning ? <Activity className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              开始对战
            </motion.button>

            <div className="h-8 w-px bg-slate-800 mx-2"></div>

            <button 
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className={`p-2 rounded-lg transition-colors ${sidebarOpen ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}
                title={sidebarOpen ? "关闭侧边栏" : "打开侧边栏"}
            >
                <Sidebar size={20} />
            </button>
          </div>
        </div>

        {/* Battle Grid */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr h-full min-h-[500px]">
            {models.map((model, index) => (
              <ModelCard key={model.id} model={model} onDelete={() => removeModel(model.id)} index={index} />
            ))}
            
            {/* Add Model Button - Limited to 8 */}
            {models.length < 8 && (
                <div className="relative">
                    <button 
                        onClick={() => setIsSelectorOpen(!isSelectorOpen)}
                        className="w-full h-full min-h-[200px] border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center text-slate-500 hover:text-slate-300 hover:border-slate-700 hover:bg-slate-900/50 transition-all gap-2"
                    >
                        <Settings size={32} />
                        <span className="font-mono text-sm">添加模型 ({models.length}/8)</span>
                    </button>

                    {/* Model Selector Popover */}
                    {isSelectorOpen && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-50 p-2 grid gap-1">
                            <div className="text-xs font-bold text-slate-500 px-2 py-1 uppercase tracking-wider">选择模型</div>
                            {AVAILABLE_MODELS.map((model) => (
                                <button
                                    key={model.id}
                                    onClick={() => {
                                        setModels([...models, {
                                            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                                            modelId: model.id,
                                            name: model.name,
                                            provider: model.provider as any,
                                            status: 'idle',
                                            content: '',
                                            metrics: { ttft: 0, tps: 0, inputOutputRatio: 0, jsonValid: null, cost: 0, finishReason: null }
                                        }]);
                                        setIsSelectorOpen(false);
                                    }}
                                    className="text-left px-3 py-2 text-sm text-slate-300 hover:bg-indigo-600/20 hover:text-indigo-300 rounded-lg transition-colors flex items-center justify-between group"
                                >
                                    <span>{model.name}</span>
                                    <span className="opacity-0 group-hover:opacity-100 text-xs bg-slate-900 px-1.5 py-0.5 rounded text-indigo-400 font-mono">ADD</span>
                                </button>
                            ))}
                            <div className="border-t border-slate-700/50 mt-1 pt-1">
                                <button 
                                    onClick={() => setIsSelectorOpen(false)}
                                    className="w-full text-center text-xs text-slate-500 hover:text-slate-300 py-1"
                                >
                                    取消
                                </button>
                            </div>
                        </div>
                    )}
                    
                    {/* Backdrop for closing */}
                    {isSelectorOpen && (
                        <div className="fixed inset-0 z-40" onClick={() => setIsSelectorOpen(false)}></div>
                    )}
                </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Dashboard Sidebar */}
      <div className={`
        w-80 border-l border-slate-800 bg-slate-900/30 backdrop-blur flex flex-col
        transition-all duration-300
        ${sidebarOpen ? 'mr-0' : '-mr-80'}
      `}>
        <div className="h-16 flex items-center px-4 border-b border-slate-800 font-bold text-slate-400 tracking-wider text-xs uppercase">
          全局仪表盘
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
            
            {/* Winner Picker */}
            <div className="space-y-3">
                <div className="flex justify-between items-center">
                    <h3 className="text-xs font-bold text-slate-500 uppercase">选择胜者 (Pick Winner)</h3>
                    {winnerId && (
                        <button 
                            onClick={() => setWinnerId(null)}
                            className="text-[10px] text-slate-500 hover:text-red-400 transition-colors"
                        >
                            清除选择
                        </button>
                    )}
                </div>
                <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50 space-y-2">
                    {models.length === 0 ? (
                        <div className="text-xs text-slate-600 text-center py-2">暂无模型</div>
                    ) : (
                        models.map((m, idx) => (
                            <div 
                                key={m.id} 
                                onClick={() => setWinnerId(winnerId === m.id ? null : m.id)}
                                className={`flex justify-between items-center text-xs group cursor-pointer p-2 rounded transition-all ${
                                    winnerId === m.id 
                                    ? 'bg-indigo-500/20 border border-indigo-500/50' 
                                    : 'hover:bg-slate-700/50 border border-transparent'
                                }`}
                            >
                                <span className={`${winnerId === m.id ? 'text-indigo-300 font-bold' : 'text-slate-400 group-hover:text-slate-200'}`}>
                                    {m.name}
                                </span>
                                <div className="flex items-center gap-2">
                                    {winnerId === m.id && <Trophy size={14} className="text-yellow-500" />}
                                    <span className="font-mono text-slate-600">#{idx + 1}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Latency Chart Placeholder */}
            <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center">
                    首字延迟 (TTFT)
                    <HelpTip content="Time To First Token: 从发出请求到收到第一个字符的时间 (ms)" />
                </h3>
                <div className="h-32 bg-slate-800/30 rounded-lg border border-slate-700/30 flex items-end justify-between p-2 gap-1">
                    {models.map((m) => (
                        <div key={m.id} className="w-full bg-indigo-500/20 hover:bg-indigo-500/40 transition-colors rounded-t relative group">
                            <div 
                                style={{ height: `${Math.min(100, (m.metrics.ttft / 1000) * 100)}%` }} 
                                className="bg-indigo-500 w-full absolute bottom-0 rounded-t opacity-60"
                            ></div>
                        </div>
                    ))}
                </div>
            </div>

             {/* Cost Analysis */}
             <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase">总消耗</h3>
                <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-4 border border-slate-700 shadow-lg">
                    <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-white">¥{totalCost.toFixed(4)}</span>
                        <span className="text-xs text-slate-400">CNY</span>
                    </div>
                    <div className="mt-2 h-1 w-full bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (totalCost / 0.1) * 100)}%` }}></div>
                    </div>
                    <div className="mt-2 flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>Total Tokens: {totalTokens}</span>
                        <span>Avg TTFT: {avgTTFT}ms</span>
                    </div>
                </div>
            </div>

            {/* Test Report */}
            <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase">自动评估报告</h3>
                <div className="bg-slate-800/30 rounded-lg border border-slate-700/30 p-3 space-y-2">
                     <div className="flex justify-between text-xs">
                        <span className="text-slate-400">JSON 合规率</span>
                        <span className="text-emerald-400">98%</span>
                     </div>
                     <div className="flex justify-between text-xs">
                        <span className="text-slate-400">输入/输出比 (I/O)</span>
                        <span className="text-indigo-400">1.2x</span>
                     </div>
                </div>
            </div>

        </div>
      </div>
    </div>
  );
};

// Sub-component: Model Card
const ModelCard: React.FC<{ model: ModelSession; onDelete: () => void; index: number }> = ({ model, onDelete, index }) => {
    // Determine column position for tooltip alignment (assuming 4 columns on large screens)
    // 0, 4, 8... -> Left Edge
    // 3, 7, 11... -> Right Edge
    const colIndex = index % 4;
    const tooltipAlign = colIndex === 0 ? 'left' : colIndex === 3 ? 'right' : 'center';

    // Determine row position (top row vs others) to avoid clipping by header
    const isTopRow = index < 4;
    const tooltipPosition = isTopRow ? 'bottom' : 'top';

    return (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col hover:border-slate-700 transition-colors shadow-xl shadow-black/20 group relative">
            
            {/* Status Indicator Line */}
            <div className={`h-0.5 w-full rounded-t-xl ${
                model.status === 'streaming' ? 'bg-indigo-500 animate-pulse' : 
                model.status === 'error' ? 'bg-red-500' :
                model.status === 'completed' ? 'bg-emerald-500' : 'bg-transparent'
            }`}></div>

            {/* Card Header */}
            <div className="p-3 border-b border-slate-800/50 flex justify-between items-center bg-slate-900/50">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center text-slate-400">
                        <Bot size={18} />
                    </div>
                    <div>
                        <div className="text-base font-bold text-slate-200 leading-none">{model.name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-1">{model.provider}</div>
                    </div>
                </div>
                <div className="flex gap-2 items-center">
                    {model.status === 'streaming' && <Activity size={16} className="text-indigo-400 animate-pulse" />}
                    {model.status === 'completed' && <CheckCircle2 size={16} className="text-emerald-500" />}
                    
                    {/* Delete Button (Only visible on hover) */}
                    <button 
                        onClick={(e) => { e.stopPropagation(); onDelete(); }}
                        className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-slate-800 rounded transition-all opacity-0 group-hover:opacity-100"
                        title="移除模型"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 p-4 overflow-y-auto font-mono text-base text-slate-300 leading-relaxed custom-scrollbar bg-slate-950/30 relative">
                {model.content ? (
                    <div className="whitespace-pre-wrap">{model.content}</div>
                ) : (
                    <div className="flex items-center justify-center h-full text-slate-700 text-sm uppercase tracking-widest">
                        准备就绪 (Ready)
                    </div>
                )}
            </div>

            {/* Metrics Footer */}
            <div className="p-3 bg-slate-900/80 border-t border-slate-800 grid grid-cols-2 gap-3 text-xs font-mono text-slate-500 rounded-b-xl">
                <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center">
                            TTFT
                            <HelpTip content="首字延迟 (ms)" align={tooltipAlign} position={tooltipPosition} />
                        </div>
                        <span className={model.metrics.ttft > 0 ? "text-indigo-400 font-bold" : ""}>{model.metrics.ttft}ms</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <div className="flex items-center">
                            TPS
                            <HelpTip content="Tokens Per Second: 生成速度" align={tooltipAlign} position={tooltipPosition} />
                        </div>
                        <span className={model.metrics.tps > 0 ? "text-emerald-400 font-bold" : ""}>{model.metrics.tps}/s</span>
                    </div>
                </div>
                <div className="space-y-1.5 border-l border-slate-800 pl-3">
                    <div className="flex justify-between items-center">
                        <span>合规</span>
                        <span className={model.metrics.jsonValid ? "text-emerald-400 font-bold" : ""}>
                             {model.metrics.jsonValid ? 'PASS' : '-'}
                        </span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span>费用</span>
                        <span className="text-slate-300">¥{model.metrics.cost.toFixed(4)}</span>
                    </div>
                </div>
                
                {/* Advanced Metrics (Only visible on hover or large screens) */}
                <div className="col-span-2 pt-2 border-t border-slate-800/50 flex justify-between items-center opacity-50 group-hover:opacity-100 transition-opacity">
                     <div className="flex items-center">
                         <span title="Input/Output Ratio">I/O: {model.metrics.inputOutputRatio || '-'}</span>
                         <HelpTip content="Input/Output Token Ratio" align={tooltipAlign} position={tooltipPosition} />
                     </div>
                     <div className="flex items-center">
                        <span title="Price/Performance Index">PPI: {(10000 / (model.metrics.ttft * (model.metrics.cost * 1000) || 1)).toFixed(1)}</span>
                        <HelpTip content="性价比指数 (越高越好)" align={tooltipAlign} position={tooltipPosition} />
                     </div>
                </div>
            </div>
        </div>
    );
};

export default ArenaPage;
