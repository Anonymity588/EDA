import React, { useEffect, useState } from 'react';
import { FileText, AlertCircle } from 'lucide-react';
import { DocxViewer } from './DocxViewer';
import { CodeViewer } from './CodeViewer';
import { MarkdownViewer } from './MarkdownViewer';

interface PreviewPanelProps {
  file: {
    name: string;
    path: string;
    fullPath: string;
    isDirectory?: boolean;
    size?: string;
    dateModified?: string;
  } | null;
  onOpen?: () => void;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({ file, onOpen }) => {
  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);

  useEffect(() => {
    if (!file || file.isDirectory) {
      setPreviewData(null);
      return;
    }

    setLoading(true);
    setPreviewData(null);

    const timer = setTimeout(async () => {
      try {
        const data = await window.ipcRenderer.invoke('get-file-preview', file.fullPath);
        setPreviewData(data);
      } catch (err) {
        console.error('Preview error:', err);
        setPreviewData({ type: 'error', message: 'Preview failed' });
      } finally {
        setLoading(false);
      }
    }, 200); // Debounce 200ms

    return () => clearTimeout(timer);
  }, [file]);

    if (!file) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400">
        <FileText size={48} className="mb-4 opacity-20" />
        <p>请选择文件以预览</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-900/50">
       {/* Header Info */}
       <div className="p-4 border-b border-slate-700/50 shrink-0">
          <div className="flex justify-between items-start">
             <div className="overflow-hidden mr-4">
                 <h3 className="font-bold text-white truncate text-lg" title={file.name}>{file.name}</h3>
                 <p className="text-xs text-slate-400 truncate mt-1" title={file.path}>{file.path}</p>
             </div>
             <button 
                onClick={onOpen}
                className="shrink-0 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 active:scale-95 transition-all"
             >
                打开
             </button>
          </div>
          <div className="flex gap-4 mt-2 text-xs text-slate-500 font-mono">
             <span>{file.size}</span>
             <span>{file.dateModified}</span>
          </div>
       </div>

       {/* Content */}
       <div className="flex-1 overflow-auto custom-scrollbar relative p-2">
          {loading ? (
             <div className="absolute inset-0 flex items-center justify-center flex-col space-y-3">
                 <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                 <span className="text-xs text-slate-500">Loading preview...</span>
             </div>
          ) : (
             <PreviewContent data={previewData} />
          )}
       </div>
    </div>
  );
};

const PreviewContent = ({ data }: { data: any }) => {
  if (!data) return (
    <div className="flex flex-col items-center justify-center h-full text-slate-500">
        <FileText size={48} className="mb-4 opacity-20" />
        <p>No preview available</p>
    </div>
  );

  switch (data.type) {
    case 'text':
      return <pre className="text-sm text-slate-300 font-mono whitespace-pre-wrap p-2 break-words">{data.content}</pre>;
    case 'code':
      return <CodeViewer content={data.content} language={data.language} />;
    case 'markdown':
      return <MarkdownViewer content={data.content} />;
    case 'docx':
      return <DocxViewer content={data.content} />;
    case 'image':
      return <div className="flex justify-center items-center min-h-full"><img src={data.url} alt="preview" className="max-w-full rounded-lg shadow-sm" /></div>;
    case 'pdf':
      return <iframe src={data.url} className="w-full h-full rounded-lg bg-white min-h-[400px]" title="PDF Preview" />;
    case 'error':
      return (
        <div className="flex flex-col items-center justify-center h-full text-red-400 p-4 text-center">
           <AlertCircle size={32} className="mb-2" />
           <p className="text-sm">{data.message}</p>
        </div>
      );
    case 'unsupported':
      return (
         <div className="flex flex-col items-center justify-center h-full text-slate-500">
             <FileText size={48} className="mb-4 opacity-20" />
             <p>{data.message || '不支持预览'}</p>
         </div>
      );
    default:
      return (
         <div className="flex flex-col items-center justify-center h-full text-slate-500">
             <FileText size={48} className="mb-4 opacity-20" />
             <p>暂无预览</p>
         </div>
      );
  }
};
