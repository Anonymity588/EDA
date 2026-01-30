import { BrowserWindow } from 'electron';
import { getStore } from '../store';

// Types
export interface ArenaModelConfig {
  id: string;
  name: string; // Display name
  modelId: string; // API Model ID (e.g., "Qwen/Qwen2-VL-72B-Instruct")
  provider: 'SiliconFlow';
  temperature?: number;
}

interface StreamMetrics {
  ttft: number; // ms
  totalTokens: number;
  startTime: number;
  firstTokenTime: number;
}

export class ArenaService {
  private activeControllers: Map<string, AbortController> = new Map();
  private window: BrowserWindow | null = null;

  setWindow(win: BrowserWindow) {
    this.window = win;
  }

  async startBattle(models: ArenaModelConfig[], prompt: string, systemPrompt: string = "") {
    // Cancel any existing requests
    this.stopBattle();

    // Start new battle
    models.forEach(model => {
      this.streamModel(model, prompt, systemPrompt);
    });
  }

  stopBattle() {
    this.activeControllers.forEach(controller => controller.abort());
    this.activeControllers.clear();
  }

  private async streamModel(model: ArenaModelConfig, prompt: string, systemPrompt: string) {
    const controller = new AbortController();
    this.activeControllers.set(model.id, controller);

    const store = getStore();
    const API_KEY = store ? store.get('ai.apiKey') : "";
    const BASE_URL = store ? store.get('ai.baseUrl') : "https://api.siliconflow.cn/v1";

    const metrics: StreamMetrics = {
      ttft: 0,
      totalTokens: 0,
      startTime: Date.now(),
      firstTokenTime: 0
    };

    try {
      const response = await fetch(`${BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: model.modelId,
          messages: [
            { role: "system", content: systemPrompt || "You are a helpful assistant." },
            { role: "user", content: prompt }
          ],
          stream: true,
          temperature: model.temperature || 0.7,
          max_tokens: 1024 // Safety limit
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed === 'data: [DONE]') continue;
            if (trimmed.startsWith('data: ')) {
                try {
                    const json = JSON.parse(trimmed.slice(6));
                    const content = json.choices[0]?.delta?.content || '';
                    
                    if (content) {
                        // Update TTFT
                        if (metrics.firstTokenTime === 0) {
                            metrics.firstTokenTime = Date.now();
                            metrics.ttft = metrics.firstTokenTime - metrics.startTime;
                            
                            // Send initial metrics
                            this.window?.webContents.send('arena:update', {
                                type: 'chunk',
                                modelId: model.id,
                                metrics: { ttft: metrics.ttft }
                            });
                        }

                        // Send content
                        this.window?.webContents.send('arena:update', {
                            type: 'chunk',
                            modelId: model.id,
                            content: content,
                            metrics: { totalTokens: metrics.totalTokens + 1 } // Optional live update
                        });

                        metrics.totalTokens++;
                    }
                } catch (e) {
                    console.error('JSON Parse Error:', e);
                }
            }
        }
      }
      
      // Send completion
      const totalTime = (Date.now() - metrics.startTime) / 1000;
      const tps = Math.round(metrics.totalTokens / totalTime);
      
      this.window?.webContents.send('arena:update', {
        type: 'done',
        modelId: model.id,
        metrics: {
            tps,
            totalTokens: metrics.totalTokens,
            cost: (metrics.totalTokens / 1000000) * 4, // Rough estimate
            finishReason: 'stop'
        }
      });

    } catch (error: any) {
      if (error.name === 'AbortError') return;
      
      console.error(`Model ${model.name} error:`, error);
      this.window?.webContents.send('arena:update', {
        type: 'error',
        modelId: model.id,
        error: error.message || String(error)
      });
    } finally {
      this.activeControllers.delete(model.id);
    }
  }
}

export const arenaService = new ArenaService();
