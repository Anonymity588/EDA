import builtInDict from '../data/tags-cn.json';
import customDict from '../data/tags-custom-cn.json';
import { simpleChat, getConfig } from './aiService';

const normalizeEn = (tag: string) => tag.trim().toLowerCase().replace(/_/g, ' ');

type TranslationMap = Record<string, string>;
type Listener = () => void;

class TagTranslatorService {
  private enToCn = new Map<string, string>();
  private cnToEn = new Map<string, string>();
  private userDict: TranslationMap = {};
  private pendingTags = new Set<string>();
  private batchTimeout: NodeJS.Timeout | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    this.init();
  }

  private async init() {
    // 1. Load Built-in
    this.applyDict(builtInDict, false);
    this.applyDict(customDict, true);

    // 2. Load User Dict from Electron Store
    try {
      if (window.ipcRenderer?.store) {
        const stored = await window.ipcRenderer.store.get('user-tags');
        if (stored) {
          this.userDict = stored;
          this.applyDict(this.userDict, true);
          this.notifyListeners();
        }
      }
    } catch (e) {
      console.error('Failed to load user tags:', e);
    }
  }

  private applyDict(dict: Record<string, string>, override = false) {
    Object.entries(dict).forEach(([en, cn]) => {
      const cleanEn = normalizeEn(en);
      if (override || !this.enToCn.has(cleanEn)) {
        this.enToCn.set(cleanEn, cn);
      }
      if (override || !this.cnToEn.has(cn)) {
        this.cnToEn.set(cn, en);
      }
    });
  }

  t(tag: string): string {
    const key = normalizeEn(tag);
    return this.enToCn.get(key) || tag;
  }

  toEn(text: string): string {
    return this.cnToEn.get(text) || text;
  }

  translateToCN(enTag: string): string {
    return this.t(enTag);
  }

  translateToEN(cnTag: string): string {
    return this.toEn(cnTag);
  }

  // --- User Manual Override ---

  async updateUserTranslation(en: string, cn: string) {
    const cleanEn = normalizeEn(en);
    const cleanCn = cn.trim();

    if (!cleanEn || !cleanCn) return;

    // 1. Update Memory
    this.enToCn.set(cleanEn, cleanCn);
    this.cnToEn.set(cleanCn, cleanEn);
    
    // 2. Update User Dict
    this.userDict[cleanEn] = cleanCn;

    // 3. Persist
    try {
      if (window.ipcRenderer?.store) {
        await window.ipcRenderer.store.set('user-tags', this.userDict);
        this.notifyListeners();
      }
    } catch (e) {
      console.error('Failed to save user translation:', e);
    }
  }

  // --- AI Fallback Logic ---

  registerUnknown(tag: string) {
    const key = normalizeEn(tag);
    if (!tag.trim()) return;
    if (this.enToCn.has(key)) return; // Already known
    if (this.pendingTags.has(key)) return; // Already pending

    this.pendingTags.add(key);
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.batchTimeout) clearTimeout(this.batchTimeout);
    this.batchTimeout = setTimeout(() => this.flushQueue(), 1000); // 1s debounce
  }

  private async flushQueue() {
    if (this.pendingTags.size === 0) return;

    const allTags = Array.from(this.pendingTags);
    this.pendingTags.clear();
    this.batchTimeout = null;

    // Chunking to avoid context limits and ensure valid JSON
    const CHUNK_SIZE = 20;
    for (let i = 0; i < allTags.length; i += CHUNK_SIZE) {
        const chunk = allTags.slice(i, i + CHUNK_SIZE);
        // Process chunks efficiently (could be parallel, but sequential is safer for rate limits)
        await this.processChunk(chunk);
    }
  }

  private async processChunk(tagsToTranslate: string[]) {
    console.log('AI Translating chunk:', tagsToTranslate);

    try {
      const systemPrompt = "You are a specialized translator for Danbooru tags. Translate English tags to concise Chinese. Output strictly valid JSON: {\"english_tag\": \"chinese_translation\"}. NO markdown, NO explanations.";
      const userPrompt = JSON.stringify(tagsToTranslate);
      
      const config = await getConfig();
      const response = await simpleChat(
        userPrompt, 
        config.models.translation, 
        { 
          temperature: 0.1,
          systemPrompt 
        }
      );

      // Robust JSON Parsing
      let cleanContent = response.trim();
      // Remove possible Markdown markers
      cleanContent = cleanContent.replace(/^```json\s*/, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
      
      // Try to find JSON object boundaries if there's extra text
      const start = cleanContent.indexOf('{');
      const end = cleanContent.lastIndexOf('}');
      
      if (start !== -1 && end !== -1) {
          cleanContent = cleanContent.substring(start, end + 1);
      }

      let result: Record<string, any>;
      try {
        result = JSON.parse(cleanContent);
      } catch (e) {
        console.warn('Tag translation failed to parse JSON:', cleanContent);
        return; // Stop processing if parse fails
      }

      // Merge results
      const newEntries: TranslationMap = {};
      Object.entries(result).forEach(([en, cn]) => {
         if (typeof cn === 'string') {
             newEntries[en] = cn;
             this.userDict[en] = cn; // Update local user dict
         }
      });

      // Apply updates
      this.applyDict(newEntries, true);
      
      // Persist
      if (window.ipcRenderer?.store) {
          await window.ipcRenderer.store.set('user-tags', this.userDict);
      }

      this.notifyListeners();

    } catch (e) {
      console.error('AI Translation chunk failed:', e);
      // Put them back in queue? Or ignore to prevent loop?
    }
  }

  // --- Event System ---
  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(l => l());
  }
}

export const tagTranslator = new TagTranslatorService();
