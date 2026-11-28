import type { Point } from '../ar/CoordinateMapper'

/** Marks an element that moves or resizes the window while pinched or touched. */
export const DRAG_ATTRIBUTE = 'data-drag'

export type DragKind = 'move' | 'resize'

/** The kind of window handle at a viewport position, if any. */
export function dragHandleAt({ x, y }: Point): DragKind | null {
  const handle = document.elementFromPoint(x, y)?.closest(`[${DRAG_ATTRIBUTE}]`)
  return (handle?.getAttribute(DRAG_ATTRIBUTE) as DragKind | undefined) ?? null
}
