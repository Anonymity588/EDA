import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Search, Scissors, Bot, X, Swords, Brain, ChevronDown, ChevronRight, User, Pin, ScanText, LayoutGrid, Copy, Download } from 'lucide-react';
import { cn } from '../lib/utils';
import { InputResolver } from '../modules/core/InputResolver';
import { streamChat, chatWithVision } from '../services/aiService';
import { SearchModule } from '../modules/search/SearchModule';
import { AppDrawer } from '../components/AppDrawer';

type Mode = 'idle' | 'chat' | 'search';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    reasoning?: string;
    imageUrl?: string;
}

export const MainLayout: React.FC = () => {
  const [mode, setMode] = useState<Mode>('idle');
  const [inputValue, setInputValue] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  
  // Chat State
  const [messages, setMessages] = useState<Message[]>(() => {
      const saved = localStorage.getItem('chat_history');
      return saved ? JSON.parse(saved) : [];
  });
  const [isThinking, setIsThinking] = useState(false);
  const [enableDeepThinking, setEnableDeepThinking] = useState(false);
  
  // Persist chat history
  useEffect(() => {
      localStorage.setItem('chat_history', JSON.stringify(messages));
  }, [messages]);
  
  // UI State
  const [expandedReasoningIds, setExpandedReasoningIds] = useState<Set<string>>(new Set());
  const [isAppDrawerOpen, setIsAppDrawerOpen] = useState(false);
  const [selectedAppIndex, setSelectedAppIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const toggleReasoning = (id: string) => {
      const newSet = new Set(expandedReasoningIds);
      if (newSet.has(id)) {
          newSet.delete(id);
      } else {
          newSet.add(id);
      }
      setExpandedReasoningIds(newSet);
  };

  // Auto-scroll to bottom
  useEffect(() => {
      if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
  }, [messages, isThinking]);

  // Auto-Resize Logic
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const height = entry.borderBoxSize?.[0]?.blockSize || entry.contentRect.height;
        if (height > 0) {
          // Add a small buffer for shadow/glow effects
          window.ipcRenderer?.resizeWindow(height + 2);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [mode, screenshotPreview, messages, expandedReasoningIds, isAppDrawerOpen]); 

  // Screenshot IPC Listener
  useEffect(() => {
    const handleScreenshot = (_event: any, dataUrl: string) => {
        console.log('Received screenshot:', dataUrl?.substring(0, 100) + '...'); // Log more chars
        if (!dataUrl) {
            console.error('Received empty screenshot data!');
            return;
        }
        setScreenshotPreview(dataUrl);
    };

    if (window.ipcRenderer) {
        window.ipcRenderer.on('screenshot-captured', handleScreenshot);
    }
    return () => {
        if (window.ipcRenderer) {
            window.ipcRenderer.off('screenshot-captured', handleScreenshot);
        }
    };
  }, []);

  // Helper to compress image for AI
  const compressImage = async (dataUrl: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        // Limit max dimension to 1024 to save tokens and avoid errors
        let width = img.width;
        let height = img.height;
        const maxDim = 1024;
        if (width > maxDim || height > maxDim) {
          const ratio = width / height;
          if (ratio > 1) {
            width = maxDim;
            height = maxDim / ratio;
          } else {
            height = maxDim;
            width = maxDim * ratio;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            reject(new Error('Canvas context failed'));
            return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Convert to JPEG with 0.8 quality
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        resolve(compressed);
      };
      img.onerror = (e) => reject(e);
      img.src = dataUrl;
    });
  };

  // Interactions
  const handleKeyDown = async (e: React.KeyboardEvent) => {
    // App Drawer Navigation & Shortcuts
    if (e.key === '/') {
       // Only trigger if input is empty or just has slash
       if (inputValue === '' || inputValue === '/') {
           if (!isAppDrawerOpen) {
               setIsAppDrawerOpen(true);
               setSelectedAppIndex(0);
           }
       }
    }

    if (isAppDrawerOpen) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedAppIndex(prev => (prev + 2) > 3 ? prev : prev + 2);
            return;
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedAppIndex(prev => (prev - 2) < 0 ? prev : prev - 2);
            return;
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setSelectedAppIndex(prev => Math.min(prev + 1, 3));
            return;
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setSelectedAppIndex(prev => Math.max(prev - 1, 0));
            return;
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setIsAppDrawerOpen(false);
            return;
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedAppIndex >= 0) {
                // Map index to app ID - keep strictly synced with AppDrawer.tsx
                const appIds = ['arena', 'dataset', 'gallery', 'settings'];
                const appId = appIds[selectedAppIndex];
                console.log(`Launching app via keyboard: ${appId}`);
                window.ipcRenderer?.send('open-app', appId);
                setIsAppDrawerOpen(false);
                setInputValue('');
            }
            return;
        }
    }

    if (e.key === 'Enter' && !e.nativeEvent.isComposing && (inputValue.trim() || screenshotPreview)) {
      
      // Vision Flow
      if (screenshotPreview) {
          setMode('chat');
          setIsThinking(true);
          
          const userMsgId = Date.now().toString();
          const userMsg: Message = { 
              id: userMsgId, 
              role: 'user', 
              content: inputValue.trim() || "请分析这张图片。",
              imageUrl: screenshotPreview || undefined
          };
          
          const aiMsgId = (Date.now() + 1).toString();
          const aiMsg: Message = { id: aiMsgId, role: 'assistant', content: '', reasoning: '' };
          
          setMessages(prev => [...prev, userMsg, aiMsg]);
          
          const currentImage = screenshotPreview;
          setScreenshotPreview(null);
          setInputValue('');

          await chatWithVision(userMsg.content, currentImage, (chunk) => {
              setMessages(prev => prev.map(m => {
                  if (m.id === aiMsgId) {
                      return { ...m, content: m.content + chunk };
                  }
                  return m;
              }));
          });
          
          setIsThinking(false);
          return;
      }

      // Standard Flow
      const action = InputResolver.resolve(inputValue);
      
      // If we are already in search mode, don't switch unless it's a command
      if (mode === 'search' && action.type !== 'Command') {
          return;
      }

      switch (action.type) {
        case 'Command':
          // Command mode logic here if needed in future
          break;
          
        case 'Search':
          setMode('search');
          if (action.originalInput.startsWith('/f')) {
            setInputValue(action.payload);
          }
          break;
          
        case 'Chat':
        case 'Task':
          setMode('chat');
          setIsThinking(true);
          
          const userMsgId = Date.now().toString();
          const userMsg: Message = { id: userMsgId, role: 'user', content: inputValue };
          
          const aiMsgId = (Date.now() + 1).toString();
          const aiMsg: Message = { id: aiMsgId, role: 'assistant', content: '', reasoning: '' };
          
          // Auto-expand reasoning for new message if deep thinking is enabled
          if (enableDeepThinking) {
              setExpandedReasoningIds(prev => new Set(prev).add(aiMsgId));
          }

          setMessages(prev => [...prev, userMsg, aiMsg]);
          setInputValue('');
          
          await streamChat({
            prompt: userMsg.content,
            enableThinking: enableDeepThinking
          }, (content, reasoning) => {
             setMessages(prev => prev.map(m => {
                 if (m.id === aiMsgId) {
                     return {
                         ...m,
                         content: m.content + (content || ''),
                         reasoning: m.reasoning + (reasoning || '')
                     };
                 }
                 return m;
             }));
          });
          setIsThinking(false);
          break;
      }
    }
  };

  const handleModeSwitch = (newMode: Mode) => {
    setMode(newMode);
  };

  const copyImageToClipboard = async (dataUrl: string) => {
      try {
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          await navigator.clipboard.write([
              new ClipboardItem({ [blob.type]: blob })
          ]);
      } catch (err) {
          console.error('Copy failed', err);
      }
  };

  const saveImageAs = (dataUrl: string) => {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `screenshot-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };
  
  const handleContainerClick = (e: React.MouseEvent) => {
      if (inputValue === '' && !screenshotPreview && mode !== 'idle') {
          if (e.target === e.currentTarget) {
            // Only close if we are not in chat mode with messages? 
            // Or maybe keep it open if there are messages.
            if (messages.length === 0) {
                setMode('idle');
            }
          }
      }
  };

  return (
    <div 
      ref={containerRef}
      onClick={handleContainerClick}
      className="w-full bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 overflow-hidden flex flex-col transition-all duration-300 ease-in-out text-slate-200"
    >
      {/* Screenshot Preview Area */}
      {screenshotPreview && (
          <div className="px-4 pt-4 pb-0 animate-in slide-in-from-top-2 duration-200 flex gap-4 items-start">
              <div className="relative inline-block group shrink-0">
                  <img 
                      src={screenshotPreview} 
                      alt="截图预览" 
                      className="h-24 w-auto rounded-lg border border-white/10 shadow-sm bg-slate-800"
                      onError={(e) => {
                          console.error('Image load error:', e);
                          (e.target as HTMLImageElement).style.border = '2px solid red';
                      }}
                  />
                  {/* Debug Info */}
                  <div className="text-[10px] text-gray-500 max-w-[100px] truncate">
                      {screenshotPreview.substring(0, 30)}...
                  </div>

                  <button 
                      onClick={() => setScreenshotPreview(null)}
                      className="absolute -top-2 -right-2 bg-slate-700 text-white rounded-full p-1 shadow-md hover:bg-red-500 transition-colors opacity-0 group-hover:opacity-100"
                  >
                      <X size={12} />
                  </button>
              </div>
              
              {/* AI Action Buttons */}
              <div className="flex gap-2 pt-2">
                   <button 
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-white/5"
                      title="Pin to screen"
                      onClick={(e) => {
                        console.log('Pin clicked');
                        window.ipcRenderer?.send('pin-window', screenshotPreview);
                        // Visual feedback
                        const btn = e.currentTarget;
                        const originalText = btn.innerHTML;
                        btn.innerHTML = '📌 Pinned!';
                        setTimeout(() => btn.innerHTML = originalText, 2000);
                      }}
                   >
                       <Pin size={14} />
                       Pin
                   </button>
                   <button 
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-white/5"
                      title="Extract Text"
                      onClick={async () => {
                         console.log('OCR clicked');
                         try {
                             setMode('chat');
                             setIsThinking(true);
                             
                             const compressedImage = await compressImage(screenshotPreview);
                             
                             const userMsgId = Date.now().toString();
                             const userMsg: Message = { 
                                 id: userMsgId, 
                                 role: 'user', 
                                 content: "请识别这张图片中的文字。",
                                 imageUrl: screenshotPreview
                             };
                             const aiMsgId = (Date.now() + 1).toString();
                             const aiMsg: Message = { id: aiMsgId, role: 'assistant', content: '', reasoning: '' };
                             setMessages(prev => [...prev, userMsg, aiMsg]);
                             
                             setScreenshotPreview(null); 
                             setInputValue('');
                             
                             await chatWithVision(userMsg.content, compressedImage, (chunk) => {
                                 setMessages(prev => prev.map(m => {
                                     if (m.id === aiMsgId) return { ...m, content: m.content + chunk };
                                     return m;
                                 }));
                             });
                         } catch (error: any) {
                             console.error('OCR Error:', error);
                             setMessages(prev => [...prev, { 
                                 id: Date.now().toString(), 
                                 role: 'assistant', 
                                 content: `Error: ${error.message}` 
                             }]);
                         } finally {
                             setIsThinking(false);
                         }
                      }}
                   >
                       <ScanText size={14} />
                       OCR
                   </button>
                   <button 
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-white/5"
                      title="Battle in Arena"
                      onClick={() => {
                          window.ipcRenderer?.send('open-app', 'arena');
                          setScreenshotPreview(null);
                      }}
                   >
                       <Swords size={14} />
                       Arena
                   </button>
                   <button 
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-medium transition-colors border border-white/5"
                      onClick={async () => {
                          console.log('Explain clicked');
                          setIsThinking(true);
                          setMode('chat');
                          
                          // Create messages
                          const userMsgId = Date.now().toString();
                          const userMsg: Message = { 
                              id: userMsgId, 
                              role: 'user', 
                              content: "请解释这张图片的内容。",
                              imageUrl: screenshotPreview
                          };
                          
                          const aiMsgId = (Date.now() + 1).toString();
                          const aiMsg: Message = { id: aiMsgId, role: 'assistant', content: '', reasoning: '' };
                          
                          setMessages(prev => [...prev, userMsg, aiMsg]);
                          
                          try {
                              await chatWithVision("请详细解释这张图片的内容。", screenshotPreview, (chunk) => {
                                  setMessages(prev => prev.map(m => {
                                      if (m.id === aiMsgId) {
                                          return { ...m, content: m.content + chunk };
                                      }
                                      return m;
                                  }));
                              });
                          } catch (error: any) {
                             console.error('Explain Error:', error);
                             setMessages(prev => [...prev, { 
                                 id: Date.now().toString(), 
                                 role: 'assistant', 
                                 content: `Error: ${error.message}` 
                             }]);
                          } finally {
                              setIsThinking(false);
                          }
                      }}
                      title="Explain with AI"
                   >
                       <Brain size={14} />
                       Explain
                   </button>
              </div>
          </div>
      )}

      {/* Header (60px) */}
      <div className="h-[60px] flex items-center px-4 shrink-0 app-drag-region">
        {/* Quick Actions (Moved to Left) */}
        <div className="flex gap-2 no-drag items-center mr-2">
            <button 
                onClick={() => setEnableDeepThinking(!enableDeepThinking)}
                className={cn(
                    "p-2 rounded-lg transition-colors", 
                    enableDeepThinking ? "bg-violet-500/20 text-violet-300" : "text-slate-400 hover:bg-white/10"
                )}
                title={enableDeepThinking ? "深度思考已开启" : "开启深度思考"}
            >
                <Brain size={20} />
            </button>
            <button 
                onClick={() => handleModeSwitch('chat')}
                className={cn(
                    "p-2 rounded-lg transition-colors", 
                    mode === 'chat' ? "bg-blue-500/20 text-blue-300" : "text-slate-400 hover:bg-white/10"
                )}
                title="对话"
            >
                <MessageSquare size={20} />
            </button>
            <button 
                onClick={() => handleModeSwitch('search')}
                className={cn(
                    "p-2 rounded-lg transition-colors", 
                    mode === 'search' ? "bg-blue-500/20 text-blue-300" : "text-slate-400 hover:bg-white/10"
                )}
                title="Knowledge Base (知识库)"
            >
                <Search size={20} />
            </button>
            <button 
                className="text-slate-400 hover:bg-white/10 p-2 rounded-lg transition-colors"
                title="截图 (Ctrl+Shift+A)"
                onClick={() => {
                    window.ipcRenderer.send('trigger-screenshot'); 
                }}
            >
                <Scissors size={20} />
            </button>
        </div>

        <input 
          className="flex-1 bg-transparent border-none text-xl outline-none text-white placeholder:text-slate-500 no-drag h-full font-medium ml-2"
          placeholder="输入 /f 检索知识库，或直接提问..."
          autoFocus
          value={inputValue}
          onChange={(e) => {
              setInputValue(e.target.value);
          }}
          onKeyDown={handleKeyDown}
        />

        {/* App Launcher Button */}
        <div className="flex items-center ml-2 pl-2 border-l border-white/10 no-drag">
            <button
                onClick={() => setIsAppDrawerOpen(!isAppDrawerOpen)}
                className={cn(
                    "p-2 rounded-lg transition-all duration-300",
                    isAppDrawerOpen 
                        ? "bg-indigo-500/20 text-indigo-300 rotate-180" 
                        : "text-slate-400 hover:bg-white/10 hover:text-white hover:scale-105"
                )}
                title="应用抽屉 (/)"
            >
                <LayoutGrid size={20} />
            </button>
        </div>
      </div>

      {/* App Drawer */}
      <AppDrawer 
          isOpen={isAppDrawerOpen} 
          onClose={() => setIsAppDrawerOpen(false)} 
          selectedIndex={selectedAppIndex}
      />

      {/* Dynamic Content */}
      {mode !== 'idle' && (
        <div className={cn(
            "border-t border-white/10 bg-slate-900/50 backdrop-blur-sm min-h-[200px] max-h-[500px] no-drag animate-in slide-in-from-top-2 duration-200",
            mode === 'chat' ? "p-4 overflow-auto custom-scrollbar" : "overflow-hidden"
        )}>
            {mode === 'chat' && (
                <div className="space-y-6">
                    {messages.length === 0 && !isThinking && (
                        <div className="text-center text-slate-400 py-8">
                            <Bot size={48} className="mx-auto mb-2 opacity-20" />
                            <p className="text-sm">开始一段新的对话...</p>
                        </div>
                    )}
                    
                    {messages.map((msg) => (
                        <div key={msg.id} className={cn(
                            "flex gap-3",
                            msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                        )}>
                            {/* Avatar */}
                            <div className={cn(
                                "w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-sm",
                                msg.role === 'user' ? "bg-slate-700" : "bg-white/10"
                            )}>
                                {msg.role === 'user' ? (
                                    <User size={18} className="text-slate-300" />
                                ) : (
                                    <Bot size={18} className="text-indigo-400" />
                                )}
                            </div>

                            {/* Message Bubble */}
                            <div className={cn(
                                "max-w-[85%] space-y-2",
                                msg.role === 'user' ? "items-end" : "items-start"
                            )}>
                                {/* Reasoning (Only for Assistant) */}
                                {msg.role === 'assistant' && msg.reasoning && (
                                    <div className="rounded-xl border border-violet-100 bg-violet-50/50 overflow-hidden mb-2 w-full">
                                        <div 
                                            className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-violet-100/50 transition-colors"
                                            onClick={() => toggleReasoning(msg.id)}
                                        >
                                            <Brain size={14} className="text-violet-500" />
                                            <span className="text-xs font-medium text-violet-600 select-none">
                                                深度思考过程
                                            </span>
                                            {expandedReasoningIds.has(msg.id) ? (
                                                <ChevronDown size={14} className="text-violet-400 ml-auto" />
                                            ) : (
                                                <ChevronRight size={14} className="text-violet-400 ml-auto" />
                                            )}
                                        </div>
                                        {expandedReasoningIds.has(msg.id) && (
                                            <div className="px-3 pb-3 pt-0">
                                                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap border-l-2 border-violet-200 pl-2 ml-1">
                                                    {msg.reasoning}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Image Attachment */}
                                {msg.imageUrl && (
                                    <div className="relative group mb-2">
                                        <img 
                                            src={msg.imageUrl} 
                                            alt="Uploaded" 
                                            className="max-w-full rounded-lg border border-white/10 max-h-[300px] object-contain bg-slate-800" 
                                        />
                                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); copyImageToClipboard(msg.imageUrl!); }} 
                                                className="p-1.5 bg-slate-900/80 text-white rounded hover:bg-slate-700 backdrop-blur-sm shadow-sm border border-white/10"
                                                title="复制图片"
                                            >
                                                <Copy size={14} />
                                            </button>
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); saveImageAs(msg.imageUrl!); }} 
                                                className="p-1.5 bg-slate-900/80 text-white rounded hover:bg-slate-700 backdrop-blur-sm shadow-sm border border-white/10"
                                                title="另存为"
                                            >
                                                <Download size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Content */}
                                <div className={cn(
                                    "p-3 shadow-sm text-sm leading-relaxed break-words",
                                    msg.role === 'user' 
                                        ? "bg-[#95EC69] text-slate-900 rounded-2xl rounded-tr-none" 
                                        : "bg-white text-slate-700 rounded-2xl rounded-tl-none border border-slate-100"
                                )}>
                                    {msg.content ? (
                                        <p className="whitespace-pre-wrap">{msg.content}</p>
                                    ) : (
                                        <div className="flex gap-1 items-center h-5 px-1">
                                            <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                            <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                            <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    <div ref={messagesEndRef} />
                </div>
            )}

            {mode === 'search' && (
                <SearchModule query={inputValue} onQueryChange={setInputValue} />
            )}
        </div>
      )}
    </div>
  );
};
