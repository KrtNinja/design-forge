import { nearestFill } from '../core/colors/scripts/color-match.js';

self.onmessage = ({ data: { fill, text, minimum } }) => {
  self.postMessage(nearestFill(fill, text, minimum));
};
