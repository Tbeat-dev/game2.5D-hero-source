import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  public render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-dvh w-screen flex-col items-center justify-center bg-[#050a18] p-6 text-center text-[#f5f7ff]">
          <div className="w-[min(92vw,30rem)] rounded-2xl border border-rose-400/40 bg-slate-950/90 p-6 shadow-2xl">
            <h1 className="mb-2 text-lg font-bold text-rose-300">
              Không thể khởi động giao diện trò chơi
            </h1>
            <p className="mb-4 break-words text-xs leading-relaxed text-slate-300">
              {this.state.error.message || 'Đã xảy ra lỗi runtime không mong muốn.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
