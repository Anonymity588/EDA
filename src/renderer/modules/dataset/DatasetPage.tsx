import React from 'react';
import { useDatasetStore } from './useDataset';
import { StepsBar } from './StepsBar';
import { CropStep } from './CropStep';
import { TaggingStep } from './TaggingStep';
import { ReviewStep } from './ReviewStep';

const DatasetPage: React.FC = () => {
    const { step } = useDatasetStore();

    return (
        <div className="h-screen bg-slate-950 text-white flex flex-col">
            <StepsBar />
            <div className="flex-1 overflow-hidden">
                {step === 0 && <CropStep />}
                {step === 1 && <TaggingStep />}
                {step === 2 && <ReviewStep />}
            </div>
        </div>
    );
};

export default DatasetPage;
