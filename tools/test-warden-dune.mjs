// The warden of the dune worlds: node tools/test-warden-dune.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('dune');
// its own checks go here, see test-warden-verdant.mjs
done();
