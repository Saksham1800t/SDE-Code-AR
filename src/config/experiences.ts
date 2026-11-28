/** Hardcoded registry of the experiences: the home one at `/`, others at `/e/:id`. */
export type ExperienceDefinition = {
  id: string
  title: string
  tagline: string
} & (
  | {
      /** A website elsewhere, shown in a frame. */
      siteUrl: string
      sitePath?: undefined
    }
  | {
      /** A website that is part of this app, and the route it also has on its own. */
      sitePath: '/demo-site'
      siteUrl?: undefined
    }
)

const DEFINITIONS: ExperienceDefinition[] = [
  {
    id: 'sde',
    title: 'SDE Code',
    tagline: 'The AI-first IDE.',
    siteUrl: 'https://sde-code-web.vercel.app/',
  },
  // Not linked from anywhere: a website of our own, for trying the gestures.
  { id: 'demo', title: 'AR Shop Demo', tagline: 'Try the hand gestures.', sitePath: '/demo-site' },
]

export const EXPERIENCES: ReadonlyMap<string, ExperienceDefinition> = new Map(
  DEFINITIONS.map((definition) => [definition.id, definition]),
)
