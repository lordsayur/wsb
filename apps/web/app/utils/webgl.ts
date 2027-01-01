/** No WebGL means no 3D scene: what stands under it is the whole picture then. */
export function supportsWebGL(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') != null
  } catch {
    return false
  }
}
