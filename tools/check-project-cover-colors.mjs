import assert from 'node:assert/strict';
import { colorProjectCards, coverTintFromPixels } from '../package/web/project-cover-colors.js';

const pixels = (...groups) => Uint8ClampedArray.from(
  groups.flatMap(([count, rgba]) => Array.from({ length: count }, () => rgba).flat()),
);
const cyan = [36, 155, 201, 255];
const violet = [104, 64, 193, 255];
const neutral = [115, 115, 115, 255];
const brightGreen = [0, 255, 0, 0];
const muted = [124, 111, 101, 255];
const cyanTint = coverTintFromPixels(pixels([100, cyan]));
const violetTint = coverTintFromPixels(pixels([100, violet]));
assert.match(cyanTint, /^hsl\(197 /);
assert.match(violetTint, /^hsl\(259 /);
assert.equal(coverTintFromPixels(pixels([30, cyan], [90, neutral], [100, brightGreen])), cyanTint);
assert.equal(coverTintFromPixels(pixels([100, neutral], [100, muted], [100, brightGreen])), '');
assert.match(coverTintFromPixels(pixels([40, [196, 72, 80, 255]], [42, [201, 86, 59, 255]])), /^hsl\((?:[0-9]|35[0-9]) /);

let drawnImage, draws = 0;
const document = {
  createElement: () => ({
    getContext: () => ({
      clearRect() {},
      drawImage(image) { drawnImage = image; draws++; },
      getImageData: () => ({ data: drawnImage.pixels }),
    }),
  }),
};
function projectCard(project, rgba, { loaded = true, broken = false } = {}) {
  let listener;
  const image = rgba && {
    ownerDocument: document,
    pixels: pixels([100, rgba]),
    complete: loaded,
    naturalWidth: loaded && !broken ? 640 : 0,
    addEventListener(event, callback) {
      assert.equal(event, 'load');
      listener = callback;
    },
  };
  const card = {
    dataset: { projectId: project.id },
    isConnected: true,
    querySelector: () => image,
    style: {
      setProperty(name, value) {
        assert.equal(name, '--project-cover-tint');
        card.tint = value;
      },
    },
    finishLoading() {
      image.complete = true;
      image.naturalWidth = 640;
      listener();
    },
  };
  return card;
}
const paint = (projects, ...cards) => colorProjectCards({ querySelectorAll: () => cards }, projects);
const selected = { id: 'sample-card', color: 'lime', cover: 'cyan cover' };
const initial = projectCard(selected, cyan, { loaded: false });
paint([selected], initial);
const fallback = initial.tint;
assert.match(fallback, /^#[0-9a-f]{6}$/);
initial.finishLoading();
assert.equal(initial.tint, cyanTint);
assert.equal(draws, 1);

const rerendered = projectCard(selected, cyan);
paint([selected], rerendered);
assert.equal(rerendered.tint, cyanTint);
assert.equal(draws, 1, 'A re-render should reuse the tint for an unchanged cover');

const slow = { ...selected, cover: 'slow cover' };
const detachedCard = projectCard(slow, cyan, { loaded: false });
paint([slow], detachedCard);
detachedCard.isConnected = false;
const revised = { ...selected, cover: 'violet cover' };
const newCard = projectCard(revised, violet);
paint([revised], newCard);
detachedCard.finishLoading();
assert.equal(newCard.tint, violetTint);
assert.equal(draws, 2, 'A detached card cannot overwrite a newer cover tint');
assert.equal(detachedCard.tint, fallback);

const withoutCover = { ...selected, cover: '' };
const withoutCoverCard = projectCard(withoutCover);
const neighbor = { id: 'another-project', color: 'lime', cover: '' };
const neighborCard = projectCard(neighbor);
paint([withoutCover, neighbor], neighborCard, withoutCoverCard);
assert.equal(withoutCoverCard.tint, fallback);
assert.notEqual(neighborCard.tint, fallback);

const brokenCover = { ...selected, cover: 'broken cover' };
const brokenCard = projectCard(brokenCover, cyan, { broken: true });
paint([brokenCover], brokenCard);
assert.equal(brokenCard.tint, fallback);
assert.equal(draws, 2);
const manual = { id: 'manual-color', color: 'violet', cover: 'neutral cover' };
const manualCard = projectCard(manual, neutral);
paint([manual], manualCard);
assert.equal(manualCard.tint, '', 'A muted cover should defer to an existing explicit project color');
console.log('PASS: cover hues, muted and broken cover fallbacks, cached re-renders, and cover replacements.');
