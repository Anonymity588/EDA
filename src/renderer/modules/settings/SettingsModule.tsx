import React, { useEffect, useState } from 'react';
import { Settings, Cpu, Info, Check, AlertCircle, Eye, EyeOff, Monitor, Moon, Sun } from 'lucide-react';
import { useSettings } from '../../hooks/useSettings';
import { cn } from '../../lib/utils';
import { simpleChat } from '../../services/aiService';

type Section = 'general' | 'models' | 'about';

export const SettingsModule: React.FC = () => {
  const { config, isLoading, initialize, updateConfig, setTheme } = useSettings();
  const [activeSection, setActiveSection] = useState<Section>('general');
  const [showApiKey, setShowApiKey] = useState(false);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  useEffect(() => {
    console.log('[SettingsModule] Mounting, calling initialize...');
    initialize();
  }, []);

  useEffect(() => {
    if (config) {
      console.log('[SettingsModule] Config loaded:', config);
    }
  }, [config]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-950 text-slate-400 select-none">
        <div className="flex flex-col items-center gap-4">
           <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
           <p>正在加载设置...</p>
        </div>
      </div>
    );
  }

  if (!config) {
      return (
        <div className="flex items-center justify-center h-full bg-slate-950 text-slate-400 select-none">
          <div className="flex flex-col items-center gap-2">
            <AlertCircle className="text-red-400" size={32} />
            <p>无法加载设置。</p>
            <button 
                onClick={() => initialize()}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded text-sm mt-2 transition-colors"
            >
                重试
            </button>
          </div>
        </div>
      );
  }
  
  // Safety check for nested properties
  const safeConfig = {
      system: config.system || { theme: 'dark', language: 'zh' },
      ai: config.ai || { apiKey: '', baseUrl: '' },
      models: config.models || { chat: '', vision: '', translation: '' }
  };

  const handleTestConnection = async () => {
    setTestStatus('testing');
    setTestMessage('');
    try {
      // Use the current config values for test
      const response = await simpleChat("Hello", safeConfig.models.chat, { temperature: 0.7 });
      if (response) {
        setTestStatus('success');
        setTestMessage('连接成功！');
      } else {
        throw new Error('未收到响应');
      }
    } catch (e: any) {
      setTestStatus('error');
      setTestMessage(e.message || '连接失败');
    }
  };

  const SidebarItem = ({ id, icon: Icon, label }: { id: Section; icon: any; label: string }) => (
    <button
      onClick={() => setActiveSection(id)}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
        activeSection === id 
          ? "bg-indigo-500/20 text-indigo-300" 
          : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
      )}
    >
      <Icon size={18} />
      {label}
    </button>
  );

  return (
    <div className="flex h-full bg-slate-950 text-slate-200 select-none">
      {/* Sidebar */}
      <div className="w-48 border-r border-white/10 p-4 space-y-2">
        <div className="mb-6 px-2">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Settings className="text-indigo-400" size={20} />
            设置
          </h2>
        </div>
        <SidebarItem id="general" icon={Monitor} label="常规" />
        <SidebarItem id="models" icon={Cpu} label="AI 模型" />
        <SidebarItem id="about" icon={Info} label="关于" />
      </div>

      {/* Content */}
      <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
        <div className="max-w-2xl mx-auto space-y-8">
          
          {/* General Section */}
          {activeSection === 'general' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <h3 className="text-xl font-medium text-white mb-4">常规设置</h3>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400">外观</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 'dark', icon: Moon, label: '深色' },
                      { value: 'light', icon: Sun, label: '浅色' },
                      { value: 'system', icon: Monitor, label: '跟随系统' }
                    ].map((theme) => (
                      <button
                        key={theme.value}
                        onClick={() => setTheme(theme.value as any)}
                        className={cn(
                          "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all",
                          safeConfig.system.theme === theme.value
                            ? "border-indigo-500 bg-indigo-500/10 text-indigo-300"
                            : "border-white/10 bg-white/5 text-slate-400 hover:bg-white/10"
                        )}
                      >
                        <theme.icon size={20} />
                        <span className="text-xs">{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400">语言</label>
                  <select
                    value={safeConfig.system.language}
                    onChange={(e) => updateConfig('system', { language: e.target.value as any })}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="zh">简体中文</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* AI Models Section */}
          {activeSection === 'models' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <h3 className="text-xl font-medium text-white mb-4">AI 模型配置</h3>

              {/* API Key */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">API Key (硅基流动)</label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={safeConfig.ai.apiKey}
                    onChange={(e) => updateConfig('ai', { apiKey: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg pl-3 pr-10 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                    placeholder="sk-..."
                  />
                  <button
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1"
                  >
                    {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Base URL */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">接口地址 (Base URL)</label>
                <input
                  type="text"
                  value={safeConfig.ai.baseUrl}
                  onChange={(e) => updateConfig('ai', { baseUrl: e.target.value })}
                  className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div className="h-px bg-white/10 my-4" />

              {/* Models */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400">对话模型 (Chat Model)</label>
                  <input
                    type="text"
                    value={safeConfig.models.chat}
                    onChange={(e) => updateConfig('models', { chat: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                    list="chat-models"
                  />
                  <datalist id="chat-models">
                    <option value="Pro/deepseek-ai/DeepSeek-V3" />
                    <option value="deepseek-ai/DeepSeek-V3" />
                    <option value="Qwen/Qwen2.5-7B-Instruct" />
                  </datalist>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400">Multimodal Model (多模态模型)</label>
                  <input
                    type="text"
                    value={safeConfig.models.vision}
                    onChange={(e) => updateConfig('models', { vision: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                    list="vision-models"
                  />
                  <datalist id="vision-models">
                    <option value="Qwen/Qwen3-VL-32B-Instruct" />
                    <option value="Qwen/Qwen2-VL-72B-Instruct" />
                  </datalist>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-400">Prompt Normalizer (语义标准化)</label>
                  <div className="relative">
                    <input
                        type="text"
                        value={safeConfig.models.translation}
                        onChange={(e) => updateConfig('models', { translation: e.target.value })}
                        className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500 transition-colors"
                        list="trans-models"
                    />
                    {safeConfig.models.translation?.includes('Qwen') && safeConfig.models.translation?.includes('7B') && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-green-400/80 font-medium px-2 py-0.5 bg-green-400/10 rounded">
                            推荐 (速度快)
                        </span>
                    )}
                  </div>
                  <datalist id="trans-models">
                    <option value="Qwen/Qwen2.5-7B-Instruct" />
                  </datalist>
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={handleTestConnection}
                  disabled={testStatus === 'testing'}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                    testStatus === 'testing' 
                      ? "bg-slate-700 text-slate-400 cursor-not-allowed"
                      : "bg-indigo-600 hover:bg-indigo-500 text-white"
                  )}
                >
                  {testStatus === 'testing' ? (
                      <>测试连接中...</>
                  ) : (
                      <>测试连接</>
                  )}
                </button>
                {testMessage && (
                    <div className={cn(
                        "mt-3 text-sm flex items-center gap-2",
                        testStatus === 'success' ? "text-green-400" : "text-red-400"
                    )}>
                        {testStatus === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
                        {testMessage}
                    </div>
                )}
              </div>
            </div>
          )}

          {/* About Section */}
          {activeSection === 'about' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <h3 className="text-xl font-medium text-white mb-4">关于 EDA Mate</h3>
              <p className="text-slate-400">
                Eval, Decision, Analysis. The AI PM's Workbench.
              </p>
              <div className="text-sm text-slate-500">
                版本 1.0.0
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
