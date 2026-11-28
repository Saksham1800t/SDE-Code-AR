import { useEffect, useSyncExternalStore } from 'react'
import type { PointerState } from '../interaction/useVirtualPointer'
import type { Channel } from '../utils/channel'
import type { ARProvider, PlacementState } from './ARProvider'

/** Current placement state, and "pinch to place" while the surface is not placed. */
export function usePlacement(
  provider: ARProvider,
  pointerStates: Channel<PointerState>,
): PlacementState {
  const placement = useSyncExternalStore(
    (onChange) => provider.placement.subscribe(onChange),
    () => provider.placementState,
  )

  useEffect(
    () =>
      pointerStates.subscribe(({ pinchStarted }) => {
        // Ignored by the provider unless it is aimed at a spot and waiting.
        if (pinchStarted) provider.placeSurface()
      }),
    [provider, pointerStates],
  )

  return placement
}
