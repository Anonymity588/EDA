import React, { useEffect, useState } from 'react';
import { useDatasetStore } from './useDataset';
import { Loader2, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';

type TaggingMode = 'configure' | 'batch';

export const TaggingStep: React.FC = () => {
    const { images, setStep, customPrompt, setCustomPrompt } = useDatasetStore();
    const [currentIndex, setCurrentIndex] = useState(0);
    const [testResult, setTestResult] = useState('');
    const [isTesting, setIsTesting] = useState(false);
    const [mode, setMode] = useState<TaggingMode>('configure');
    const [processedCount, setProcessedCount] = useState(0);
    const [isComplete, setIsComplete] = useState(false);
    const [batchErrorCount, setBatchErrorCount] = useState(0);

    useEffect(() => {
        if (images.length === 0) {
            setCurrentIndex(0);
            setTestResult('');
            return;
        }
        if (currentIndex >= images.length) {
            setCurrentIndex(images.length - 1);
            setTestResult('');
        }
    }, [images.length, currentIndex]);

    const handlePrev = () => {
        if (images.length === 0) return;
        setCurrentIndex((prev) => Math.max(0, prev - 1));
        setTestResult('');
    };

    const handleNext = () => {
        if (images.length === 0) return;
        setCurrentIndex((prev) => Math.min(images.length - 1, prev + 1));
        setTestResult('');
    };

    const handleTestRun = async () => {
        if (images.length === 0 || isTesting) return;
        const image = images[currentIndex];
        if (!image) return;

        setIsTesting(true);
        setTestResult('');
        try {
            // @ts-ignore
            const tags = await window.ipcRenderer.invoke('dataset:generate-tags', image.path, customPrompt);
            if (typeof tags === 'string') {
                setTestResult(tags);
            } else if (tags && typeof tags.content === 'string') {
                setTestResult(tags.content);
            } else {
                setTestResult('AI 返回结果格式异常');
            }
        } catch (e) {
            console.error('Test run failed', e);
            setTestResult('测试调用失败，请检查网络或 API 设置。');
        } finally {
            setIsTesting(false);
        }
    };

    const handleRunBatch = async () => {
        if (images.length === 0) return;
        if (mode === 'batch') return;

        setMode('batch');
        setProcessedCount(0);
        setBatchErrorCount(0);
        setIsComplete(false);

        const total = images.length;
        const CONCURRENCY = 2;
        let nextIndex = 0;

        const worker = async () => {
            while (true) {
                const index = nextIndex++;
                if (index >= total) return;
                const image = images[index];
                try {
                    // @ts-ignore
                    const tags = await window.ipcRenderer.invoke('dataset:generate-tags', image.path, customPrompt);
                    // @ts-ignore
                    await window.ipcRenderer.invoke('dataset:save-tag', image.path, typeof tags === 'string' ? tags : String(tags));
                } catch (e) {
                    console.error('Batch tagging failed for', image.name, e);
                    setBatchErrorCount((prev) => prev + 1);
                } finally {
                    setProcessedCount((prev) => prev + 1);
                }
            }
        };

        const workers = [];
        const workerCount = Math.min(CONCURRENCY, total);
        for (let i = 0; i < workerCount; i++) {
            workers.push(worker());
        }
        await Promise.all(workers);
        setIsComplete(true);
    };

    const progress = images.length > 0 ? Math.round((processedCount / images.length) * 100) : 0;

    if (mode === 'batch') {
        return (
            <div className="relative flex flex-col items-center justify-center h-full space-y-8">
                <div className="absolute left-4 top-4">
                    <button
                        onClick={() => setStep(0)}
                        disabled={!isComplete}
                        className="px-3 py-1 rounded-md bg-slate-800 text-slate-200 text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700"
                    >
                        ← 上一步
                    </button>
                </div>
                <div className="text-center space-y-2">
                    <h2 className="text-2xl font-bold text-white">
                        {isComplete ? '自动打标完成' : 'AI 批量打标进行中...'}
                    </h2>
                    <p className="text-slate-400">
                        正在处理 {processedCount} / {images.length} 张图片
                    </p>
                    {batchErrorCount > 0 && (
                        <p className="text-xs text-red-400">
                            其中 {batchErrorCount} 张打标失败，建议在下一步检查。
                        </p>
                    )}
                </div>
                <div className="w-96 bg-slate-800 rounded-full h-4 overflow-hidden">
                    <div
                        className="bg-blue-500 h-full transition-all duration-500 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                {isComplete ? (
                    <button
                        onClick={() => setStep(2)}
                        className="px-8 py-3 bg-green-600 hover:bg-green-500 text-white rounded-xl font-bold flex items-center space-x-2 transition-all"
                        id="finish-tagging-btn"
                    >
                        <CheckCircle size={20} />
                        <span>前往审查</span>
                    </button>
                ) : (
                    <div className="flex items-center space-x-2 text-blue-400 animate-pulse">
                        <Loader2 className="animate-spin" />
                        <span>正在使用视觉模型分析图片...</span>
                    </div>
                )}
            </div>
        );
    }

    const currentImage = images[currentIndex];

    return (
        <div className="flex h-full">
            <div className="flex-1 flex flex-col bg-slate-900 border-r border-slate-800">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => setStep(0)}
                            className="px-3 py-1 rounded-md bg-slate-800 text-slate-200 text-xs hover:bg-slate-700"
                        >
                            ← 上一步
                        </button>
                        <div className="flex items-center space-x-2">
                        <button
                            onClick={handlePrev}
                            disabled={images.length === 0 || currentIndex === 0}
                            className="px-2 py-1 rounded-md bg-slate-800 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <button
                            onClick={handleNext}
                            disabled={images.length === 0 || currentIndex === images.length - 1}
                            className="px-2 py-1 rounded-md bg-slate-800 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700"
                        >
                            <ChevronRight size={16} />
                        </button>
                        <span className="text-xs text-slate-400">
                            {images.length === 0 ? '暂无图片' : `当前第 ${currentIndex + 1} / ${images.length} 张`}
                        </span>
                        </div>
                    </div>
                    {currentImage && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">
                            {currentImage.name}
                        </div>
                    )}
                </div>
                <div className="flex-1 flex flex-col items-center justify-center px-6 py-4 space-y-4">
                    <div className="w-full max-w-xl aspect-video bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden border border-slate-800">
                        {currentImage ? (
                            <img
                                src={`file:///${currentImage.path.replace(/\\/g, '/')}`}
                                alt={currentImage.name}
                                className="max-h-full max-w-full object-contain"
                            />
                        ) : (
                            <span className="text-slate-600 text-sm">
                                请先在上一步添加图片后，再进行打标调试。
                            </span>
                        )}
                    </div>
                    <div className="w-full max-w-xl space-y-3">
                        <button
                            onClick={handleTestRun}
                            disabled={!currentImage || isTesting}
                            className="w-full flex items-center justify-center space-x-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium text-white"
                        >
                            {isTesting ? <Loader2 size={16} className="animate-spin" /> : null}
                            <span>🧪 测试当前图片</span>
                        </button>
                        <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 h-32 overflow-y-auto text-xs text-slate-200">
                            {testResult
                                ? testResult
                                : '点击上方按钮，对当前图片进行一次测试打标，结果将显示在这里。'}
                        </div>
                    </div>
                </div>
            </div>
            <div className="w-96 bg-slate-950 flex flex-col">
                <div className="px-4 py-3 border-b border-slate-800">
                    <h2 className="text-sm font-semibold text-slate-100">打标策略 Tagging Strategy</h2>
                    <p className="text-[11px] text-slate-500 mt-1">
                        在批量处理前，先用单图调试 Prompt，确保标签风格符合预期。
                    </p>
                </div>
                <div className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
                    <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-400">
                            系统提示 / 指令
                        </label>
                        <textarea
                            className="w-full h-36 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 resize-none focus:outline-none focus:border-blue-500"
                            value={customPrompt}
                            onChange={(e) => setCustomPrompt(e.target.value)}
                            placeholder="Describe this image in Danbooru-style tags..."
                        />
                        <div className="flex justify-between text-[10px] text-slate-500">
                            <span>通过调整指令，让模型更关注你关心的要素（如头发颜色、背景环境）。</span>
                            <span>{customPrompt.length} 字符</span>
                        </div>
                    </div>
                </div>
                <div className="px-4 py-4 border-t border-slate-800 space-y-2">
                    <p className="text-xs text-slate-400">
                        {images.length === 0
                            ? '暂无图片可批量打标。'
                            : `已准备 ${images.length} 张图片，使用当前策略进行批量打标。`}
                    </p>
                    <button
                        onClick={handleRunBatch}
                        disabled={images.length === 0 || isTesting}
                        className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium text-white"
                    >
                        <span>🚀 批量打标所有图片</span>
                    </button>
                </div>
            </div>
        </div>
    );
};
