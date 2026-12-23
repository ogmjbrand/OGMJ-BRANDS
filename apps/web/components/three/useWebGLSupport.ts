'use client'

import { useEffect, useState } from 'react'

let cachedSupport: boolean | null = null

/**
 * Returns true when the browser can create a WebGL context, false when it
 * can't (hardware acceleration off, blocklisted GPU, some headless or
 * low-power browsers), and null until the check has run on the client.
 *
 * three.js throws when it cannot create a context, and an uncaught error in a
 * client component replaces the whole page with Next's "Application error"
 * screen, so 3D scenes must only mount when this returns true.
 */
export function detectWebGLSupport(): boolean {
  if (cachedSupport !== null) return cachedSupport
  if (typeof window === 'undefined' || typeof document === 'undefined') return false

  try {
    const canvas = document.createElement('canvas')
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null)
    cachedSupport = Boolean(gl)
    // Release the probe context so it does not count against the browser's
    // limit on live WebGL contexts.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    cachedSupport = false
  }

  return cachedSupport
}

export function useWebGLSupport(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null)

  useEffect(() => {
    setSupported(detectWebGLSupport())
  }, [])

  return supported
}
