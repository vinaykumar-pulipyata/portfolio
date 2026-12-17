// What the camera tells the finishing pass about focus: how much of the room should be out of focus right now, and how far away the
// thing in focus is. The camera rig writes it every frame (a plain object, so nothing re-renders); the pass reads it. `amount` is 0 almost
// all of the time, and the pass is then not drawn at all.
export const focusState = {
  /** 0 = everything sharp, 1 = the strongest blur (at most a few pixels). */
  amount: 0,
  /** Distance from the camera to the thing in focus, in scene units. */
  distance: 10,
}
