/** Print colors are fixed municipal tokens, independent of screen color conversion. */
export const printTheme = {
  navy: [27, 54, 93],
  ink: [30, 38, 48],
  gray: [104, 112, 122],
  rule: [193, 199, 205],
  badge: [237, 239, 242],
  paper: [255, 255, 255],
} satisfies Record<string, [number, number, number]>;
