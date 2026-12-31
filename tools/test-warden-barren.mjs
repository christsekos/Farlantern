// The warden of the barren worlds: node tools/test-warden-barren.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('barren');
// its own checks go here, see test-warden-verdant.mjs
done();
