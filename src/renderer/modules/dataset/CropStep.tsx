import React, { useRef, useState, useEffect } from 'react';
import { useDatasetStore, DatasetImage, CropConfig, GlobalSettings } from './useDataset';
import { Scissors, Image as ImageIcon, Upload, Settings, Wand2, Loader2, Trash2 } from 'lucide-react';

export const CropStep: React.FC = () => {
    const { 
        images, 
        folderPath, 
        setImages, 
        setFolderPath, 
        addImages,
        removeImage,
        updateCropConfig, 
        setStep,
        cropConfigs,
        globalSettings,
        updateGlobalSettings
    } = useDatasetStore();
    
    const [isScanning, setIsScanning] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    // Helper to scan specific files
    const scanFiles = async (filePaths: string[]) => {
        setIsScanning(true);
        try {
            // @ts-ignore
            const scanResult = await window.ipcRenderer.invoke('dataset:scan-files', filePaths);
            return scanResult.images;
        } catch (error) {
            console.error(error);
            return [];
        } finally {
            setIsScanning(false);
        }
    };

    const handleOpenFiles = async () => {
        try {
            // @ts-ignore
            const result = await window.ipcRenderer.invoke('dialog:open-files');
            if (result && !result.canceled && result.filePaths.length > 0) {
                const newImages = await scanFiles(result.filePaths);
                addImages(newImages); // Changed from setImages to addImages
                if (!folderPath && result.filePaths.length > 0) {
                    const dir = result.filePaths[0].substring(0, result.filePaths[0].lastIndexOf('\\'));
                    setFolderPath(dir);
                }
            }
        } catch (error) {
            console.error(error);
        }
    };

    const handleDragEnter = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const files = Array.from(e.dataTransfer.files);
        console.log('Dropped files:', files);

        if (files.length === 0) {
            return;
        }

        // Helper to get file path
        const getFilePath = (file: File): string => {
            // @ts-ignore
            if (window.ipcRenderer && window.ipcRenderer.getPathForFile) {
                // @ts-ignore
                return window.ipcRenderer.getPathForFile(file);
            }
            // @ts-ignore
            return file.path;
        };

        const imageFiles = files
            .map(f => getFilePath(f))
            .filter(p => p && /\.(jpg|jpeg|png|webp)$/i.test(p));
        
        console.log('Filtered image files:', imageFiles);

        if (imageFiles.length > 0) {
            const newImages = await scanFiles(imageFiles);
            console.log('Scanned images:', newImages);
            
            if (newImages.length === 0) {
                // If scanFiles returns empty but we had valid extensions, something went wrong in backend
                console.warn('Backend returned no images for valid files');
                // Fallback: create simple image objects if backend fails
                const fallbackImages = imageFiles.map((p: string) => ({
                    name: p.split('\\').pop() || 'image',
                    path: p,
                    txtPath: '',
                    hasTag: false
                }));
                addImages(fallbackImages);
                 if (!folderPath && imageFiles.length > 0) {
                    const dir = imageFiles[0].substring(0, imageFiles[0].lastIndexOf('\\'));
                    setFolderPath(dir);
                }
            } else {
                addImages(newImages);
                 if (!folderPath && imageFiles.length > 0) {
                    const dir = imageFiles[0].substring(0, imageFiles[0].lastIndexOf('\\'));
                    setFolderPath(dir);
                }
            }
        }
    };

    const handleProcess = async () => {
        if (images.length === 0) return;
        setIsProcessing(true);

        const tasks = images.map(img => {
            const config = cropConfigs.get(img.path);
            
            // Construct destination path: original_name_crop.ext
            const dir = img.path.substring(0, img.path.lastIndexOf('\\'));
            const ext = img.path.substring(img.path.lastIndexOf('.'));
            const name = img.name.replace(ext, '');
            // Determine output extension based on format setting
            let outExt = ext;
            if (globalSettings.format !== 'original') {
                outExt = '.' + globalSettings.format;
            }
            const dest = `${dir}\\processed\\${name}_crop${outExt}`;
            
            return {
                src: img.path,
                dest: dest, // NOTE: Backend needs to handle creating 'processed' directory if it doesn't exist
                // If config exists, use it. Otherwise default to center crop (handled by backend or here?)
                // Actually, backend needs specific crop coords.
                // If no config, we should probably generate a default one here or let backend handle resize only.
                // Let's assume if crop is missing, we just resize (which defaults to center crop in sharp usually)
                crop: config, 
                resize: { width: globalSettings.targetWidth, height: globalSettings.targetHeight },
                format: globalSettings.format,
                quality: globalSettings.quality
            };
        });

        // Backend currently expects a flat list of tasks. 
        // We need to ensure the backend supports creating directories if we use subfolder.
        // For safety, let's just use suffix in same folder for now as per previous implementation logic, 
        // OR rely on the fact that I should probably update backend to ensure directory exists.
        // Let's stick to simple suffix for now to avoid fs errors.
        const finalTasks = tasks.map(t => ({
            ...t,
            dest: t.src.replace(/(\.[\w\d]+)$/i, `_crop${t.dest.substring(t.dest.lastIndexOf('.'))}`)
        }));

        try {
            // @ts-ignore
            await window.ipcRenderer.invoke('dataset:batch-process', finalTasks);
            
            const newImages = images.map((img, index) => ({
                ...img,
                path: finalTasks[index].dest,
                name: finalTasks[index].dest.split('\\').pop() || img.name
            }));
            
            setImages(newImages);
            setStep(1);
        } catch (e) {
            console.error('Batch process failed', e);
            alert('批量处理失败');
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="flex h-full overflow-hidden">
            {/* Left: Image Grid */}
            <div 
                className="flex-1 bg-slate-900 relative flex flex-col"
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                {/* Drag Overlay */}
                {isDragging && (
                    <div 
                        className="absolute inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center"
                        onDragLeave={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsDragging(false);
                        }}
                        onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                        }}
                        onDrop={(e) => {
                            e.stopPropagation();
                            handleDrop(e);
                        }}
                    >
                        <div className="border-4 border-blue-500 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center text-blue-100 animate-pulse pointer-events-none">
                            <Upload size={64} className="mb-4" />
                            <span className="text-xl font-bold">释放以添加图片</span>
                        </div>
                    </div>
                )}

                {/* Toolbar inside Grid Area */}
                <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur z-10">
                     <div className="flex items-center space-x-4">
                        <button 
                            onClick={handleOpenFiles}
                            className="flex items-center space-x-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors text-sm"
                        >
                            <ImageIcon size={16} />
                            <span>添加图片</span>
                        </button>
                        <span className="text-slate-500 text-xs">
                            {isScanning ? (
                                <span className="flex items-center text-blue-400">
                                    <Loader2 className="animate-spin mr-2" size={14} />
                                    正在处理...
                                </span>
                            ) : (
                                images.length > 0 ? `${images.length} 张图片` : '请拖入图片'
                            )}
                        </span>
                    </div>
                    <div className="text-slate-500 text-xs">
                        拖动图片调整裁剪区域
                    </div>
                </div>

                {/* Grid Content */}
                <div className="flex-1 overflow-y-auto p-4">
                    {images.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4 border-2 border-dashed border-slate-800 rounded-xl">
                            <Upload size={48} className="opacity-50" />
                            <p>拖拽图片到此处，或点击左上角添加</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                            {images.map(img => (
                                <CropItem 
                                    key={img.path} 
                                    image={img} 
                                    globalSettings={globalSettings}
                                    onCropChange={(config) => updateCropConfig(img.path, config)}
                                    onDelete={() => removeImage(img.path)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Right: Settings Panel */}
            <div className="w-80 bg-slate-950 border-l border-slate-800 flex flex-col shadow-xl z-20">
                {/* Header */}
                <div className="p-4 border-b border-slate-800">
                    <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider">全局设置 (Global Settings)</h2>
                </div>

                {/* Settings Form */}
                <div className="flex-1 overflow-y-auto p-4 space-y-6">
                    {/* Size & Ratio */}
                    <div className="space-y-3">
                        <div className="flex items-center space-x-2 text-slate-400 text-xs uppercase font-bold tracking-wider">
                            <Settings size={12} />
                            <span>尺寸与比例 (Dimensions)</span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs text-slate-500">宽 (Width)</label>
                                <input 
                                    type="number" 
                                    value={globalSettings.targetWidth}
                                    onChange={(e) => updateGlobalSettings({ targetWidth: parseInt(e.target.value) || 0 })}
                                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-slate-500">高 (Height)</label>
                                <input 
                                    type="number" 
                                    value={globalSettings.targetHeight}
                                    onChange={(e) => updateGlobalSettings({ targetHeight: parseInt(e.target.value) || 0 })}
                                    className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <label className="flex items-center space-x-2 cursor-pointer group">
                            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${globalSettings.lockRatio ? 'bg-blue-600 border-blue-600' : 'border-slate-600 group-hover:border-slate-500'}`}>
                                {globalSettings.lockRatio && <div className="w-2 h-2 bg-white rounded-sm" />}
                            </div>
                            <input 
                                type="checkbox" 
                                className="hidden"
                                checked={globalSettings.lockRatio}
                                onChange={(e) => updateGlobalSettings({ lockRatio: e.target.checked })}
                            />
                            <span className="text-xs text-slate-400 group-hover:text-slate-300">锁定裁剪比例 (Lock Ratio)</span>
                        </label>
                    </div>

                    {/* Format & Quality */}
                    <div className="space-y-3">
                        <div className="flex items-center space-x-2 text-slate-400 text-xs uppercase font-bold tracking-wider">
                            <ImageIcon size={12} />
                            <span>输出格式 (Format)</span>
                        </div>
                        
                        <div className="space-y-1">
                            <label className="text-xs text-slate-500">文件格式</label>
                            <select 
                                value={globalSettings.format}
                                onChange={(e) => updateGlobalSettings({ format: e.target.value as any })}
                                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-blue-500 outline-none"
                            >
                                <option value="original">原格式 (Original)</option>
                                <option value="jpg">JPG</option>
                                <option value="png">PNG</option>
                                <option value="webp">WEBP</option>
                            </select>
                        </div>

                        {(globalSettings.format === 'jpg' || globalSettings.format === 'webp') && (
                            <div className="space-y-1">
                                <div className="flex justify-between">
                                    <label className="text-xs text-slate-500">质量 (Quality)</label>
                                    <span className="text-xs text-slate-400">{globalSettings.quality}%</span>
                                </div>
                                <input 
                                    type="range" 
                                    min="1" 
                                    max="100" 
                                    value={globalSettings.quality}
                                    onChange={(e) => updateGlobalSettings({ quality: parseInt(e.target.value) })}
                                    className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                                />
                            </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-xs text-slate-500">填充背景色 (Fill Color)</label>
                            <div className="flex items-center space-x-2">
                                <input 
                                    type="color" 
                                    value={globalSettings.fillColor}
                                    onChange={(e) => updateGlobalSettings({ fillColor: e.target.value })}
                                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-none"
                                />
                                <span className="text-xs text-slate-500 uppercase">{globalSettings.fillColor}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t border-slate-800 bg-slate-900 space-y-3">
                    <button className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors text-slate-300 text-sm border border-slate-700">
                        <Wand2 size={16} />
                        <span>自动识别主体 (Auto Detect)</span>
                    </button>
                    
                    <button 
                        onClick={handleProcess}
                        disabled={images.length === 0 || isProcessing}
                        className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors font-medium text-white shadow-lg shadow-blue-900/20"
                    >
                        {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Scissors size={18} />}
                        <span>{isProcessing ? '处理中...' : '开始处理 (Process)'}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- CropItem Component ---

interface CropItemProps {
    image: DatasetImage;
    globalSettings: GlobalSettings;
    onCropChange: (config: CropConfig) => void;
    onDelete: () => void;
}

const CropItem: React.FC<CropItemProps> = ({ image, globalSettings, onCropChange, onDelete }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [imgState, setImgState] = useState<{ width: number; height: number; left: number; top: number; scale: number } | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const dragStart = useRef({ x: 0, y: 0 });
    const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });

    // Calculate container aspect ratio (unused)

    // Initialize image position when loaded or when settings change
    // We want the image to COVER the container by default (centered)
    const initPosition = (naturalW: number, naturalH: number, containerW: number, containerH: number) => {
        // Calculate scale to cover
        // scale = max(containerW / naturalW, containerH / naturalH)
        const scaleW = containerW / naturalW;
        const scaleH = containerH / naturalH;
        const scale = Math.max(scaleW, scaleH);

        const width = naturalW * scale;
        const height = naturalH * scale;

        // Center
        const left = (containerW - width) / 2;
        const top = (containerH - height) / 2;

        setImgState({ width, height, left, top, scale });
        updateCrop(left, top, scale, naturalW, naturalH, containerW, containerH);
    };

    const updateCrop = (left: number, top: number, scale: number, naturalW: number, naturalH: number, containerW: number, containerH: number) => {
        // Convert CSS position back to original image coordinates
        // cropX = -left / scale
        // cropY = -top / scale
        // cropW = containerW / scale
        // cropH = containerH / scale
        
        const cropX = -left / scale;
        const cropY = -top / scale;
        const cropW = containerW / scale;
        const cropH = containerH / scale;

        onCropChange({
            x: Math.max(0, cropX),
            y: Math.max(0, cropY),
            width: Math.min(naturalW, cropW),
            height: Math.min(naturalH, cropH)
        });
    };

    const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
        const img = e.currentTarget;
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        setNaturalSize({ w: nw, h: nh });

        if (containerRef.current) {
            const { width: cw, height: ch } = containerRef.current.getBoundingClientRect();
            initPosition(nw, nh, cw, ch);
        }
    };

    // Re-calc when container size or settings change
    useEffect(() => {
        if (naturalSize.w > 0 && containerRef.current) {
            const { width: cw, height: ch } = containerRef.current.getBoundingClientRect();
            // We only re-init if the aspect ratio changed significantly or first load?
            // For now, re-init to center to keep it simple when settings change
            initPosition(naturalSize.w, naturalSize.h, cw, ch);
        }
    }, [globalSettings.targetWidth, globalSettings.targetHeight, naturalSize]);

    const handleMouseDown = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsDragging(true);
        dragStart.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging || !imgState || !containerRef.current) return;
        
        const dx = e.clientX - dragStart.current.x;
        const dy = e.clientY - dragStart.current.y;
        
        dragStart.current = { x: e.clientX, y: e.clientY };

        let newLeft = imgState.left + dx;
        let newTop = imgState.top + dy;

        // Constraints: Image must cover container (cannot drag edge inside)
        // newLeft must be <= 0
        // newLeft must be >= containerWidth - imgWidth
        const cw = containerRef.current.clientWidth;
        const ch = containerRef.current.clientHeight;

        if (newLeft > 0) newLeft = 0;
        if (newLeft < cw - imgState.width) newLeft = cw - imgState.width;
        
        if (newTop > 0) newTop = 0;
        if (newTop < ch - imgState.height) newTop = ch - imgState.height;

        setImgState({ ...imgState, left: newLeft, top: newTop });
        updateCrop(newLeft, newTop, imgState.scale, naturalSize.w, naturalSize.h, cw, ch);
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    return (
        <div className="relative group">
            {/* Aspect Ratio Container */}
            <div 
                ref={containerRef}
                style={{ aspectRatio: `${globalSettings.targetWidth} / ${globalSettings.targetHeight}` }}
                className="relative w-full bg-slate-800 cursor-move overflow-hidden border-2 border-slate-700 hover:border-blue-500 transition-colors"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
            >
                {/* Image Layer */}
                {imgState ? (
                    <img 
                        src={`file:///${image.path.replace(/\\/g, '/')}`}
                        alt={image.name}
                        draggable={false}
                        style={{
                            position: 'absolute',
                            left: imgState.left,
                            top: imgState.top,
                            width: imgState.width,
                            height: imgState.height,
                            maxWidth: 'none', // Allow overflowing
                            opacity: isDragging ? 0.9 : 1
                        }}
                        className="transition-opacity"
                        onError={(e) => console.error('Image load error:', e.currentTarget.src)}
                    />
                ) : (
                    // Invisible loader to get natural size
                    <img 
                        src={`file:///${image.path.replace(/\\/g, '/')}`}
                        className="opacity-0 absolute inset-0"
                        onLoad={handleLoad}
                        onError={(e) => console.error('Image load error (init):', e.currentTarget.src)}
                    />
                )}

                {/* Grid Overlay (Rule of Thirds) - Visible on Hover/Drag */}
                <div className={`absolute inset-0 pointer-events-none border-2 border-white/20 transition-opacity duration-200 ${isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                    <div className="absolute top-1/3 left-0 right-0 h-px bg-white/20"></div>
                    <div className="absolute top-2/3 left-0 right-0 h-px bg-white/20"></div>
                    <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/20"></div>
                    <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/20"></div>
                </div>
            </div>

            {/* Delete Button (Floating) */}
            <button 
                onClick={(e) => {
                    e.stopPropagation();
                    onDelete();
                }}
                className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-10 hover:bg-red-600"
                title="删除"
            >
                <Trash2 size={12} />
            </button>
        </div>
    );
};
