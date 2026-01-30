export type TagCategory = 'quality' | 'subject' | 'attire' | 'environment' | 'misc';

export const TAG_CATEGORIES: Record<string, TagCategory> = {
    'masterpiece': 'quality',
    'best quality': 'quality',
    'high quality': 'quality',
    'absurdres': 'quality',
    'highres': 'quality',
    'score_9': 'quality',
    'score_8_up': 'quality',
    'score_7_up': 'quality',
    'source_anime': 'quality',
    '1girl': 'subject',
    '1boy': 'subject',
    'solo': 'subject',
    'scenery': 'subject',
    'no humans': 'subject',
    'smile': 'subject',
    'open mouth': 'subject',
    'closed eyes': 'subject',
    'blue eyes': 'subject',
    'red eyes': 'subject',
    'brown eyes': 'subject',
    'green eyes': 'subject',
    'purple eyes': 'subject',
    'yellow eyes': 'subject',
    'pink eyes': 'subject',
    'long hair': 'subject',
    'short hair': 'subject',
    'twintails': 'subject',
    'ponytail': 'subject',
    'blonde hair': 'subject',
    'blue hair': 'subject',
    'brown hair': 'subject',
    'black hair': 'subject',
    'red hair': 'subject',
    'white hair': 'subject',
    'silver hair': 'subject',
    'grey hair': 'subject',
    'pink hair': 'subject',
    'purple hair': 'subject',
    'green hair': 'subject',
    'multicolored hair': 'subject',
    'ahoge': 'subject',
    'blush': 'subject',
    'breasts': 'subject',
    'flat chest': 'subject',
    'medium breasts': 'subject',
    'large breasts': 'subject',
    'looking at viewer': 'subject',
    'school uniform': 'attire',
    'serafuku': 'attire',
    'shirt': 'attire',
    'skirt': 'attire',
    'dress': 'attire',
    'jacket': 'attire',
    'coat': 'attire',
    'sweater': 'attire',
    'cardigan': 'attire',
    'hoodie': 'attire',
    'swimsuit': 'attire',
    'bikini': 'attire',
    'maid': 'attire',
    'kimono': 'attire',
    'yukata': 'attire',
    'hat': 'attire',
    'glasses': 'attire',
    'panties': 'attire',
    'thighhighs': 'attire',
    'pantyhose': 'attire',
    'gloves': 'attire',
    'shoes': 'attire',
    'boots': 'attire',
    'navel': 'attire',
    'outdoors': 'environment',
    'indoors': 'environment',
    'simple background': 'environment',
    'white background': 'environment',
    'sky': 'environment',
    'cloud': 'environment',
    'day': 'environment',
    'night': 'environment',
    'sunset': 'environment',
    'tree': 'environment',
    'flower': 'environment',
    'water': 'environment',
    'ocean': 'environment',
    'beach': 'environment',
    'mountain': 'environment',
    'city': 'environment',
    'street': 'environment',
    'room': 'environment',
    'bed': 'environment',
    'couch': 'environment',
    'window': 'environment',
    'light': 'environment',
    'shadow': 'environment',
};

export const TAG_TRANSLATIONS: Record<string, string> = {
    'masterpiece': '杰作',
    'best quality': '最佳质量',
    'high quality': '高质量',
    'absurdres': '超高分辨率',
    'highres': '高分辨率',
    '1girl': '1个女孩',
    '1boy': '1个男孩',
    'solo': '单人',
    'scenery': '风景',
    'no humans': '无人',
    'smile': '微笑',
    'open mouth': '张嘴',
    'closed eyes': '闭眼',
    'blue eyes': '蓝眼',
    'red eyes': '红眼',
    'long hair': '长发',
    'short hair': '短发',
    'twintails': '双马尾',
    'ponytail': '马尾',
    'blonde hair': '金发',
    'blue hair': '蓝发',
    'black hair': '黑发',
    'black suv': '黑色SUV',
    'red hair': '红发',
    'school uniform': '校服',
    'serafuku': '水手服',
    'shirt': '衬衫',
    'skirt': '裙子',
    'dress': '连衣裙',
    'swimsuit': '泳装',
    'bikini': '比基尼',
    'maid': '女仆',
    'glasses': '眼镜',
    'simple background': '简单背景',
    'white background': '白背景',
    'outdoors': '户外',
    'indoors': '室内',
    'sky': '天空',
    'cloud': '云',
    'day': '白天',
    'night': '夜晚',
    'sunset': '日落',
    'ocean': '海洋',
    'beach': '沙滩',
    'looking at viewer': '看镜头',
    'blush': '脸红',
};

export const getTagCategory = (tag: string): TagCategory => {
    const cleanTag = tag.trim().toLowerCase().replace(/_/g, ' ');
    if (TAG_CATEGORIES[cleanTag]) return TAG_CATEGORIES[cleanTag];
    if (cleanTag.includes('hair') || cleanTag.includes('eyes') || cleanTag.includes('ears') || cleanTag.includes('wings') || cleanTag.includes('horn') || cleanTag.includes('tail')) return 'subject';
    if (cleanTag.includes('dress') || cleanTag.includes('uniform') || cleanTag.includes('shirt') || cleanTag.includes('pant') || cleanTag.includes('skirt') || cleanTag.includes('shoe') || cleanTag.includes('boot') || cleanTag.includes('wear')) return 'attire';
    if (cleanTag.includes('background') || cleanTag.includes('sky') || cleanTag.includes('cloud') || cleanTag.includes('tree') || cleanTag.includes('flower') || cleanTag.includes('view') || cleanTag.includes('room')) return 'environment';
    if (cleanTag.startsWith('score_') || cleanTag.startsWith('source_')) return 'quality';
    return 'misc';
};

export const getTagTranslation = (tag: string): string => {
    const cleanTag = tag.trim().toLowerCase().replace(/_/g, ' ');
    return TAG_TRANSLATIONS[cleanTag] || tag;
};

export const CN_TO_EN_DICT: Record<string, string> = Object.entries(TAG_TRANSLATIONS).reduce((acc, [en, cn]) => {
    if (!acc[cn]) acc[cn] = en;
    return acc;
}, {} as Record<string, string>);

export const translateToCN = (en: string): string => {
    const key = en.trim().toLowerCase().replace(/_/g, ' ');
    return TAG_TRANSLATIONS[key] || en;
};

export const translateToEN = (cn: string): string => {
    const key = cn.trim();
    return CN_TO_EN_DICT[key] || cn;
};
