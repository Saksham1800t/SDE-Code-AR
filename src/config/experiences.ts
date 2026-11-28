/** Hardcoded registry of the experiences reachable at `/e/:id`. */
export interface ExperienceDefinition {
  id: string
  title: string
  /** Route of the local website this experience presents. */
  sitePath: '/demo-site'
}

export const EXPERIENCES: ReadonlyMap<string, ExperienceDefinition> = new Map([
  ['demo', { id: 'demo', title: 'AR Shop Demo', sitePath: '/demo-site' }],
])
