
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
}

// Helper to fetch config
export async function getConfig() {
  if (window.ipcRenderer) {
    return await window.ipcRenderer.invoke('settings:get');
  }
  // Fallback for non-electron env (dev?)
  return {
    ai: {
        apiKey: "",
        baseUrl: "https://api.siliconflow.cn/v1"
    },
    models: {
        chat: "Pro/deepseek-ai/DeepSeek-V3",
        vision: "Qwen/Qwen3-VL-32B-Instruct", // Keep 32B as per current working code, unless user changed it in store
        reasoning: "deepseek-ai/DeepSeek-R1"
    }
  };
}

export async function streamChat(
  params: {
    prompt: string,
    model?: string,
    image?: string, // Base64
    systemPrompt?: string,
    enableThinking?: boolean,
    temperature?: number
  },
  onChunk: (content: string, reasoning?: string) => void
): Promise<void> {
  const { prompt, image, systemPrompt, enableThinking, temperature } = params;
  
  // Load Config
  const config = await getConfig();
  const API_KEY = config.ai.apiKey;
  const BASE_URL = config.ai.baseUrl;

  // Determine model automatically if not specified
  let model = params.model;
  if (!model) {
    if (image) {
      model = config.models.vision;
    } else if (enableThinking) {
      model = config.models.reasoning || "deepseek-ai/DeepSeek-R1";
    } else {
      model = config.models.chat;
    }
  }

  const messages: any[] = [];
  
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }

  if (image) {
    console.log('Sending image to AI:', image.substring(0, 50) + '...');
    messages.push({
      role: "user",
      content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: image } }
      ]
    });
  } else {
    messages.push({ role: "user", content: prompt });
  }

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        stream: true,
        temperature: temperature
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`API Error Details: ${response.status} - ${errorText}`);
      throw new Error(`API Error: ${response.status} - ${errorText}`);
    }

    if (!response.body) throw new Error("No response body");

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      buffer += chunk;
      
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data: ")) continue;
        
        const jsonStr = trimmed.slice(6);
        if (jsonStr === "[DONE]") return;

        try {
          const json = JSON.parse(jsonStr);
          const delta = json.choices?.[0]?.delta;
          
          if (delta) {
            // Check for reasoning content (DeepSeek-R1)
            const reasoningContent = delta.reasoning_content;
            const content = delta.content;
            
            if (reasoningContent || content) {
              onChunk(content || '', reasoningContent || '');
            }
          }
        } catch (e) {
          console.error("Error parsing stream JSON", e);
        }
      }
    }
  } catch (error) {
    console.error("Chat failed:", error);
    onChunk(`\n[Error: ${error instanceof Error ? error.message : String(error)}]`);
  }
}

// Backward compatibility for Vision calls
export async function chatWithVision(
  prompt: string, 
  base64Image: string, 
  onChunk: (chunk: string) => void
): Promise<void> {
  return streamChat({
    prompt,
    image: base64Image,
    // model will be auto-selected from config
  }, (content) => onChunk(content));
}

export async function simpleChat(
  prompt: string, 
  model?: string,
  options?: {
    systemPrompt?: string;
    temperature?: number;
  }
): Promise<string> {
  let fullContent = '';
  await streamChat({
    prompt,
    model, // if undefined, streamChat will pick default
    enableThinking: false,
    systemPrompt: options?.systemPrompt,
    temperature: options?.temperature
  }, (content) => {
    fullContent += content;
  });
  return fullContent;
}
