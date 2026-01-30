import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, FlaskConical, Image as ImageIcon, Settings, DollarSign } from 'lucide-react';
import { AppCard } from './AppCard';

interface AppDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    selectedIndex: number; // For keyboard navigation
}

export const AppDrawer: React.FC<AppDrawerProps> = ({ isOpen, onClose, selectedIndex }) => {
    // Apps Configuration
    const apps = [
        {
            id: 'arena',
            icon: Swords,
            title: 'Eval Lab (评测实验室)',
            description: '大模型输出并排对比',
            shortcut: '/arena'
        },
        {
            id: 'dataset',
            icon: FlaskConical,
            title: 'Case Workbench (样本清洗站)',
            description: '数据处理与 LoRA 微调',
            shortcut: '/data'
        },
        {
            id: 'price',
            icon: DollarSign,
            title: 'Price Query (价格查询)',
            description: '全网模型价格对比与查询',
            shortcut: '/price'
        },
        {
            id: 'gallery',
            icon: ImageIcon,
            title: 'Asset Library (素材库)',
            description: '查看截图历史与置顶',
            shortcut: '/gallery'
        },
        {
            id: 'settings',
            icon: Settings,
            title: '设置',
            description: '偏好设置与 API 密钥',
            shortcut: '/set'
        }
    ];

    const handleAppClick = (appId: string) => {
        console.log(`Launching app: ${appId}`);
        // Send IPC message to open the app window
        // The main process will handle window creation/focus and hiding the launcher
        window.ipcRenderer?.send('open-app', appId);
        onClose(); // Close the drawer state in React, though the window will hide
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="overflow-hidden"
                >
                    <div className="pt-2 pb-1 px-1">
                        <div className="grid grid-cols-2 gap-2">
                            {apps.map((app, index) => (
                                <AppCard
                                    key={app.id}
                                    {...app}
                                    isActive={index === selectedIndex}
                                    onClick={() => handleAppClick(app.id)}
                                />
                            ))}
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
