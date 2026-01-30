import React, { useState, useEffect, useCallback } from 'react';
import { Reorder } from 'framer-motion';
import { Plus, GripVertical, Sparkles } from 'lucide-react';
import { getTagCategory, TagCategory } from './tagDict';
import { tagTranslator } from '../../services/TagTranslator';
import DualTagChip from '../../components/DualTagChip';

interface TagEditorProps {
    value: string;
    onChange: (newValue: string) => void;
}

interface TagItem {
    id: string;
    text: string;
    category: TagCategory;
}

const SECTIONS: { id: TagCategory; title: string; colorClass: string; borderColor: string; icon: string }[] = [
    { id: 'quality', title: '质量与元信息', colorClass: 'bg-purple-900/20', borderColor: 'border-purple-500/30', icon: '✨' },
    { id: 'subject', title: '角色主体', colorClass: 'bg-blue-900/20', borderColor: 'border-blue-500/30', icon: '👤' },
    { id: 'attire', title: '服饰与物件', colorClass: 'bg-yellow-900/10', borderColor: 'border-yellow-500/30', icon: '👕' },
    { id: 'environment', title: '背景环境', colorClass: 'bg-green-900/20', borderColor: 'border-green-500/30', icon: '🏞️' },
    { id: 'misc', title: '其它', colorClass: 'bg-slate-800/50', borderColor: 'border-slate-700', icon: '🏷️' },
];

export const TagEditor: React.FC<TagEditorProps> = ({ value, onChange }) => {
    const [tagGroups, setTagGroups] = useState<Record<TagCategory, TagItem[]>>({
        quality: [],
        subject: [],
        attire: [],
        environment: [],
        misc: []
    });

    useEffect(() => {
        const rawTags = value.split(',').map(t => t.trim()).filter(t => t.length > 0);
        const newGroups: Record<TagCategory, TagItem[]> = {
            quality: [],
            subject: [],
            attire: [],
            environment: [],
            misc: []
        };

        rawTags.forEach(tag => {
            const category = getTagCategory(tag);
            newGroups[category].push({
                id: tag, 
                text: tag,
                category
            });
        });

        const hasChanged = (cat: TagCategory) => {
            if (newGroups[cat].length !== tagGroups[cat].length) return true;
            for (let i = 0; i < newGroups[cat].length; i++) {
                if (newGroups[cat][i].text !== tagGroups[cat][i].text) return true;
            }
            return false;
        };

        if (
            hasChanged('quality') || 
            hasChanged('subject') || 
            hasChanged('attire') || 
            hasChanged('environment') || 
            hasChanged('misc')
        ) {
            setTagGroups(newGroups);
        }

    }, [value]);

    const emitChange = useCallback((groups: Record<TagCategory, TagItem[]>) => {
        const orderedCategories: TagCategory[] = ['quality', 'subject', 'attire', 'environment', 'misc'];
        const allTags: string[] = [];
        
        orderedCategories.forEach(cat => {
            groups[cat].forEach(item => allTags.push(item.text));
        });
        
        onChange(allTags.join(', '));
    }, [onChange]);

    const handleReorder = (category: TagCategory, newOrder: TagItem[]) => {
        const newGroups = { ...tagGroups, [category]: newOrder };
        setTagGroups(newGroups);
        emitChange(newGroups);
    };

    const handleDelete = (category: TagCategory, tagText: string) => {
        const newGroups = {
            ...tagGroups,
            [category]: tagGroups[category].filter(t => t.text !== tagText)
        };
        setTagGroups(newGroups);
        emitChange(newGroups);
    };

    const handleUpdate = (category: TagCategory, oldText: string, newEn: string) => {
        const newGroups = {
            ...tagGroups,
            [category]: tagGroups[category].map(t => (t.text === oldText ? { ...t, id: newEn, text: newEn } : t))
        };
        setTagGroups(newGroups);
        emitChange(newGroups);
    };

    const handleAdd = (category: TagCategory, text: string) => {
        const cleanText = text.trim();
        if (!cleanText) return;
        const newItem: TagItem = {
            id: cleanText,
            text: cleanText,
            category
        };

        const newGroups = {
            ...tagGroups,
            [category]: [...tagGroups[category], newItem]
        };
        
        setTagGroups(newGroups);
        emitChange(newGroups);
    };

    const handleAIClassify = async () => {
        const rawTags = value.split(',').map(t => t.trim()).filter(t => t.length > 0);
        if (rawTags.length === 0) return;
        try {
            // @ts-ignore
            const result = await window.ipcRenderer.invoke('dataset:classify-tags', rawTags);
            const mapping = result || {};
            const newGroups: Record<TagCategory, TagItem[]> = {
                quality: [],
                subject: [],
                attire: [],
                environment: [],
                misc: []
            };
            rawTags.forEach(tag => {
                const cat = (mapping[tag] as TagCategory) || getTagCategory(tag);
                newGroups[cat].push({ id: tag, text: tag, category: cat });
            });
            setTagGroups(newGroups);
            emitChange(newGroups);
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="flex flex-col gap-4 p-2 overflow-y-auto h-full scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
            <div className="flex items-center justify-end">
                <button
                    onClick={handleAIClassify}
                    className="flex items-center space-x-2 px-2 py-1 text-xs bg-slate-800 hover:bg-slate-700 rounded text-slate-200 border border-slate-700"
                    title="AI 分类"
                >
                    <Sparkles size={14} />
                    <span>AI 分类</span>
                </button>
            </div>
            {SECTIONS.map(section => (
                <CategorySection 
                    key={section.id}
                    section={section}
                    items={tagGroups[section.id]}
                    onReorder={(items) => handleReorder(section.id, items)}
                    onDelete={(tag) => handleDelete(section.id, tag)}
                    onAdd={(tag) => handleAdd(section.id, tag)}
                    onUpdate={(oldText, newEn) => handleUpdate(section.id, oldText, newEn)}
                />
            ))}
        </div>
    );
};

interface CategorySectionProps {
    section: typeof SECTIONS[0];
    items: TagItem[];
    onReorder: (items: TagItem[]) => void;
    onDelete: (tag: string) => void;
    onUpdate: (oldText: string, newEn: string) => void;
    onAdd: (tag: string) => void;
}

const CategorySection: React.FC<CategorySectionProps> = ({ section, items, onReorder, onDelete, onAdd, onUpdate }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newTag, setNewTag] = useState('');

    const submitAdd = () => {
        if (newTag.trim()) {
            onAdd(newTag.trim());
            setNewTag('');
        }
        setIsAdding(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            submitAdd();
        } else if (e.key === 'Escape') {
            setIsAdding(false);
            setNewTag('');
        }
    };

    if (items.length === 0 && !isAdding) {
        return (
            <div className={`rounded-lg border ${section.borderColor} ${section.colorClass} flex flex-col`}>
                <div className="px-3 py-2 border-b border-slate-700/50 flex justify-between items-center">
                    <div className="flex items-center space-x-2 text-xs font-bold text-slate-300 select-none">
                        <span>{section.icon}</span>
                        <span>{section.title}</span>
                        <span className="opacity-50">(0)</span>
                    </div>
                    <button
                        onClick={() => setIsAdding(true)}
                        className="p-1 hover:bg-slate-700/50 rounded text-slate-400 hover:text-white transition-colors"
                    >
                        <Plus size={14} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`rounded-lg border ${section.borderColor} ${section.colorClass} flex flex-col`}>
            <div className="px-3 py-2 border-b border-slate-700/50 flex justify-between items-center">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-300 select-none">
                    <span>{section.icon}</span>
                    <span>{section.title}</span>
                    <span className="opacity-50">({items.length})</span>
                </div>
                <button 
                    onClick={() => setIsAdding(true)}
                    className="p-1 hover:bg-slate-700/50 rounded text-slate-400 hover:text-white transition-colors"
                >
                    <Plus size={14} />
                </button>
            </div>

            <Reorder.Group 
                axis="y" 
                values={items} 
                onReorder={onReorder} 
                className="p-2 space-y-1 min-h-[10px]"
            >
                {items.map((item) => (
                    <Reorder.Item 
                        key={item.id} 
                        value={item} 
                        className="group relative flex items-center bg-slate-800/80 hover:bg-slate-700/80 rounded px-2 py-1.5 border border-transparent hover:border-slate-600 transition-all select-none"
                    >
                        <GripVertical size={12} className="text-slate-600 mr-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="flex-1">
                            <DualTagChip
                                initialCn={tagTranslator.t(item.text)}
                                initialEn={item.text}
                                onTagChange={(newEn) => onUpdate(item.text, newEn)}
                                onDelete={() => onDelete(item.text)}
                            />
                        </div>
                    </Reorder.Item>
                ))}
            </Reorder.Group>

            {isAdding && (
                <div className="px-2 pb-2">
                    <input
                        autoFocus
                        type="text"
                        className="w-full bg-slate-900/80 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 focus:border-blue-500 outline-none"
                        placeholder="添加标签..."
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onBlur={submitAdd}
                        onKeyDown={handleKeyDown}
                    />
                </div>
            )}
        </div>
    );
};

// Removed unused TagItemRow component
