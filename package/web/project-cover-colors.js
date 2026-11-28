const SAMPLE_WIDTH = 32;
const SAMPLE_HEIGHT = 44;
const HUE_BANDS = 24;
const BAND_WIDTH = 360 / HUE_BANDS;
const NEIGHBOR_WEIGHT = 0.55;
const MIN_COVER_CHROMA = 0.105;
const FALLBACK_TINTS = [
  '#81a8e7', '#b79be6', '#e58ca3', '#e7ae78', '#67c5c5',
  '#86b68b', '#a7a0e7', '#d9ba71', '#b0c574', '#d78db7',
];

const projectCoverTints = new Map();
let sampleContext;

function hue(red, green, blue, maximum, range) {
  let sector = (green - blue) / range;
  if (maximum === green) sector = 2 + (blue - red) / range;
  else if (maximum === blue) sector = 4 + (red - green) / range;
  return (sector * 60 + 360) % 360;
}

export function coverTintFromPixels(pixels) {
  const bands = Array.from({ length: HUE_BANDS }, () => ({ weight: 0, red: 0, green: 0, blue: 0 }));
  let visibleArea = 0;
  let colorWeight = 0;
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const red = pixels[index], green = pixels[index + 1], blue = pixels[index + 2];
    const opacity = pixels[index + 3] / 255;
    if (opacity < 0.5) continue;
    visibleArea += opacity;
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const range = maximum - minimum;
    const lightness = (maximum + minimum) / 510;
    if (range < 24 || lightness < 0.11 || lightness > 0.9) continue;
    const band = bands[Math.round(hue(red, green, blue, maximum, range) / BAND_WIDTH) % HUE_BANDS];
    // Weight both the area and strength of a color so neutral pixels contribute little.
    const weight = (range / 255) ** 2 * opacity;
    band.weight += weight;
    band.red += red * weight;
    band.green += green * weight;
    band.blue += blue * weight;
    colorWeight += weight;
  }
  if (!visibleArea || colorWeight / visibleArea < MIN_COVER_CHROMA ** 2) return '';

  // Adjacent hues reinforce one another, including reds on either side of 0°.
  let dominantIndex = 0;
  let dominantScore = 0;
  for (let index = 0; index < HUE_BANDS; index++) {
    const previous = bands[(index + HUE_BANDS - 1) % HUE_BANDS];
    const next = bands[(index + 1) % HUE_BANDS];
    const score = bands[index].weight + NEIGHBOR_WEIGHT * (previous.weight + next.weight);
    if (score > dominantScore) {
      dominantIndex = index;
      dominantScore = score;
    }
  }
  const dominant = bands[dominantIndex];
  const previous = bands[(dominantIndex + HUE_BANDS - 1) % HUE_BANDS];
  const next = bands[(dominantIndex + 1) % HUE_BANDS];
  const component = name => (dominant[name] + NEIGHBOR_WEIGHT * (previous[name] + next[name])) / dominantScore;
  const red = component('red'), green = component('green'), blue = component('blue');
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const range = maximum - minimum;
  const lightness = (maximum + minimum) / 510;
  const saturation = range / (255 * (1 - Math.abs(2 * lightness - 1)));
  return 'hsl(' + Math.round(hue(red, green, blue, maximum, range)) % 360
    + ' ' + Math.round(52 + saturation * 30) + '% ' + Math.round(52 + lightness * 23) + '%)';
}

function fallbackTint(projectId) {
  // Seed the fallback with the project ID so sorting and sync cannot reshuffle the colors.
  let hash = 2166136261;
  for (let index = 0; index < projectId.length; index++) {
    hash = Math.imul(hash ^ projectId.charCodeAt(index), 16777619);
  }
  return FALLBACK_TINTS[(hash >>> 0) % FALLBACK_TINTS.length];
}

function sampleCoverTint(image) {
  try {
    if (!sampleContext) {
      const canvas = image.ownerDocument.createElement('canvas');
      canvas.width = SAMPLE_WIDTH;
      canvas.height = SAMPLE_HEIGHT;
      sampleContext = canvas.getContext('2d', { willReadFrequently: true });
      if (sampleContext) sampleContext.imageSmoothingQuality = 'high';
    }
    if (!sampleContext) return '';
    sampleContext.clearRect(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    sampleContext.drawImage(image, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    return coverTintFromPixels(sampleContext.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data);
  } catch {
    sampleContext = null;
    return '';
  }
}

export function colorProjectCards(root, projects) {
  const cards = root.querySelectorAll('.project-card[data-project-id]');
  if (!cards.length) return;
  const byId = new Map(projects.map(project => [project.id, project]));
  for (const id of projectCoverTints.keys()) {
    if (!byId.has(id)) projectCoverTints.delete(id);
  }
  for (const card of cards) {
    const project = byId.get(card.dataset.projectId);
    if (!project) continue;
    // The default legacy color gets a varied fallback. Explicit colors still work for muted or missing covers.
    const fallback = project.color === 'lime' ? fallbackTint(project.id) : '';
    const paint = tint => card.style.setProperty('--project-cover-tint', tint || fallback);
    const cached = projectCoverTints.get(project.id);
    const image = card.querySelector('.project-picture .project-poster');
    if (!image || cached?.cover === project.cover) {
      paint(image ? cached?.tint : '');
      continue;
    }
    paint('');
    const applyCoverTint = () => {
      if (!card.isConnected) return;
      const tint = image.naturalWidth ? sampleCoverTint(image) : '';
      projectCoverTints.set(project.id, { cover: project.cover, tint });
      paint(tint);
    };
    if (image.complete) applyCoverTint();
    else image.addEventListener('load', applyCoverTint, { once: true });
  }
}
