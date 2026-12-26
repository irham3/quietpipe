/* Sizes of the rendered pictures, in CSS pixels at full scale. Must match scene/hero.py and scene/route.py. */

const YAW = (17 * Math.PI) / 180;
const TILT = (12 * Math.PI) / 180;
/** The camera looks at the tube from the side, which shortens it on screen. */
const ALONG = 100 * Math.sqrt(1 - (Math.sin(YAW) * Math.cos(TILT)) ** 2);

export const PLATE_WIDTH = 2600;
export const HERO = { height: 440, window: 1.05 * ALONG, reach: 1.75 * ALONG, frames: 40, frameWidth: 420, capsuleWidth: 360 };
export const ROUTE = { height: 380, capsuleWidth: 260 };
