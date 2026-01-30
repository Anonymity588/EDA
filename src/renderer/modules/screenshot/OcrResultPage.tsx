import React, { useEffect, useState } from 'react';
import { X, Pin, PinOff, Copy, RefreshCw, Loader2, Sparkles, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../../lib/utils';

// Using SiliconFlow Vision Model from memories
// const AI_MODEL = "Qwen/Qwen3-VL-32B-Instruct"; // Or DeepSeek-VL if available/configured

interface OcrResultPageProps {}

const OcrResultPage: React.FC<OcrResultPageProps> = () => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [isPinned, setIsPinned] = useState(true);
  const [ocrText, setOcrText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    // Listen for image update from main process
    // @ts-ignore
    const removeListener = window.electron.on('set-capture-image', (base64) => {
        console.log('Received set-capture-image event');
        if (base64) {
            setImageSrc(base64);
            startOcr(base64);
        }
    });

    // Load image from main process via IPC (Fallback)
    const loadImage = async () => {
      console.log('OcrResultPage mounted. Fetching image...');
      try {
        // @ts-ignore
        const img = await window.electron.invoke('get-captured-image');
        console.log('Got captured image:', img ? 'Success (length ' + img.length + ')' : 'Null');
        if (img) {
          setImageSrc(img);
          startOcr(img);
        } else {
            console.warn('No image found in global store');
        }
      } catch (err) {
        console.error('Failed to load captured image:', err);
        alert('Failed to load image: ' + String(err));
      }
    };
    loadImage();

    return () => {
        if (removeListener) removeListener();
    };
  }, []);

  const startOcr = async (base64Img: string) => {
    console.log('Starting OCR request...');
    setLoading(true);
    setOcrText('');
    
    try {
      // Real implementation: Call SiliconFlow API via IPC
      // @ts-ignore
      // Add timeout to prevent infinite loading if IPC fails silently
      // Update prompt to request structured output
      const ipcPromise = window.electron.invoke('ai:recognize-image', base64Img, 'Extract text with original formatting. Use Markdown tables for grid data, and code blocks for code/JSON.');
      // Extend timeout to 30s as AI models can be slow with large images/complex tasks
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('IPC Request Timeout (30s) - Main process not responding')), 30000));
      
      const result = await Promise.race([ipcPromise, timeoutPromise]);
      console.log('OCR Result received:', result ? 'Success' : 'Empty');
      
      if (result) {
        setOcrText(result);
      } else {
        setOcrText("未能识别出文字");
      }
       
    } catch (e) {
      console.error('OCR Frontend Error:', e);
      setOcrText("识别失败，请检查网络或 API Key 配置。\n" + String(e));
      alert("OCR Error: " + String(e)); // Alert user explicitly
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(ocrText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    // @ts-ignore
    window.electron.send('screenshot:close');
  };

  const togglePin = () => {
    setIsPinned(!isPinned);
    // @ts-ignore
    window.electron.send('window:set-always-on-top', !isPinned);
  };

  if (!imageSrc) return (
    <div className="flex flex-col items-center justify-center h-screen text-slate-400 gap-4">
      <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      <div className="text-sm">正在获取截图...</div>
      <button 
        onClick={() => window.location.reload()}
        className="px-4 py-2 bg-slate-800 rounded hover:bg-slate-700 transition-colors text-xs"
      >
        刷新重试
      </button>
    </div>
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-900/95 text-slate-200 overflow-hidden border border-slate-700/50 shadow-2xl rounded-lg">
      {/* Header / Toolbar */}
      <div className="h-10 flex items-center justify-between px-3 bg-slate-800/80 backdrop-blur-md border-b border-white/5 app-drag-region">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>AI 识图</span>
        </div>
        <div className="flex items-center gap-1 no-drag">
          <button 
            onClick={togglePin}
            className={cn("p-1.5 rounded-md hover:bg-white/10 transition-colors", isPinned ? "text-blue-400" : "text-slate-500")}
            title={isPinned ? "取消置顶" : "置顶窗口"}
          >
            {isPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
          </button>
          <button 
            onClick={handleClose}
            className="p-1.5 rounded-md hover:bg-red-500/20 hover:text-red-400 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden relative group">
        
        {/* Image Preview Area */}
        <div className={cn("relative transition-all duration-300 ease-in-out bg-black/50 flex items-center justify-center", expanded ? "h-1/2" : "h-full")}>
           <img src={imageSrc} className="max-w-full max-h-full object-contain" />
           
           {/* Expand/Collapse Toggle Overlay */}
           <button 
             onClick={() => setExpanded(!expanded)}
             className="absolute bottom-2 right-2 p-1.5 bg-black/60 rounded-full text-white/70 hover:text-white hover:bg-black/80 backdrop-blur-sm transition-opacity opacity-0 group-hover:opacity-100"
           >
             {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
           </button>
        </div>

        {/* OCR Result Area */}
        {expanded && (
          <div className="flex-1 bg-slate-900 flex flex-col min-h-0 border-t border-white/10">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-800/30">
              <span className="text-xs text-slate-500 font-mono">识别结果</span>
              <div className="flex gap-2">
                 <button 
                   onClick={() => startOcr(imageSrc)}
                   disabled={loading}
                   className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-blue-400 transition-colors"
                   title="重新识别"
                 >
                   <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                 </button>
                 <button 
                   onClick={handleCopy}
                   className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-green-400 transition-colors"
                   title="复制文本"
                 >
                   {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                 </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                  <span className="text-xs">AI 正在思考...</span>
                </div>
              ) : (
                <textarea 
                  className="w-full h-full bg-transparent resize-none focus:outline-none text-sm text-slate-300 leading-relaxed font-mono"
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  spellCheck={false}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OcrResultPage;
