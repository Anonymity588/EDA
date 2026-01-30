import React, { useEffect, useState } from 'react';
import { FileText, Image as ImageIcon, Code, Folder } from 'lucide-react';
import { cn } from '../../lib/utils';
import { PreviewPanel } from '../../components/preview/PreviewPanel';

interface SearchResult {
  name: string;
  path: string;
  fullPath: string;
  size?: string;
  dateModified?: string;
  isDirectory?: boolean;
}

interface SearchModuleProps {
    query?: string;
    onQueryChange?: (newQuery: string) => void;
}

export const SearchModule: React.FC<SearchModuleProps> = ({ query = '', onQueryChange }) => {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  // Handle Keyboard Navigation
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (results.length === 0) return;

          if (e.key === 'ArrowDown') {
              e.preventDefault();
              setSelectedIndex(prev => (prev + 1) % results.length);
          } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setSelectedIndex(prev => (prev - 1 + results.length) % results.length);
          } else if (e.key === 'Enter') {
              // MainLayout might also handle Enter, but we want to open the file
              if (results[selectedIndex]) {
                  handleOpen(results[selectedIndex]);
              }
          } else if (e.key === 'Tab') {
              e.preventDefault();
              if (results[selectedIndex] && onQueryChange) {
                   // If folder, append slash? Or just set name?
                   // User asked for "Tab completion" for folder path
                   // Simple implementation: Replace query with selected item name
                   onQueryChange(results[selectedIndex].name);
              }
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [results, selectedIndex, onQueryChange]);

  // Debounce search
  useEffect(() => {
      if (!query.trim()) {
          setResults([]);
          return;
      }

      // Check if query starts with command prefix which might be passed accidentally
      if (query.startsWith('/')) return;

      const timer = setTimeout(async () => {
          setLoading(true);
          setError(null);
          try {
              const res = await window.ipcRenderer.invoke('search-query', query);
              setResults(res);
              setSelectedIndex(0);
          } catch (err: any) {
              console.error(err);
              setError(err.message || '搜索失败');
          } finally {
              setLoading(false);
          }
      }, 300); // 300ms debounce

      return () => clearTimeout(timer);
  }, [query]);

  const getIcon = (item: SearchResult) => {
      if (item.isDirectory) return <Folder size={24} className="text-yellow-500" />;
      
      const ext = item.name.split('.').pop()?.toLowerCase();
      if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg'].includes(ext || '')) return <ImageIcon size={24} className="text-purple-500" />;
      if (['ts', 'tsx', 'js', 'jsx', 'json', 'html', 'css', 'py', 'java', 'c', 'cpp'].includes(ext || '')) return <Code size={24} className="text-blue-500" />;
      return <FileText size={24} className="text-slate-400" />;
  };

  const handleOpen = async (item: SearchResult) => {
      try {
          await window.ipcRenderer.invoke('open-file', item.fullPath);
      } catch (err) {
          console.error('Failed to open:', err);
      }
  };

  return (
    <div className="flex h-full min-h-[300px] max-h-[500px]">
      {/* Result List */}
      <div className="w-1/2 border-r border-slate-100 overflow-y-auto custom-scrollbar p-2">
          {loading && <div className="text-center text-slate-400 py-8 text-sm">搜索中...</div>}
          
          {!loading && error && (
              <div className="text-center text-red-400 py-8 text-sm px-4">
                  {error.includes('Everything Service') 
                    ? '未检测到 Everything 服务。请确保已安装并运行 Everything。' 
                    : '搜索服务不可用'}
              </div>
          )}

          {!loading && !error && results.length === 0 && query && (
              <div className="text-center text-slate-400 py-8 text-sm">未找到相关文件</div>
          )}

          <div className="space-y-1">
              {results.map((item, index) => (
                  <div 
                    key={index}
                    className={cn(
                        "flex items-center p-2 rounded-lg cursor-pointer text-sm transition-colors",
                        index === selectedIndex ? "bg-blue-50 text-blue-700" : "hover:bg-slate-50 text-slate-700"
                    )}
                    onClick={() => setSelectedIndex(index)}
                    onDoubleClick={() => handleOpen(item)}
                  >
                      <div className="shrink-0 mr-3 opacity-80">
                          {getIcon(item)}
                      </div>
                      <div className="overflow-hidden flex-1">
                          <div className="font-medium truncate">{item.name}</div>
                          <div className="text-xs text-slate-400 truncate opacity-70" title={item.path}>{item.path}</div>
                      </div>
                  </div>
              ))}
          </div>
      </div>

      {/* Preview Pane */}
      <div className="w-1/2 bg-slate-50/50 p-0 overflow-hidden flex flex-col">
          <PreviewPanel 
              file={results[selectedIndex] || null} 
              onOpen={() => results[selectedIndex] && handleOpen(results[selectedIndex])}
          />
      </div>
    </div>
  );
};
