import { nearestFill } from './color-match.js';

self.onmessage = ({ data: { fill, text, minimum } }) => {
  self.postMessage(nearestFill(fill, text, minimum));
};
