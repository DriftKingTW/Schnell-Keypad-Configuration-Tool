import { ICONS, TEXT, type Glyph } from "@/utils/oledFont";

export const OLED_WIDTH = 128;
export const OLED_HEIGHT = 32;

export interface OledContent {
  icon: keyof typeof ICONS;
  top: string;
  bottom: string;
}

/**
 * The lit dots of the keypad's screen, laid out like renderScreen() in the
 * firmware: an icon and two lines of text. As on the keypad, characters that
 * are not in its font (anything but ASCII) are left out.
 */
export const drawOled = ({ icon, top, bottom }: OledContent) => {
  const dots: { x: number; y: number }[] = [];
  const glyph = ([, left, up, width, rows]: Glyph, penX: number, midY: number) =>
    rows.forEach((bits, row) => {
      for (let col = 0; col < width; col++) {
        const x = penX + left + col;
        if ((bits >> (width - 1 - col)) & 1 && x < OLED_WIDTH) {
          dots.push({ x, y: midY + up + row });
        }
      }
    });
  const line = (text: string, midY: number) => {
    let x = 20;
    for (const char of text) {
      const shape = TEXT[char];
      if (!shape) continue;
      glyph(shape, x, midY);
      x += shape[0];
    }
  };
  glyph(ICONS[icon], 0, 16);
  line(top, 10);
  line(bottom, 24);
  return dots;
};
