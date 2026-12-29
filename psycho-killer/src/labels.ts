import { EYE_DISTANCE, type Camera } from './camera';
import { COUNTS } from './counts';
import { decoding, type Lettering } from './lettering';
import { AXIS_LENGTH, axesAt } from './phases';
import { labelPoint, type Show } from './show';
import type { Stage } from './stage';
import { add, scale, sub, unit } from './vector';
import type { Word } from './word';

const TITLE_DEPTH = 0.7; // the title floats in front of everything, this share of the way to the centre
const LEAST_VALUE_SHOWN = 0.3;
const READOUT_COLUMNS = 4;

/** Upper bound on the characters on screen at once. */
export const MOST_GLYPHS = 1200;

/** Everything the piece has to say this frame. */
export function writeLabels(letters: Lettering, show: Show, camera: Camera, stage: Stage): void {
  letters.clear();
  writeTitle(letters, show, camera, stage);
  const readout = stage.halfWidth > stage.halfHeight ? show.weights[0] * 0.75 : 0; // no room for it in a column
  show.words.forEach(word => writeWord(letters, word, readout));
  writeSimilarities(letters, show);
  writeAxes(letters, show);
  for (const { centre, radius, label } of show.clusters) {
    const light = show.weights[2];
    letters.write({ text: label, at: centre, size: 19, light, heat: light * 0.3, drop: -radius - 24, relief: 4 });
  }
}

function writeTitle(letters: Lettering, { phase, phaseAge }: Show, { eye, forward, up }: Camera, stage: Stage): void {
  const centre = add(eye, scale(forward, EYE_DISTANCE * TITLE_DEPTH));
  letters.write({
    text: decoding(`◊ ${phase.title} ◊`, phaseAge),
    at: add(centre, scale(up, stage.halfHeight * 0.845 * TITLE_DEPTH)),
    size: 36 * TITLE_DEPTH, light: 1, heat: 0.25, relief: 8,
  });
}

function writeWord(letters: Lettering, word: Word, readout: number): void {
  const { text, centre, size, radius, brightness, values } = word;
  const reach = radius * size;
  letters.write({
    text, at: centre, size: 20 + 12 * size, light: 0.5 + brightness * 0.5, heat: brightness * 0.4,
    drop: -reach - 34 * size, relief: 7,
  });

  word.tips.forEach((tip, i) => {
    if (Math.abs(values[i]) < LEAST_VALUE_SHOWN) return;
    const outward = unit(sub(tip, centre));
    const at = add(add(tip, scale(outward, (18 + Math.abs(values[i]) * 8) * size)), [0, 0, 26 * size]);
    letters.write({ text: values[i].toFixed(1), at, size: 14 * size, light: 0.9, heat: 0.5 });
  });

  for (let row = 0; row < values.length / READOUT_COLUMNS; row++) {
    const numbers = values.slice(row * READOUT_COLUMNS, (row + 1) * READOUT_COLUMNS);
    letters.write({
      text: `[${numbers.map(signed).join(' ')}]`, at: centre, size: 13, light: readout, heat: 0, drop: reach + 44 + row * 17,
    });
  }
}

const signed = (value: number): string => `${value < 0 ? '-' : '+'}${Math.abs(value).toFixed(2)}`;

function writeSimilarities(letters: Lettering, { links, weights }: Show): void {
  for (const link of links.slice(0, -COUNTS.WORDS)) {
    if (link.strength < 0.05) continue;
    const light = weights[0] + weights[1] * 0.8;
    letters.write({ text: link.similarity.toFixed(2), at: labelPoint(link, 34), size: 17, light, heat: 0.4 * light });
  }
}

function writeAxes(letters: Lettering, { clock, weights }: Show): void {
  axesAt(clock).forEach((direction, axis) => {
    const at = scale(direction, (AXIS_LENGTH + 26) * weights[1]);
    letters.write({ text: `D${axis + 1}`, at, size: 17, light: weights[1], heat: 0.2 * weights[1] });
  });
}
