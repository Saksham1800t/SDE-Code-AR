import type { ComponentType } from 'react'
import type { ExperienceDefinition } from '../config/experiences'
import { DemoShopSite } from './DemoShopSite'

/** The websites that are part of this app. */
export const SITES: Record<NonNullable<ExperienceDefinition['sitePath']>, ComponentType> = {
  '/demo-site': DemoShopSite,
}
