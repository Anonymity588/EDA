import React from 'react';

interface PlaceholderPageProps {
    title: string;
}

const PlaceholderPage: React.FC<PlaceholderPageProps> = ({ title }) => {
    return (
        <div className="h-screen w-screen bg-slate-900 text-white flex flex-col items-center justify-center">
            <h1 className="text-4xl font-bold mb-4">{title}</h1>
            <p className="text-slate-400">功能即将上线。</p>
        </div>
    );
};

export default PlaceholderPage;
