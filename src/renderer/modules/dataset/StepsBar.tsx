import React from 'react';
import { clsx } from 'clsx';
import { Check, ChevronRight } from 'lucide-react';
import { useDatasetStore } from './useDataset';

const steps = [
    { id: 0, title: 'Focus Extraction (特征聚焦)' },
    { id: 1, title: 'Auto Analysis (自动归因)' },
    { id: 2, title: 'Case Acceptance (样本验收)' },
];

export const StepsBar: React.FC = () => {
    const { step } = useDatasetStore();

    return (
        <div className="flex items-center justify-center p-4 bg-slate-900 border-b border-slate-800">
            <div className="flex items-center space-x-4">
                {steps.map((s, index) => (
                    <React.Fragment key={s.id}>
                        <div className={clsx(
                            "flex items-center space-x-2 px-4 py-2 rounded-full transition-colors",
                            step === s.id ? "bg-blue-600/20 text-blue-400 border border-blue-500/30" :
                            step > s.id ? "bg-green-600/20 text-green-400 border border-green-500/30" :
                            "text-slate-500"
                        )}>
                            <div className={clsx(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                step === s.id ? "bg-blue-500 text-white" :
                                step > s.id ? "bg-green-500 text-white" :
                                "bg-slate-700 text-slate-400"
                            )}>
                                {step > s.id ? <Check size={14} /> : s.id + 1}
                            </div>
                            <span className="font-medium">{s.title}</span>
                        </div>
                        {index < steps.length - 1 && (
                            <ChevronRight className="text-slate-700" size={20} />
                        )}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
};
