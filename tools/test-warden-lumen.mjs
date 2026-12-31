// The warden of the lumen worlds: node tools/test-warden-lumen.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('lumen');
// its own checks go here, see test-warden-verdant.mjs
done();
