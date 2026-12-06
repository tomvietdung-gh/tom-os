import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  resetKey?: string;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="os-container" style={{ paddingTop: 32 }}>
          <div className="os-card" style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center', padding: 28 }}>
            <div style={{ color: 'var(--danger-fg)', marginBottom: 10 }}>
              <AlertTriangle size={30} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>Ứng dụng tạm gặp sự cố hiển thị</h2>
            <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--muted)' }}>
              Lỗi đã được cô lập trong khung ứng dụng này để bảo vệ dữ liệu Tom’s OS của bạn.
            </p>
            {this.state.message && (
              <pre
                style={{
                  textAlign: 'left',
                  fontSize: 12,
                  padding: 10,
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  overflowX: 'auto',
                  marginBottom: 18,
                }}
              >
                {this.state.message}
              </pre>
            )}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                <RotateCcw size={14} /> Thử tải lại
              </button>
              <a href="/home" className="btn">
                Quay về Tom Hub
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
