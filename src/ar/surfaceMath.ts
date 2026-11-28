import { Euler, Matrix4, Quaternion, Vector3, Vector4 } from 'three'
import {
  AR_SURFACE_GAP_M,
  AR_SURFACE_MAX_TILT_DEG,
  AR_SURFACE_MAX_WIDTH_M,
  AR_SURFACE_MIN_WIDTH_M,
  AR_SURFACE_SCREEN_HEIGHT_FRACTION,
  AR_SURFACE_SCREEN_WIDTH_FRACTION,
  AR_WINDOW_MAX_DISTANCE_M,
  AR_WINDOW_MAX_WIDTH_M,
  AR_WINDOW_MIN_DISTANCE_M,
  AR_WINDOW_MIN_WIDTH_M,
} from '../config/constants'
import type { Size } from './CoordinateMapper'
import { clamp, type WindowChange } from './windowChange'

/** The website as a rectangle in the real world. */
export interface WorldSurface {
  /** Position of its center and its orientation; the front faces local +Z. */
  matrix: Matrix4
  widthM: number
}

// Each pass refines the size for the distance to the center it implies.
const SIZING_PASSES = 8

/** How large a newly placed website should look. */
export interface Fit {
  widthFraction: number
  heightFraction: number
  maxWidthM: number
}

export const STANDARD_FIT: Fit = {
  widthFraction: AR_SURFACE_SCREEN_WIDTH_FRACTION,
  heightFraction: AR_SURFACE_SCREEN_HEIGHT_FRACTION,
  maxWidthM: AR_SURFACE_MAX_WIDTH_M,
}

/** The same fit for a window that is to look `share` times as large. */
export const scaledFit = (fit: Fit, share: number): Fit => ({
  widthFraction: fit.widthFraction * share,
  heightFraction: fit.heightFraction * share,
  maxWidthM: fit.maxWidthM * share,
})

/** The orientation of a window at `center` that faces the viewer, without roll. */
export function facing(center: Vector3, viewer: Vector3): Quaternion {
  const toViewer = viewer.clone().sub(center)
  const yaw = Math.atan2(toViewer.x, toViewer.z)
  const maxTilt = (AR_SURFACE_MAX_TILT_DEG * Math.PI) / 180
  const tilt = clamp(Math.atan2(toViewer.y, Math.hypot(toViewer.x, toViewer.z)), -maxTilt, maxTilt)
  // Lean back (about X) first, then turn toward the viewer (about Y).
  return new Quaternion().setFromEuler(new Euler(-tilt, yaw, 0, 'YXZ'))
}

/** The viewer at the moment a window is adjusted. */
export interface Viewer {
  /** Camera-to-world matrix. */
  camera: Matrix4
  projection: Matrix4
  viewport: Size
}

/**
 * Moves the window across the view and toward or away from the viewer, and resizes
 * it. A movement of so many screen pixels moves it by that much on screen.
 */
export function adjustSurface(start: WorldSurface, viewer: Viewer, change: WindowChange): WorldSurface {
  const eye = new Vector3().setFromMatrixPosition(viewer.camera)
  const right = new Vector3().setFromMatrixColumn(viewer.camera, 0)
  const up = new Vector3().setFromMatrixColumn(viewer.camera, 1)
  const forward = new Vector3().setFromMatrixColumn(viewer.camera, 2).negate()
  const center = new Vector3().setFromMatrixPosition(start.matrix)

  // projection[0] is 1 / tan(half the horizontal field of view).
  const depth = Math.max(center.clone().sub(eye).dot(forward), AR_WINDOW_MIN_DISTANCE_M)
  const metersPerPixel = (2 * depth) / viewer.projection.elements[0] / viewer.viewport.width
  center
    .addScaledVector(right, change.moveX * metersPerPixel)
    .addScaledVector(up, -change.moveY * metersPerPixel)

  const offset = center.sub(eye)
  const distance = clamp(
    offset.length() * change.distance,
    AR_WINDOW_MIN_DISTANCE_M,
    AR_WINDOW_MAX_DISTANCE_M,
  )
  const moved = offset.setLength(distance).add(eye)

  return {
    matrix: new Matrix4().compose(moved, facing(moved, eye), new Vector3(1, 1, 1)),
    widthM: clamp(start.widthM * change.size, AR_WINDOW_MIN_WIDTH_M, AR_WINDOW_MAX_WIDTH_M),
  }
}

/**
 * Stands the website just above the aimed-at spot, facing the camera, sized so
 * that it fits comfortably on screen from where the user is.
 */
export function placeAbove(
  spot: Vector3,
  cameraPosition: Vector3,
  projection: Matrix4,
  surface: Size,
  fit: Fit = STANDARD_FIT,
): WorldSurface {
  const aspect = surface.height / surface.width
  const center = spot.clone()
  let widthM = AR_SURFACE_MIN_WIDTH_M
  for (let pass = 0; pass < SIZING_PASSES; pass += 1) {
    center.y = spot.y + AR_SURFACE_GAP_M + (widthM * aspect) / 2
    // projection[0] and [5] are 1 / tan(half the field of view), across and up.
    const distance = cameraPosition.distanceTo(center)
    const fitsAcross = ((2 * distance) / projection.elements[0]) * fit.widthFraction
    const fitsUp = ((2 * distance) / projection.elements[5]) * (fit.heightFraction / aspect)
    widthM = clamp(Math.min(fitsAcross, fitsUp), AR_SURFACE_MIN_WIDTH_M, fit.maxWidthM)
  }
  center.y = spot.y + AR_SURFACE_GAP_M + (widthM * aspect) / 2

  const rotation = facing(center, cameraPosition)
  return { matrix: new Matrix4().compose(center, rotation, new Vector3(1, 1, 1)), widthM }
}

/**
 * CSS `matrix3d` that draws an element of `surface` CSS pixels (positioned at the
 * viewport origin, transform-origin 0 0) where the camera sees the world surface.
 * Null when any of it is behind the camera.
 *
 * @param view world-to-camera matrix.
 */
export function surfaceTransform(
  world: WorldSurface,
  projection: Matrix4,
  view: Matrix4,
  surface: Size,
  viewport: Size,
): string | null {
  const metersPerPixel = world.widthM / surface.width
  // Element pixels (y down) to the surface's local meters (centered, y up).
  const toLocal = new Matrix4().set(
    metersPerPixel, 0, 0, -world.widthM / 2,
    0, -metersPerPixel, 0, (surface.height * metersPerPixel) / 2,
    0, 0, 1, 0,
    0, 0, 0, 1,
  )
  const toClip = projection.clone().multiply(view).multiply(world.matrix).multiply(toLocal)

  const behindCamera = [
    [0, 0],
    [surface.width, 0],
    [0, surface.height],
    [surface.width, surface.height],
  ].some(([x, y]) => new Vector4(x, y, 0, 1).applyMatrix4(toClip).w <= 0)
  if (behindCamera) return null

  // Clip space to viewport pixels, still before the perspective divide.
  const toViewport = new Matrix4().set(
    viewport.width / 2, 0, 0, viewport.width / 2,
    0, -viewport.height / 2, 0, viewport.height / 2,
    0, 0, 1, 0,
    0, 0, 0, 1,
  )
  const elements = toViewport.multiply(toClip).elements
  // Flatten depth, so the browser never clips the element against its own near plane.
  elements[2] = 0
  elements[6] = 0
  elements[10] = 1
  elements[14] = 0
  return `matrix3d(${elements.map((value) => value.toFixed(10)).join(',')})`
}
