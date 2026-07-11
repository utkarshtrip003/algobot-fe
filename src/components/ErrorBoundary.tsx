import { Component, type ReactNode } from "react";

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-8">
          <div className="bg-surface border border-bear/30 rounded-xl p-6 max-w-xl w-full">
            <h2 className="text-bear font-semibold mb-2">Render Error</h2>
            <p className="text-sm text-gray-300 mb-3">{this.state.error.message}</p>
            <pre className="text-xs text-muted bg-background rounded p-3 overflow-auto max-h-48">
              {this.state.error.stack}
            </pre>
            <button
              onClick={() => this.setState({ error: null })}
              className="mt-4 text-sm text-accent hover:text-accent-hover"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
