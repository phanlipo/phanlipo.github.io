// Helper for tests of maps with tiles (assets/shared/map-tiles.js)
import { expect } from '@playwright/test';

/**
 * Waits until the map has all tiles of its view: every tile asked for is saved, and no further one was asked for since
 * the look before (the app loads a few at a time, so the first saved tile does not mean the view is complete).
 * asked = addresses collected by the test's route, saved() = number of tiles in the app's cache
 */
export async function tilesComplete(asked, saved) {
  let last = -1;
  await expect.poll(async () => {
    const n = asked.length, done = n > 0 && n === last && await saved() === n && asked.length === n;
    last = n;
    return done;
  }, { message: 'all tiles of the view saved', intervals: [250] }).toBe(true);
}
