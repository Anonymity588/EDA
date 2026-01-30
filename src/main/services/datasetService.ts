import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import sharp from 'sharp';
import archiver from 'archiver';
import { getStore } from '../store';

interface CropConfig {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface ResizeConfig {
    width: number;
    height: number;
}

interface ProcessTask {
    src: string;
    dest: string;
    crop?: CropConfig;
    resize?: ResizeConfig;
    format?: string;
    quality?: number;
}

interface ExportItem {
    srcPath: string;
    fileName: string;
    tags: string;
}

export const datasetService = {
    scanFolder: async (folderPath: string): Promise<{ images: any[] }> => {
        try {
            const files = await fs.readdir(folderPath);
            const imageExts = ['.png', '.jpg', '.jpeg', '.webp'];
            
            // Limit to 50 images
            const images = files
                .filter(file => imageExts.includes(path.extname(file).toLowerCase()))
                .slice(0, 50)
                .map(file => {
                    const fullPath = path.join(folderPath, file);
                    const txtPath = fullPath.replace(path.extname(file), '.txt');
                    const hasTag = fsSync.existsSync(txtPath);
                    return {
                        name: file,
                        path: fullPath,
                        txtPath,
                        hasTag
                    };
                });
            
            return { images };
        } catch (error: any) {
            console.error('Scan folder error:', error);
            throw error;
        }
    },

    scanFiles: async (filePaths: string[]): Promise<{ images: any[] }> => {
        try {
            const imageExts = ['.png', '.jpg', '.jpeg', '.webp'];
            
            const images = filePaths
                .filter(file => imageExts.includes(path.extname(file).toLowerCase()))
                .map(fullPath => {
                    const file = path.basename(fullPath);
                    const txtPath = fullPath.replace(path.extname(fullPath), '.txt');
                    const hasTag = fsSync.existsSync(txtPath);
                    return {
                        name: file,
                        path: fullPath,
                        txtPath,
                        hasTag
                    };
                });
            
            return { images };
        } catch (error: any) {
            console.error('Scan files error:', error);
            throw error;
        }
    },

    batchProcess: async (tasks: ProcessTask[]): Promise<void> => {
        // Concurrency limit of 5
        const CONCURRENCY = 5;
        const results = [];
        
        for (let i = 0; i < tasks.length; i += CONCURRENCY) {
            const chunk = tasks.slice(i, i + CONCURRENCY);
            const promises = chunk.map(async (task) => {
                try {
                    let pipeline = sharp(task.src);
                    
                    if (task.crop) {
                        pipeline = pipeline.extract({
                            left: Math.round(task.crop.x),
                            top: Math.round(task.crop.y),
                            width: Math.round(task.crop.width),
                            height: Math.round(task.crop.height)
                        });
                    }
                    
                    if (task.resize) {
                        pipeline = pipeline.resize(task.resize.width, task.resize.height);
                    }

                    if (task.format) {
                        const quality = task.quality || 90;
                        switch (task.format.toLowerCase()) {
                            case 'jpg':
                            case 'jpeg':
                                pipeline = pipeline.jpeg({ quality });
                                break;
                            case 'webp':
                                pipeline = pipeline.webp({ quality });
                                break;
                            case 'png':
                                pipeline = pipeline.png();
                                break;
                        }
                    }
                    
                    await pipeline.toFile(task.dest);
                } catch (err) {
                    console.error(`Failed to process ${task.src}:`, err);
                    throw err; // Propagate error to Promise.all
                }
            });
            
            await Promise.all(promises);
        }
    },
    
    saveTag: async (filePath: string, content: string): Promise<void> => {
        try {
             const txtPath = filePath.replace(path.extname(filePath), '.txt');
             await fs.writeFile(txtPath, content, 'utf-8');
        } catch (error: any) {
            console.error('Save tag error:', error);
            throw error;
        }
    },

    generateTags: async (filePath: string, prompt: string): Promise<string> => {
        const store = getStore();
        const API_KEY = store ? store.get('ai.apiKey') : "";
        const BASE_URL = store ? store.get('ai.baseUrl') : "https://api.siliconflow.cn/v1";
        const MODEL = "Qwen/Qwen2-VL-72B-Instruct";

        try {
            const imageBuffer = await fs.readFile(filePath);
            const base64Image = `data:image/${path.extname(filePath).substring(1)};base64,${imageBuffer.toString('base64')}`;

            const response = await fetch(`${BASE_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${API_KEY}`
                },
                body: JSON.stringify({
                    model: MODEL,
                    messages: [
                        {
                            role: "system",
                            content: prompt && prompt.trim().length > 0
                                ? prompt
                                : "Describe this image in detailed Danbooru-style English tags, separated by commas. Focus on subject, clothing, pose, background, style, lighting. Output only tags."
                        },
                        {
                            role: "user",
                            content: [
                                { type: "image_url", image_url: { url: base64Image } }
                            ]
                        }
                    ],
                    stream: false
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`AI API Error: ${response.status} - ${errorText}`);
            }

            const data = await response.json();
            const content = data.choices[0]?.message?.content || "";
            // Clean up: remove markdown code blocks if any
            return content.replace(/```/g, '').trim();

        } catch (error: any) {
            console.error('Generate tags error:', error);
            throw error;
        }
    },

    recognizeImage: async (base64Data: string, prompt?: string): Promise<string> => {
        const store = getStore();
        const API_KEY = store ? store.get('ai.apiKey') : "";
        const BASE_URL = store ? store.get('ai.baseUrl') : "https://api.siliconflow.cn/v1";
        const MODEL = "Qwen/Qwen2-VL-72B-Instruct"; // Using VL model for OCR
        const USE_MOCK = false; // Toggle this if API is consistently failing

        console.log(`[OCR] Starting recognition. Model: ${MODEL}`);
        
        if (USE_MOCK) {
            console.log('[OCR] Using Mock Mode');
            await new Promise(resolve => setTimeout(resolve, 2000));
            return "Mock OCR Result: \nThis is a simulated response because the API is disabled.\nExtracted Text: Hello World";
        }

        try {
            // Log payload size (debug only, don't log full content)
            console.log(`[OCR] Payload size: ${base64Data.length} chars`);

            // Setup AbortController for timeout (30s)
            const controller = new AbortController();
            const timeoutId = setTimeout(() => {
                console.log('[OCR] Timeout triggered');
                controller.abort();
            }, 30000);

            try {
                console.log('[OCR] Sending fetch request...');
                const response = await fetch(`${BASE_URL}/chat/completions`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${API_KEY}`
                    },
                    body: JSON.stringify({
                        model: MODEL,
                        messages: [
                            {
                                role: "system",
                                content: "You are an intelligent OCR engine specialized in structural document recovery. Your task is to extract text from the image while preserving its original logical format. Follow these rules strictly:\n1. **Tables**: If the image contains a table, output it strictly as a **Markdown Table**.\n2. **Code/JSON**: If the image contains code snippets or JSON data, preserve the indentation and syntax accurately. You may wrap them in Markdown code blocks if appropriate.\n3. **General Text**: For standard text, preserve original line breaks, paragraph structure, and list items.\n4. **Constraint**: Return **ONLY** the extracted content. Do not add any conversational filler."
                            },
                            {
                                role: "user",
                                content: [
                                    { 
                                        type: "text", 
                                        text: prompt || "Read this image structuredly." 
                                    },
                                    { 
                                        type: "image_url", 
                                        image_url: { 
                                            url: base64Data 
                                        } 
                                    }
                                ]
                            }
                        ],
                        stream: false,
                        temperature: 0.1 // Low temperature for factual OCR
                    }),
                    signal: controller.signal
                });
                
                console.log(`[OCR] Response received. Status: ${response.status}`);
                clearTimeout(timeoutId);

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error(`[OCR] API Error: ${response.status} - ${errorText}`);
                    throw new Error(`AI API Error: ${response.status} - ${errorText}`);
                }

                const data = await response.json();
                const content = data.choices[0]?.message?.content || "";
                console.log(`[OCR] Success. Result length: ${content.length}`);
                return content.replace(/```/g, '').trim();

            } catch (fetchError: any) {
                clearTimeout(timeoutId);
                console.error('[OCR] Fetch error details:', fetchError);
                if (fetchError.name === 'AbortError') {
                    throw new Error('OCR Request Timeout (15s)');
                }
                // Convert complex error objects to simple Error to ensure IPC cloning works
                throw new Error(fetchError.message || String(fetchError));
            }

        } catch (error: any) {
            console.error('[OCR] Recognize image error:', error);
            // Ensure error is clonable
            if (error instanceof Error) {
                throw new Error(error.message); // Re-create simple Error
            }
            throw new Error(String(error));
        }
    },
    
    classifyTagsAI: async (tags: string[]): Promise<Record<string, string>> => {
        const store = getStore();
        const API_KEY = store ? store.get('ai.apiKey') : "";
        const BASE_URL = store ? store.get('ai.baseUrl') : "https://api.siliconflow.cn/v1";
        const MODEL = "Pro/deepseek-ai/DeepSeek-V3";
        try {
            const response = await fetch(`${BASE_URL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${API_KEY}`
                },
                body: JSON.stringify({
                    model: MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "You are a classifier. For each input tag, classify into one of: quality, subject, attire, environment, misc. Return ONLY a compact JSON object mapping each tag to its category, using the exact lowercase tag string as provided."
                        },
                        {
                            role: "user",
                            content: tags.map(t => t.trim().toLowerCase()).join(", ")
                        }
                    ],
                    stream: false,
                    temperature: 0
                })
            });
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`AI API Error: ${response.status} - ${errorText}`);
            }
            const data = await response.json();
            let content = data.choices[0]?.message?.content || "{}";
            content = content.replace(/```json|```/g, "").trim();
            const parsed = JSON.parse(content);
            return parsed;
        } catch (error: any) {
            console.error('Classify tags error:', error);
            throw error;
        }
    },

    exportZip: async (destPath: string, items: ExportItem[]): Promise<void> => {
        return new Promise((resolve, reject) => {
            const output = fsSync.createWriteStream(destPath);
            const archive = archiver('zip', {
                zlib: { level: 9 }
            });

            output.on('close', function() {
                resolve();
            });

            output.on('end', function() {
            });

            archive.on('warning', function(err) {
                if (err.code === 'ENOENT') {
                } else {
                    reject(err);
                }
            });

            archive.on('error', function(err) {
                reject(err);
            });

            archive.pipe(output);

            for (const item of items) {
                archive.file(item.srcPath, { name: item.fileName });
                const txtFileName = item.fileName.replace(/\.[^.]+$/, '.txt');
                archive.append(item.tags || '', { name: txtFileName });
            }

            archive.finalize();
        });
    }
};
