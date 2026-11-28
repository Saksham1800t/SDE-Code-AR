import type { ComponentType } from 'react'
import type { ExperienceDefinition } from '../config/experiences'
import { DemoShopSite } from './DemoShopSite'

/** The local websites that experiences can present. No external pages are embedded. */
export const SITES: Record<ExperienceDefinition['sitePath'], ComponentType> = {
  '/demo-site': DemoShopSite,
}
