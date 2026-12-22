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

export interface KeyPlace extends Place {
  row: number;
  col: number;
}

// Measured from the real keypad. The columns are staggered; the matrix has no
// key at (0, 6), (2, 6) and (4, 5).
const COLUMN_TOPS = [0.37, 0.37, 0.12, 0, 0.12, 0.25];
export const KEYBOARD_LAYOUT: KeyPlace[] = [
  ...[0, 1, 2, 3].flatMap((row) =>
    COLUMN_TOPS.map((top, col) => ({
      row,
      col,
      x: col === 0 ? 0 : col + 0.5,
      y: row + top,
      w: col === 0 ? 1.5 : 1,
    }))
  ),
  { row: 1, col: 6, x: 6.5, y: 0.25, h: 2 },
  { row: 3, col: 6, x: 6.5, y: 2.25, h: 2 },
  { row: 4, col: 0, x: 0, y: 4.52 },
  { row: 4, col: 1, x: 1, y: 4.52 },
  { row: 4, col: 2, x: 2.15, y: 4.58, tilt: -10 },
  { row: 4, col: 3, x: 3.13, y: 4.38, w: 1.25, tilt: -10 },
  { row: 4, col: 4, x: 4.52, y: 4.28, w: 1.5 },
  { row: 4, col: 6, x: 6.12, y: 4.32, w: 1.38, h: 1.38 },
];
