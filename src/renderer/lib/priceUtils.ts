// Price utility functions
import pricesData from '../data/model_prices.json';

export interface ModelPriceInfo {
    模型名称: string | null;
    类型: string | null;
    具体版本名: string | null;
    模式: string | null;
    计费维度: string | null;
    计费单价数量: string | null;
    api输入价格: string | null;
    api输出价格: string | null;
    溯源地址: string | null;
}

const prices: ModelPriceInfo[] = pricesData as any;

// Fallback prices for common models if not found or empty in JSON (CNY per 1M tokens)
// Key: normalized simple ID (lowercase)
const FALLBACK_PRICES: Record<string, { input: number, output: number }> = {
    'deepseek-v3': { input: 2, output: 8 },
    'deepseek-r1': { input: 4, output: 16 },
    'qwen2-vl-72b': { input: 2, output: 8 },
    'qwen2.5-72b': { input: 2, output: 8 },
    'llama-3-70b': { input: 4, output: 16 },
    'gemma-2-27b': { input: 1, output: 2 }
};

/**
 * Parse a price string like "$15.00" or "¥0.10" into a number (CNY).
 * Assumes 1 USD = 7.2 CNY for simplicity if conversion needed.
 */
export const parsePrice = (priceStr: string | null): number => {
    if (!priceStr) return 0;
    
    // Simple cleaning
    const cleanStr = priceStr.trim().replace(/,/g, '');
    if (cleanStr === '-' || cleanStr === '') return 0;
    
    // Check currency
    let isUSD = cleanStr.includes('$');
    // let isCNY = cleanStr.includes('¥') || cleanStr.includes('￥');
    
    // Extract number
    const match = cleanStr.match(/(\d+\.?\d*)/);
    if (!match) return 0;
    
    let val = parseFloat(match[1]);
    
    if (isUSD) {
        return val * 7.2; // Approximate exchange rate
    }
    
    return val;
};

/**
 * Check if a price info object has valid prices
 */
const hasValidPrice = (p: ModelPriceInfo): boolean => {
    const inPrice = parsePrice(p.api输入价格);
    const outPrice = parsePrice(p.api输出价格);
    return inPrice > 0 || outPrice > 0;
};

/**
 * Find price info for a given model ID (e.g. "deepseek-ai/DeepSeek-V3")
 * Prioritizes entries with valid prices.
 */
export const findModelPrice = (modelId: string): ModelPriceInfo | undefined => {
    const simpleId = modelId.split('/').pop() || modelId;
    const lowerSimpleId = simpleId.toLowerCase();

    // 1. Collect all candidates
    const candidates = prices.filter(p => {
        if (!p.具体版本名) return false;
        const name = p.具体版本名.toLowerCase();
        // Match if one contains the other
        return name === lowerSimpleId || name.includes(lowerSimpleId) || lowerSimpleId.includes(name);
    });

    if (candidates.length === 0) return undefined;

    // 2. Sort candidates
    // Priority: Has Valid Price > Exact Match > Length (more specific)
    candidates.sort((a, b) => {
        const aValid = hasValidPrice(a);
        const bValid = hasValidPrice(b);
        if (aValid && !bValid) return -1;
        if (!aValid && bValid) return 1;

        const aName = a.具体版本名?.toLowerCase() || '';
        const bName = b.具体版本名?.toLowerCase() || '';
        
        const aExact = aName === lowerSimpleId;
        const bExact = bName === lowerSimpleId;
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;

        return bName.length - aName.length; // Prefer longer/more specific matches? Or shorter? 
        // "DeepSeek-V3" (exact) vs "DeepSeek-V3.2" (longer)
        // If exact match failed, we are here.
        // Actually, "DeepSeek-V3" is contained in "DeepSeek-V3.2".
        // If user asks for V3, we probably want V3.
        // But if V3 has no price, we prefer V3.2 which has price (handled by valid check).
    });

    return candidates[0];
};

/**
 * Calculate cost for a session
 * @param modelId Model identifier
 * @param inputTokens Number of input tokens
 * @param outputTokens Number of output tokens
 * @returns Estimated cost in CNY
 */
export const calculateCost = (modelId: string, inputTokens: number, outputTokens: number): number => {
    let inputPrice = 0;
    let outputPrice = 0;
    let divisor = 1000000; // Default to 1M

    // 1. Try to find in JSON
    const info = findModelPrice(modelId);
    
    if (info) {
        // Check unit
        const unitStr = info.计费单价数量 || "";
        if (unitStr.includes("1000000") || unitStr.includes("1M")) {
            divisor = 1000000;
        } else if (unitStr.includes("1000") || unitStr.includes("1K")) {
            divisor = 1000;
        }

        inputPrice = parsePrice(info.api输入价格);
        outputPrice = parsePrice(info.api输出价格);
    }

    // 2. If prices are still 0, try fallback
    if (inputPrice === 0 && outputPrice === 0) {
        const simpleId = (modelId.split('/').pop() || modelId).toLowerCase();
        // Check fallback map keys for partial match
        const fallbackKey = Object.keys(FALLBACK_PRICES).find(k => simpleId.includes(k));
        if (fallbackKey) {
            const fallback = FALLBACK_PRICES[fallbackKey];
            inputPrice = fallback.input;
            outputPrice = fallback.output;
            divisor = 1000000; // Fallback assumes 1M
        }
    }
    
    const inputCost = (inputTokens / divisor) * inputPrice;
    const outputCost = (outputTokens / divisor) * outputPrice;
    
    return inputCost + outputCost;
};

export const getAllPrices = () => prices;
