import { Component, ErrorInfo, ReactNode } from 'react';
import { useEffect, useState } from 'react'
import { initModules } from './modules'
import { MainLayout } from './layout/MainLayout'
import ArenaPage from './pages/ArenaPage'
import PlaceholderPage from './pages/PlaceholderPage'
import PricePage from './pages/PricePage'
import DatasetPage from './modules/dataset/DatasetPage'
import { SettingsModule } from './modules/settings/SettingsModule'
import OcrResultPage from './modules/screenshot/OcrResultPage'

// Initialize modules
initModules();

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean, error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-slate-900 text-white h-screen overflow-auto">
          <h1 className="text-xl font-bold text-red-500 mb-4">Something went wrong.</h1>
          <pre className="text-sm font-mono bg-black/30 p-4 rounded text-red-300 whitespace-pre-wrap">
            {this.state.error?.toString()}
            {this.state.error?.stack}
          </pre>
        </div>
      );
    }

    return this.props.children;
  }
}

function App() {
  const [route, setRoute] = useState(window.location.hash);

  useEffect(() => {
    console.log('Current Route:', window.location.hash);
    const handleHashChange = () => {
      console.log('Route changed to:', window.location.hash);
      setRoute(window.location.hash);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  let content;
  if (route === '#/arena') {
    content = <ArenaPage />
  } else if (route === '#/dataset' || route === '#/data') {
    content = <DatasetPage />
  } else if (route === '#/price') {
    content = <PricePage />
  } else if (route === '#/gallery') {
    content = <PlaceholderPage title="图库" />
  } else if (route.includes('settings')) {
    content = <SettingsModule />
  } else if (route === '#/ocr-result') {
    content = <OcrResultPage />
  } else {
    content = <MainLayout />
  }

  return (
    <ErrorBoundary>
      {content}
    </ErrorBoundary>
  )
}

export default App
