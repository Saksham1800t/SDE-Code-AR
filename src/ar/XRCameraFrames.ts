import { trackingSize, type CameraFrame, type FrameSource } from '../hand/frameSource'

const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`

// Drawn upside down, so that the rows are read back top first, as images are stored.
const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D source;
in vec2 uv;
out vec4 color;
void main() { color = texture(source, vec2(uv.x, 1.0 - uv.y)); }`

interface Request {
  resolve: (frame: CameraFrame | null) => void
  reject: (error: unknown) => void
}

interface Readback extends Request {
  fence: WebGLSync
  width: number
  height: number
  capturedMs: number
}

/**
 * Camera frames during AR. The camera texture only exists inside an XR frame, so
 * requests are served there: one frame copies the texture, scaled down, into a
 * buffer, and a later frame collects it once the GPU is done, without stalling.
 */
export class XRCameraFrames implements FrameSource {
  private readonly gl: WebGL2RenderingContext
  private readonly program: WebGLProgram
  private readonly vertexArray: WebGLVertexArrayObject
  private readonly sampler: WebGLSampler
  private readonly target: WebGLTexture
  private readonly framebuffer: WebGLFramebuffer
  private readonly buffer: WebGLBuffer
  private waiting: Request | null = null
  private readback: Readback | null = null
  // GPU storage and the pixel buffer are reused from frame to frame.
  private image: ImageData | null = null
  private closed = false

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Camera shader failed: ${gl.getProgramInfoLog(program)}`)
    }
    this.program = program
    this.vertexArray = gl.createVertexArray()
    // A sampler object, so the browser-owned camera texture is not modified.
    this.sampler = gl.createSampler()
    gl.samplerParameteri(this.sampler, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.samplerParameteri(this.sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.samplerParameteri(this.sampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.samplerParameteri(this.sampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.target = gl.createTexture()
    this.framebuffer = gl.createFramebuffer()
    this.buffer = gl.createBuffer()
  }

  capture(): Promise<CameraFrame | null> {
    if (this.closed) return Promise.resolve(null)
    return new Promise((resolve, reject) => {
      this.waiting?.resolve(null) // only the newest request is served
      this.waiting = { resolve, reject }
    })
  }

  /**
   * Call once in every XR frame. Returns true if it changed WebGL state, which the
   * renderer then has to restore.
   */
  service(binding: XRWebGLBinding, camera: XRCamera | undefined): boolean {
    if (this.closed) return false
    try {
      if (this.readback) return this.collect(this.readback)
      if (!this.waiting || !camera) return false
      this.copy(binding, camera, this.waiting)
      this.waiting = null
      return true
    } catch (error) {
      const request = this.readback ?? this.waiting
      this.readback = null
      this.waiting = null
      request?.reject(error)
      return true
    }
  }

  /** Releases GPU resources and answers any open request with "no frame". */
  close(): void {
    if (this.closed) return
    this.closed = true
    this.waiting?.resolve(null)
    this.readback?.resolve(null)
    const { gl } = this
    if (this.readback) gl.deleteSync(this.readback.fence)
    this.waiting = null
    this.readback = null
    gl.deleteProgram(this.program)
    gl.deleteVertexArray(this.vertexArray)
    gl.deleteSampler(this.sampler)
    gl.deleteTexture(this.target)
    gl.deleteFramebuffer(this.framebuffer)
    gl.deleteBuffer(this.buffer)
  }

  private copy(binding: XRWebGLBinding, camera: XRCamera, request: Request): void {
    const texture = binding.getCameraImage(camera)
    if (!texture) throw new Error('The AR camera image is unavailable')
    const { gl } = this
    const { width, height } = trackingSize(camera)

    for (const feature of [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.STENCIL_TEST]) {
      gl.disable(feature)
    }
    gl.colorMask(true, true, true, true)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer)
    if (this.image?.width !== width || this.image.height !== height) {
      this.image = new ImageData(width, height)
      gl.bindTexture(gl.TEXTURE_2D, this.target)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0)
      gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height * 4, gl.STREAM_READ)
    }

    gl.viewport(0, 0, width, height)
    gl.useProgram(this.program)
    gl.bindVertexArray(this.vertexArray)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.bindSampler(0, this.sampler)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0)

    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.bindSampler(0, null)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.bindVertexArray(null)

    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!
    gl.flush()
    this.readback = { ...request, fence, width, height, capturedMs: performance.now() }
  }

  private collect({ fence, width, height, capturedMs, resolve, reject }: Readback): boolean {
    const { gl } = this
    const status = gl.clientWaitSync(fence, 0, 0)
    if (status === gl.TIMEOUT_EXPIRED) return false
    if (status === gl.WAIT_FAILED) throw new Error('Reading the AR camera image failed')

    // Safe to overwrite: the tracker asks for the next frame only after this one.
    const image = this.image!
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, image.data)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.deleteSync(fence)
    this.readback = null
    createImageBitmap(image).then(
      (bitmap) => resolve({ image: bitmap, width, height, capturedMs }),
      reject,
    )
    return true
  }
}
