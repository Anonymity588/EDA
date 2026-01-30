import React from 'react';

interface DocxViewerProps {
  content: string;
}

export const DocxViewer: React.FC<DocxViewerProps> = ({ content }) => {
  return (
    <div 
      className="prose prose-invert prose-sm max-w-none w-full p-4 text-slate-300 rounded-lg overflow-x-hidden"
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
};
