import React from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

interface CodeViewerProps {
  content: string;
  language?: string;
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ content, language = 'text' }) => {
  return (
    <SyntaxHighlighter 
      language={language} 
      style={vscDarkPlus}
      customStyle={{ margin: 0, borderRadius: '0.5rem', fontSize: '0.85rem', background: 'transparent' }}
      showLineNumbers={true}
      wrapLongLines={true}
    >
      {content}
    </SyntaxHighlighter>
  );
};
