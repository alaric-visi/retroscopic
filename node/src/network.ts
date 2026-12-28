import { DataTexture, FloatType, NearestFilter, RGBAFormat, Vector3, type Quaternion } from 'three';
import { anyTurn } from './random';

const SHELLS = 7;
const INNER_RADIUS = 102;
const SHELL_GAP = 45;
const INNER_COUNT = 34;
const COUNT_GROWTH = 10;
/** The outermost shell of cells. */
export const NETWORK_RADIUS = INNER_RADIUS + SHELL_GAP * (SHELLS - 1);

export const LINK_COUNT = 650;
const PULSE_COUNT = 260;
const NEIGHBOURS = 9;          // a link usually joins a cell to one of this many nearest
const LONG_LINKS = 0.12;       // the rest reach right across the network
const GROW_SECONDS = 0.9;      // to grow out, and to withdraw
const MIN_LIFE = 2.5;
const MAX_LIFE = 7.5;
const CHARGE_FADE = 1.1;       // per second
const BURST_EVERY = 4.5;       // seconds
const SWAY = 2.2;              // how far a cell wanders from its place

export interface Cell {
  readonly home: Vector3;
  readonly centre: Vector3;
  readonly reach: number;      // from the centre to the tips of its branches
  readonly turn: Quaternion;
  readonly seed: number;
  charge: number;              // 1 as it fires, fading to 0
  neighbours: readonly number[];
}

export interface Link {
  from: number;
  to: number;
  age: number;
  life: number;
  seed: number;
  pulse: Pulse | null;         // at most one at a time
}

interface Pulse {
  link: Link | null;
  progress: number;
  readonly speed: number;
}

/** The living network: what is joined to what, and where the signals are. Knows nothing about drawing. */
export class Network {
  readonly cells: readonly Cell[] = growCells();
  readonly links: readonly Link[];
  /** Per cell: centre + reach, turn, charge + seed. */
  readonly cellTable = table(this.cells.length, 3);
  /** Per link: from + to + where it starts and ends (0 to 1), pulse + seed. */
  readonly linkTable = table(LINK_COUNT, 2);
  private readonly pulses: readonly Pulse[] = Array.from({ length: PULSE_COUNT }, () =>
    ({ link: null, progress: 0, speed: between(0.25, 0.75) }));
  private untilBurst = BURST_EVERY;

  constructor() {
    this.links = Array.from({ length: LINK_COUNT }, () => {
      const link: Link = { from: 0, to: 0, age: 0, life: 0, seed: 0, pulse: null };
      this.rewire(link);
      link.age = Math.random() * link.life; // so they do not all wither together
      return link;
    });
    this.cells.forEach(({ turn }, i) => turn.toArray(this.cellTable.image.data, (this.cells.length + i) * 4));
  }

  update(time: number, dt: number): void {
    this.untilBurst -= dt;
    if (this.untilBurst <= 0) {
      this.untilBurst = BURST_EVERY;
      this.cutSome(0.05);
    }
    for (const cell of this.cells) {
      cell.charge = Math.max(0, cell.charge - dt * CHARGE_FADE);
      wander(cell, time);
    }
    for (const link of this.links) {
      link.age += dt;
      if (link.age >= link.life) this.rewire(link);
    }
    for (const pulse of this.pulses) this.advance(pulse, dt);
    this.writeTables();
  }

  /** The cell fires and lets go of everything joined to it. */
  excite(index: number): void {
    this.cells[index].charge = 1;
    for (const link of this.links) if (link.from === index || link.to === index) cut(link);
  }

  cutSome(fraction: number): void {
    for (const link of this.links) if (Math.random() < fraction) cut(link);
  }

  private rewire(link: Link): void {
    const from = randomIndex(this.cells.length), { neighbours } = this.cells[from];
    const near = neighbours[randomIndex(neighbours.length)];
    const far = (from + 1 + randomIndex(this.cells.length - 1)) % this.cells.length;
    Object.assign(link, {
      from, to: Math.random() < LONG_LINKS ? far : near,
      age: 0, life: between(MIN_LIFE, MAX_LIFE), seed: Math.random(), pulse: null,
    });
  }

  private advance(pulse: Pulse, dt: number): void {
    const { link } = pulse;
    const travelling = link?.pulse === pulse; // false once its link has been rewired
    pulse.progress += dt * pulse.speed;
    if (travelling && pulse.progress < 1) return;
    if (link && travelling) {
      this.cells[link.to].charge = 1;
      link.pulse = null;
    }
    // Carry on from the cell it reached if anything leads out of it.
    const next = (link && travelling && this.idleLink(link.to)) || this.idleLink();
    pulse.link = next;
    pulse.progress = 0;
    if (next) next.pulse = pulse;
  }

  private idleLink(from?: number): Link | null {
    const start = randomIndex(LINK_COUNT);
    for (let i = 0; i < LINK_COUNT; i++) {
      const link = this.links[(start + i) % LINK_COUNT];
      if (!link.pulse && isOpen(link) && (from === undefined || link.from === from)) return link;
    }
    return null;
  }

  private writeTables(): void {
    const { cells, links, cellTable, linkTable } = this;
    const cellData = cellTable.image.data, linkData = linkTable.image.data;
    cells.forEach(({ centre, reach, charge, seed }, i) => {
      put(cellData, i, centre.x, centre.y, centre.z, reach);
      put(cellData, cells.length * 2 + i, charge, seed, 0, 0);
    });
    links.forEach((link, i) => {
      put(linkData, i, link.from, link.to, eased((link.age - link.life) / GROW_SECONDS + 1), eased(link.age / GROW_SECONDS));
      put(linkData, LINK_COUNT + i, link.pulse?.progress ?? -1, link.seed, 0, 0);
    });
    cellTable.needsUpdate = linkTable.needsUpdate = true;
  }
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);
const randomIndex = (count: number): number => Math.floor(Math.random() * count);

function eased(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

const isOpen = ({ age, life }: Link): boolean => age > GROW_SECONDS && age < life - GROW_SECONDS;

/** Starts to withdraw now, unless it already has. */
function cut(link: Link): void {
  link.life = Math.min(link.life, Math.max(link.age, GROW_SECONDS) + GROW_SECONDS);
}

function wander({ home, centre, seed }: Cell, time: number): void {
  const phase = seed * 100;
  centre.set(Math.sin(time * 0.31 + phase), Math.sin(time * 0.27 + phase * 1.7), Math.sin(time * 0.23 + phase * 2.3))
    .multiplyScalar(SWAY).add(home);
}

function growCells(): Cell[] {
  const cells = Array.from({ length: SHELLS }, (_, shell) => shellPoints(shell)).flat().map((home): Cell => ({
    home, centre: home.clone(),
    reach: 17 + 25 * Math.random() ** 2.2, // mostly small, a few large
    turn: anyTurn(), seed: Math.random(), charge: 0, neighbours: [],
  }));
  for (const cell of cells) cell.neighbours = nearest(cells, cell);
  return cells;
}

/** Spread evenly over a sphere along a golden-angle spiral. */
function shellPoints(shell: number): Vector3[] {
  const radius = INNER_RADIUS + shell * SHELL_GAP, count = INNER_COUNT + shell * COUNT_GROWTH;
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) =>
    new Vector3().setFromSphericalCoords(radius * between(0.97, 1.03), Math.acos(1 - (i + 0.5) / count * 2), golden * i + shell * 2.4));
}

function nearest(cells: readonly Cell[], { home }: Cell): number[] {
  return cells.map((other, i) => ({ i, distance: other.home.distanceToSquared(home) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(1, NEIGHBOURS + 1)
    .map(({ i }) => i);
}

function table(width: number, rows: number): DataTexture {
  const texture = new DataTexture(new Float32Array(width * rows * 4), width, rows, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  return texture;
}

function put(data: { [index: number]: number }, index: number, x: number, y: number, z: number, w: number): void {
  const at = index * 4;
  data[at] = x;
  data[at + 1] = y;
  data[at + 2] = z;
  data[at + 3] = w;
}
