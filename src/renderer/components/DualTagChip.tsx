import React, { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { tagTranslator } from '../services/TagTranslator';

interface DualTagChipProps {
  initialCn: string;
  initialEn: string;
  onTagChange: (en: string) => void;
  onDelete: () => void;
}

const DualTagChip: React.FC<DualTagChipProps> = ({ initialCn, initialEn, onTagChange, onDelete }) => {
  const [cnValue, setCnValue] = useState(initialCn);
  const [enValue, setEnValue] = useState(initialEn);
  const [isTranslating, setIsTranslating] = useState(false);

  // Sync effect: Check if translation is needed
  useEffect(() => {
    const checkTranslation = () => {
      const translated = tagTranslator.t(enValue);
      // If result is same as input (and it's not a number/symbol that shouldn't change), treat as unknown
      // We also check if we already have a translation in cnValue that is different
      if (translated === enValue && enValue.length > 1 && !/^\d+$/.test(enValue)) {
         // It seems unknown, register it
         tagTranslator.registerUnknown(enValue);
         setIsTranslating(true);
      } else if (translated !== enValue) {
         setCnValue(translated);
         setIsTranslating(false);
      } else {
         // It is same but maybe valid (e.g. short or number)
         setIsTranslating(false);
      }
    };

    checkTranslation();

    const unsubscribe = tagTranslator.subscribe(() => {
      checkTranslation();
    });

    return () => { unsubscribe(); };
  }, [enValue]); // Re-run when EN changes

  const handleCnBlur = () => {
    // 1. Try to find if this CN corresponds to a known EN tag
    const mappedEn = tagTranslator.toEn(cnValue);
    
    // If we found a specific EN tag (and it's not just the CN text returned back)
    // AND it is different from current EN, we switch the tag.
    if (mappedEn !== cnValue && mappedEn !== enValue) {
      setEnValue(mappedEn);
      onTagChange(mappedEn);
    } else {
      // 2. Otherwise, treat this as a manual translation update for the current EN tag
      // Only if CN is different from what we had
      if (cnValue && cnValue !== initialCn) {
          tagTranslator.updateUserTranslation(enValue, cnValue);
      }
      // We don't change the EN tag itself
      onTagChange(enValue);
    }
  };

  const handleEnBlur = () => {
    // When EN changes, we want to re-trigger the translation lookup
    const mappedCn = tagTranslator.t(enValue);
    if (mappedCn !== cnValue) {
      setCnValue(mappedCn);
    }
    onTagChange(enValue);
  };

  return (
    <div className="group flex items-center rounded-md overflow-hidden border border-slate-600 bg-slate-800">
      <div className="flex-1 min-w-0 relative">
        <input
          value={cnValue}
          onChange={(e) => setCnValue(e.target.value)}
          onBlur={handleCnBlur}
          className="w-full bg-slate-700 text-slate-200 px-2 py-1 text-xs whitespace-nowrap overflow-x-auto"
          placeholder={isTranslating ? "翻译中..." : ""}
        />
        {isTranslating && (
           <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none">
              <Loader2 size={10} className="animate-spin text-slate-400" />
           </div>
        )}
      </div>
      <div className="w-[1px] h-full bg-slate-600" />
      <div className="flex-1 min-w-0">
        <input
          value={enValue}
          onChange={(e) => setEnValue(e.target.value)}
          onBlur={handleEnBlur}
          className="w-full bg-slate-900 text-blue-300 font-mono px-2 py-1 text-xs whitespace-nowrap overflow-x-auto"
        />
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity p-1"
        title="删除"
      >
        <X size={14} />
      </button>
    </div>
  );
};

export default DualTagChip;
