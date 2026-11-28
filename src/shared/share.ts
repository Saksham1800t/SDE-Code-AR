/**
 * What is shown when a client's link is shared in a chat. The server puts it into the
 * page, and the page editor previews it, so both must say the same.
 */
import type { Design } from './design'

export const SHARE_TEXT = 'See it in augmented reality on your Android phone.'
/** The size chat apps expect of the picture. */
export const SHARE_PICTURE = { width: 1200, height: 630 }

export const shareWords = (name: string, design: Design) => ({
  title: design.shareTitle ?? design.displayName ?? name,
  description: design.shareText ?? SHARE_TEXT,
})
