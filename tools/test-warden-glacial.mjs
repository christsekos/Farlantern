// The warden of the glacial worlds: node tools/test-warden-glacial.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('glacial');
// its own checks go here, see test-warden-verdant.mjs
done();
