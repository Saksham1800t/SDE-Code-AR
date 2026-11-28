/** Minimal publish/subscribe stream for per-frame data that should bypass React state. */
export class Channel<T> {
  private readonly listeners = new Set<(value: T) => void>()

  subscribe(listener: (value: T) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  publish(value: T): void {
    this.listeners.forEach((listener) => listener(value))
  }
}
