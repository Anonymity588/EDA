import { create } from 'zustand';

export interface CropConfig {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface DatasetImage {
    name: string;
    path: string;
    txtPath: string;
    hasTag: boolean;
    previewUrl?: string; // For display
}

export interface GlobalSettings {
    targetWidth: number;
    targetHeight: number;
    lockRatio: boolean;
    format: 'original' | 'jpg' | 'png' | 'webp';
    quality: number;
    fillColor: string;
}

interface DatasetState {
    step: number;
    images: DatasetImage[];
    cropConfigs: Map<string, CropConfig>;
    globalSettings: GlobalSettings;
    processingQueue: string[];
    isProcessing: boolean;
    folderPath: string;
    customPrompt: string;

    setStep: (step: number) => void;
    setImages: (images: DatasetImage[]) => void;
    setFolderPath: (path: string) => void;
    addImages: (newImages: DatasetImage[]) => void;
    removeImage: (path: string) => void;
    updateCropConfig: (imagePath: string, config: CropConfig) => void;
    updateGlobalSettings: (settings: Partial<GlobalSettings>) => void;
    addToQueue: (imagePath: string) => void;
    removeFromQueue: (imagePath: string) => void;
    setIsProcessing: (isProcessing: boolean) => void;
    setCustomPrompt: (prompt: string) => void;
}

export const useDatasetStore = create<DatasetState>((set) => ({
    step: 0,
    images: [],
    cropConfigs: new Map(),
    globalSettings: {
        targetWidth: 512,
        targetHeight: 512,
        lockRatio: true,
        format: 'jpg',
        quality: 90,
        fillColor: '#000000'
    },
    processingQueue: [],
    isProcessing: false,
    folderPath: '',
    customPrompt: 'Describe this image in detailed Danbooru-style English tags, separated by commas. Focus on subject, clothing, pose, background, style, lighting. Output only tags.',

    setStep: (step) => set({ step }),
    setImages: (images) => set({ images }),
    setFolderPath: (path) => set({ folderPath: path }),
    addImages: (newImages) => set((state) => {
        // Filter duplicates
        const existingPaths = new Set(state.images.map(i => i.path));
        const uniqueNew = newImages.filter(i => !existingPaths.has(i.path));
        return { images: [...state.images, ...uniqueNew] };
    }),
    removeImage: (path) => set((state) => ({
        images: state.images.filter(i => i.path !== path),
        cropConfigs: (() => {
            const newConfigs = new Map(state.cropConfigs);
            newConfigs.delete(path);
            return newConfigs;
        })()
    })),
    updateCropConfig: (imagePath, config) => set((state) => {
        const newConfigs = new Map(state.cropConfigs);
        newConfigs.set(imagePath, config);
        return { cropConfigs: newConfigs };
    }),
    updateGlobalSettings: (settings) => set((state) => ({
        globalSettings: { ...state.globalSettings, ...settings }
    })),
    addToQueue: (imagePath) => set((state) => ({ processingQueue: [...state.processingQueue, imagePath] })),
    removeFromQueue: (imagePath) => set((state) => ({ processingQueue: state.processingQueue.filter(p => p !== imagePath) })),
    setIsProcessing: (isProcessing) => set({ isProcessing }),
    setCustomPrompt: (prompt) => set({ customPrompt: prompt }),
}));
