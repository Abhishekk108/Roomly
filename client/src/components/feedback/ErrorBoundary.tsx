import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  title?: string
}

type State = {
  failed: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Roomly render error:', error, info)
  }

  render() {
    if (this.state.failed) {
      return (
        <section
          className="mx-auto my-12 max-w-xl rounded-lg border border-red-500/40 bg-surface p-6 text-center"
          role="alert"
        >
          <h1 className="text-xl font-semibold text-foreground">
            {this.props.title || 'Something went wrong'}
          </h1>
          <p className="mt-2 text-sm text-secondary">
            Roomly could not display this screen. Please try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            Reload
          </button>
        </section>
      )
    }

    return this.props.children
  }
}
