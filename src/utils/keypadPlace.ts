/**
 * Where something sits on the keypad (.keypad-board), in units of one key,
 * from the top left of the keys: its top left corner, its size (1 x 1 if left
 * out) and its tilt in degrees around its centre.
 */
export interface Place {
  x: number;
  y: number;
  w?: number;
  h?: number;
  tilt?: number;
}

export const placeStyle = ({ x, y, w = 1, h = 1, tilt = 0 }: Place) => ({
  "--x": x,
  "--y": y,
  "--w": w,
  "--h": h,
  // Even 0deg makes a stacking context, which would keep a tooltip in it under
  // the keys.
  rotate: tilt ? `${tilt}deg` : undefined,
});
