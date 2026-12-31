// The warden of the ember worlds: node tools/test-warden-ember.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('ember');
// its own checks go here, see test-warden-verdant.mjs
done();
