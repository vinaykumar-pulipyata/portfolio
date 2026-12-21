import type { Paint } from '../title/particles'

/** A still of the room as the camera first sees it at the desk (public/desk-still.jpg, 1760 x 800, in grey), made from the scene itself. */
export const DESK_STILL = '/desk-still.jpg'

/** Loads the still; it resolves to null if it cannot be loaded (the loading screen then shows no picture). */
export async function loadDeskStill() {
  const img = new Image()
  img.src = DESK_STILL
  try {
    await img.decode()
    return img
  } catch {
    return null
  }
}

/**
 * The still, drawn for the particles to form. The camera's field of view is fixed top to bottom, so the picture is scaled to the window's
 * height and centred: a narrower window shows the middle of it, exactly as the room itself would be framed.
 */
export const paintStill =
  (img: HTMLImageElement): Paint =>
  (o, { w, h }) => {
    const s = h / img.height
    const dw = img.width * s
    o.drawImage(img, (w - dw) / 2, 0, dw, h)
    return { gap: 3, shaded: true, max: 30000 }
  }
