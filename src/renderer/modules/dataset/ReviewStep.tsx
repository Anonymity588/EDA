import React, { useState, useEffect } from 'react';
import { useDatasetStore, DatasetImage } from './useDataset';
import { Save, AlertCircle, FileArchive } from 'lucide-react';
import { TagEditor } from './TagEditor';

export const ReviewStep: React.FC = () => {
    const { images, setStep } = useDatasetStore();
    const [selectedImage, setSelectedImage] = useState<DatasetImage | null>(images[0] || null);
    const [tagContent, setTagContent] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    // Load tag when selection changes
    useEffect(() => {
        if (!selectedImage) return;
        
        const loadTag = async () => {
            try {
                // Check if we already have the content in memory? No, we read from disk.
                // Note: The file might have been updated by 'save' operation.
                const txtPath = selectedImage.path.replace(/\.[^.]+$/, '.txt');
                // @ts-ignore
                const result = await window.ipcRenderer.invoke('get-file-preview', txtPath);
                if (result.type === 'text' || result.type === 'code') {
                    setTagContent(result.content || '');
                } else {
                    setTagContent(''); // No tag or empty
                }
            } catch (e) {
                console.warn('Failed to load tag', e);
                setTagContent('');
            }
        };
        
        loadTag();
    }, [selectedImage]);

    const handleSave = async () => {
        if (!selectedImage) return;
        setIsSaving(true);
        try {
            // @ts-ignore
            await window.ipcRenderer.invoke('dataset:save-tag', selectedImage.path, tagContent);
        } catch (e) {
            console.error(e);
            alert('保存失败');
        } finally {
            setIsSaving(false);
        }
    };

    const handleExportZip = async () => {
        if (images.length === 0) return;
        
        setIsExporting(true);
        try {
            // Prepare data with renaming logic
            const exportItems = await Promise.all(images.map(async (img, index) => {
                let tags = '';
                // Read tag content
                // We assume txtPath is correct.
                // We use get-file-preview to read content.
                // Optimization: if we are exporting many files, this might be heavy on IPC.
                // But for < 100 images it's fine.
                try {
                    // @ts-ignore
                    const result = await window.ipcRenderer.invoke('get-file-preview', img.txtPath);
                    if (result.type === 'text' || result.type === 'code') {
                        tags = result.content || '';
                    }
                } catch (e) {
                    // Ignore missing tags
                }

                // 1. Get original extension
                const originalExt = img.path.slice(img.path.lastIndexOf('.'));
                
                // 2. Generate sequence number (001, 002...)
                const seqNumber = String(index + 1).padStart(3, '0');
                
                // 3. New filename
                const newImageName = `${seqNumber}${originalExt}`;

                return {
                    srcPath: img.path,
                    fileName: newImageName,
                    tags: tags
                };
            }));

            // Call Export IPC
            // @ts-ignore
            const result = await window.ipcRenderer.invoke('dataset:export-zip', exportItems);
            
            if (result && !result.canceled) {
                alert(`导出成功！已保存至 ${result.filePath}`);
            }

        } catch (e) {
            console.error('Export failed', e);
            alert('导出失败: ' + e);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="flex h-full">
            {/* Left: List */}
            <div className="w-64 border-r border-slate-800 bg-slate-900/50 flex flex-col">
                <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-400 text-sm">
                            图片列表 ({images.length})
                        </span>
                        <button 
                            onClick={handleExportZip}
                            disabled={isExporting || images.length === 0}
                            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 px-2"
                            title="Export Test Report (导出测试报告)"
                        >
                            <FileArchive size={16} />
                            <span className="text-xs">Export Report</span>
                        </button>
                    </div>
                    <button 
                        onClick={() => setStep(1)}
                        className="px-2 py-1 rounded-md bg-slate-800 text-slate-200 text-xs hover:bg-slate-700"
                    >
                        上一步
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto">
                    {images.map(img => (
                        <div 
                            key={img.path}
                            onClick={() => setSelectedImage(img)}
                            className={`p-2 flex items-center space-x-2 cursor-pointer hover:bg-slate-800 ${selectedImage?.path === img.path ? 'bg-blue-900/30 border-l-2 border-blue-500' : ''}`}
                        >
                            <img src={`file://${img.path}`} className="w-10 h-10 object-cover rounded bg-black" />
                            <span className="text-sm truncate flex-1">{img.name}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Center: Preview */}
            <div className="flex-1 bg-black/40 flex items-center justify-center p-4 overflow-hidden relative">
                {selectedImage ? (
                    <img 
                        src={`file://${selectedImage.path}`} 
                        className="max-w-full max-h-full object-contain shadow-2xl" 
                    />
                ) : (
                    <div className="text-slate-600 flex flex-col items-center">
                        <AlertCircle size={48} className="mb-2" />
                        <p>未选择图片</p>
                    </div>
                )}
            </div>

            {/* Right: Editor */}
            <div className="w-80 border-l border-slate-800 bg-slate-900 flex flex-col">
                <div className="p-4 border-b border-slate-800 font-bold flex justify-between items-center">
                    <span>标签内容</span>
                    <button 
                        onClick={handleSave}
                        disabled={isSaving}
                        className="p-1.5 bg-blue-600 hover:bg-blue-500 rounded text-white disabled:opacity-50"
                        title="保存 (Ctrl+S)"
                    >
                        <Save size={16} />
                    </button>
                </div>
                <div className="flex-1 overflow-hidden">
                    <TagEditor 
                        value={tagContent}
                        onChange={(val) => setTagContent(val)}
                    />
                </div>
                {/* Trigger Word Injection (Simple placeholder) */}
                <div className="p-4 border-t border-slate-800 bg-slate-900">
                    <label className="text-xs text-slate-500 mb-1 block">触发词注入 (Trigger Word)</label>
                    <div className="flex space-x-2">
                        <input 
                            type="text" 
                            className="flex-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm" 
                            placeholder="例如: ohwx"
                        />
                        <button className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs">插入头部</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
