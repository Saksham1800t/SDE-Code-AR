import type { Side } from './landmarks'

/** Ignores brief left/right misjudgements, which would make the 3D hand flip. */
export class SideFilter {
  private readonly switchAfter: number
  private current: Side | null = null
  private disagreements = 0

  /** @param switchAfter results in a row that must disagree before the side changes. */
  constructor(switchAfter: number) {
    this.switchAfter = switchAfter
  }

  /** @param side the newest judgement, or null when no hand is visible. */
  apply(side: Side | null): Side | null {
    if (side === null || this.current === null || side === this.current) {
      this.current = side
      this.disagreements = 0
    } else {
      this.disagreements += 1
      if (this.disagreements >= this.switchAfter) {
        this.current = side
        this.disagreements = 0
      }
    }
    return this.current
  }
}
