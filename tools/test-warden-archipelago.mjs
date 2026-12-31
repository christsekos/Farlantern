// The warden of the archipelago worlds: node tools/test-warden-archipelago.mjs
import { warden } from './warden-kit.mjs';
const { done } = await warden('archipelago');
// its own checks go here, see test-warden-verdant.mjs
done();
