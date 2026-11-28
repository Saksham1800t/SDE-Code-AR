import type { Point } from '../ar/CoordinateMapper'

const INTERACTIVE = 'button, a[href], input, select, textarea, label, [data-ar-clickable]'
const HOVER_ATTRIBUTE = 'data-ar-hover'

function dispatchPointer(target: Element, type: string, at: Point | null): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerType: 'mouse',
      isPrimary: true,
      clientX: at?.x ?? 0,
      clientY: at?.y ?? 0,
    }),
  )
}

/**
 * Applies the virtual pointer to the page inside `root`, through ordinary DOM
 * events: hover while it is over a control, one click when a pinch starts.
 */
export class ClickController {
  private readonly getRoot: () => Element | null
  private hovered: HTMLElement | null = null

  constructor(getRoot: () => Element | null) {
    this.getRoot = getRoot
  }

  update(position: Point | null, pinchStarted: boolean): void {
    const target = position ? this.findTarget(position) : null
    this.setHovered(target, position)
    if (target && position && pinchStarted) {
      dispatchPointer(target, 'pointerdown', position)
      dispatchPointer(target, 'pointerup', position)
      target.click()
    }
  }

  reset(): void {
    this.setHovered(null, null)
  }

  private findTarget({ x, y }: Point): HTMLElement | null {
    const control = document.elementFromPoint(x, y)?.closest<HTMLElement>(INTERACTIVE)
    if (!control || !this.getRoot()?.contains(control)) return null
    return control.matches(':disabled') ? null : control
  }

  private setHovered(next: HTMLElement | null, at: Point | null): void {
    const previous = this.hovered
    if (previous === next) return

    if (previous) {
      previous.removeAttribute(HOVER_ATTRIBUTE)
      dispatchPointer(previous, 'pointerout', at)
    }
    if (next) {
      next.setAttribute(HOVER_ATTRIBUTE, 'true')
      dispatchPointer(next, 'pointerover', at)
    }
    this.hovered = next
  }
}
