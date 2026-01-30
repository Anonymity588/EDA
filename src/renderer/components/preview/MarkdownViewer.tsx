import React from 'react';
import Markdown from 'react-markdown';

interface MarkdownViewerProps {
  content: string;
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({ content }) => {
  return (
    <div className="prose prose-invert prose-sm max-w-none w-full p-4">
      <Markdown>{content}</Markdown>
    </div>
  );
};
