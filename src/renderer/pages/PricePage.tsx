import React, { useState, useMemo } from 'react';
import { Search, Filter, DollarSign, ExternalLink, ArrowUpDown } from 'lucide-react';
import { getAllPrices, parsePrice, ModelPriceInfo } from '../lib/priceUtils';

const PricePage: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [sortConfig, setSortConfig] = useState<{ key: keyof ModelPriceInfo | 'price_in' | 'price_out'; direction: 'asc' | 'desc' } | null>(null);

    const allData = useMemo(() => getAllPrices(), []);
    
    // Extract unique types for filter
    const types = useMemo(() => {
        const t = new Set(allData.map(d => d.类型).filter(Boolean));
        return ['ALL', ...Array.from(t)];
    }, [allData]);

    const filteredData = useMemo(() => {
        let data = [...allData];

        // Filter by Type
        if (typeFilter !== 'ALL') {
            data = data.filter(item => item.类型 === typeFilter);
        }

        // Filter by Search
        if (searchTerm) {
            const lowerTerm = searchTerm.toLowerCase();
            data = data.filter(item => 
                (item.模型名称?.toLowerCase().includes(lowerTerm)) ||
                (item.具体版本名?.toLowerCase().includes(lowerTerm)) ||
                (item.类型?.toLowerCase().includes(lowerTerm))
            );
        }

        // Sort
        if (sortConfig) {
            data.sort((a, b) => {
                let aValue: any = '';
                let bValue: any = '';

                if (sortConfig.key === 'price_in') {
                    aValue = parsePrice(a.api输入价格);
                    bValue = parsePrice(b.api输入价格);
                } else if (sortConfig.key === 'price_out') {
                    aValue = parsePrice(a.api输出价格);
                    bValue = parsePrice(b.api输出价格);
                } else {
                    aValue = a[sortConfig.key as keyof ModelPriceInfo] || '';
                    bValue = b[sortConfig.key as keyof ModelPriceInfo] || '';
                }

                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }

        return data;
    }, [allData, searchTerm, typeFilter, sortConfig]);

    const handleSort = (key: any) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    return (
        <div className="h-screen w-screen bg-slate-950 text-slate-200 flex flex-col font-sans selection:bg-indigo-500/30 overflow-hidden">
            {/* Header */}
            <div className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur flex items-center px-6 gap-4 shrink-0 z-10 justify-between">
                <div className="flex items-center gap-2 text-indigo-400 font-bold tracking-wider">
                    <DollarSign className="w-6 h-6" />
                    <span>模型价格查询</span>
                </div>
                
                <div className="flex items-center gap-4">
                    {/* Search */}
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4 group-focus-within:text-indigo-400 transition-colors" />
                        <input 
                            type="text" 
                            placeholder="搜索模型名称/版本..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-slate-800/50 border border-slate-700 rounded-lg pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:border-indigo-500/50 w-64 transition-all"
                        />
                    </div>

                    {/* Type Filter */}
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-3.5 h-3.5" />
                        <select 
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="bg-slate-800/50 border border-slate-700 rounded-lg pl-9 pr-8 py-1.5 text-sm focus:outline-none focus:border-indigo-500/50 appearance-none cursor-pointer hover:bg-slate-800 transition-colors"
                        >
                            {types.map(t => (
                                <option key={t} value={t}>{t === 'ALL' ? '所有类型' : t}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Content Table */}
            <div className="flex-1 overflow-auto p-6 custom-scrollbar">
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/30">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-900/80 text-slate-400 font-medium uppercase tracking-wider text-xs sticky top-0 z-10 backdrop-blur-md">
                            <tr>
                                <th className="px-6 py-4 cursor-pointer hover:text-slate-200" onClick={() => handleSort('模型名称')}>
                                    <div className="flex items-center gap-1">模型名称 <ArrowUpDown size={12} /></div>
                                </th>
                                <th className="px-6 py-4 cursor-pointer hover:text-slate-200" onClick={() => handleSort('具体版本名')}>
                                    <div className="flex items-center gap-1">版本 <ArrowUpDown size={12} /></div>
                                </th>
                                <th className="px-6 py-4">类型</th>
                                <th className="px-6 py-4">计费维度</th>
                                <th className="px-6 py-4 cursor-pointer hover:text-slate-200" onClick={() => handleSort('price_in')}>
                                    <div className="flex items-center gap-1">输入价格 <ArrowUpDown size={12} /></div>
                                </th>
                                <th className="px-6 py-4 cursor-pointer hover:text-slate-200" onClick={() => handleSort('price_out')}>
                                    <div className="flex items-center gap-1">输出价格 <ArrowUpDown size={12} /></div>
                                </th>
                                <th className="px-6 py-4">来源</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {filteredData.map((item, idx) => (
                                <tr key={idx} className="hover:bg-slate-800/30 transition-colors group">
                                    <td className="px-6 py-4 font-medium text-slate-200">{item.模型名称 || '-'}</td>
                                    <td className="px-6 py-4 font-mono text-indigo-300">{item.具体版本名 || '-'}</td>
                                    <td className="px-6 py-4">
                                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-xs border border-slate-700">
                                            {item.类型}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">{item.计费单价数量}</td>
                                    <td className="px-6 py-4 font-mono text-emerald-400/80">{item.api输入价格 || '-'}</td>
                                    <td className="px-6 py-4 font-mono text-emerald-400">{item.api输出价格 || '-'}</td>
                                    <td className="px-6 py-4">
                                        {item.溯源地址 && (
                                            <a 
                                                href={item.溯源地址} 
                                                target="_blank" 
                                                rel="noreferrer"
                                                className="text-slate-500 hover:text-indigo-400 transition-colors inline-block"
                                                title="查看官网定价"
                                            >
                                                <ExternalLink size={14} />
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            
                            {filteredData.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                                        没有找到匹配的模型数据
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/50 text-xs text-slate-500 flex justify-between">
                <span>共 {filteredData.length} 个模型</span>
                <span>* 价格仅供参考，实际计费请以官方最新公告为准 (汇率估算: 1 USD ≈ 7.2 CNY)</span>
            </div>
        </div>
    );
};

export default PricePage;
