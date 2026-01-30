import React from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';

export interface AppCardProps {
    id: string;
    icon: LucideIcon;
    title: string;
    description: string;
    shortcut?: string;
    onClick: () => void;
    isActive?: boolean; // For keyboard navigation
}

export const AppCard: React.FC<AppCardProps> = ({ 
    icon: Icon, 
    title, 
    description, 
    shortcut, 
    onClick,
    isActive = false
}) => {
    return (
        <motion.div 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className={`
                group relative flex flex-col p-3 rounded-xl cursor-pointer
                transition-all duration-200 border
                ${isActive 
                    ? 'bg-white/10 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.3)]' 
                    : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10'
                }
            `}
        >
            <div className="flex items-start justify-between mb-2">
                <div className={`
                    p-2 rounded-lg transition-colors
                    ${isActive ? 'bg-indigo-500/20 text-indigo-300' : 'bg-slate-800 text-slate-400 group-hover:text-slate-200'}
                `}>
                    <Icon size={20} />
                </div>
                {shortcut && (
                    <span className="text-xs font-mono text-slate-500 bg-black/20 px-1.5 py-0.5 rounded">
                        {shortcut}
                    </span>
                )}
            </div>
            
            <h3 className={`text-sm font-medium mb-0.5 ${isActive ? 'text-white' : 'text-slate-200'}`}>
                {title}
            </h3>
            <p className="text-xs text-slate-500 line-clamp-1 group-hover:text-slate-400">
                {description}
            </p>
        </motion.div>
    );
};
