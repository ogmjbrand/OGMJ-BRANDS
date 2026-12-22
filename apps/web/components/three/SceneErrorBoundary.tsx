'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'

interface SceneErrorBoundaryProps {
  children: ReactNode
  /** Rendered in place of the scene after it fails. Defaults to nothing. */
  fallback?: ReactNode
  onError?: (error: Error) => void
}

interface SceneErrorBoundaryState {
  hasError: boolean
}

/**
 * Contains a failure inside a decorative 3D scene (lost GPU context, shader
 * compile error, texture load failure) so it degrades to a fallback instead of
 * taking the whole page down with it.
 */
export default class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[3D scene] disabled after an error:', error.message, info.componentStack)
    this.props.onError?.(error)
  }

  render() {
    if (this.state.hasError) return this.props.fallback ?? null
    return this.props.children
  }
}
