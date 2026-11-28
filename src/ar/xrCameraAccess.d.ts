// WebXR Raw Camera Access, which @types/webxr does not include yet.
interface XRCamera {
  readonly width: number
  readonly height: number
}

interface XRView {
  readonly camera?: XRCamera
}

interface XRWebGLBinding {
  getCameraImage(camera: XRCamera): WebGLTexture | null
}
