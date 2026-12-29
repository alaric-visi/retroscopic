/** How many there are of each thing, and how finely some are cut. The shaders get the same numbers, as constants of the same names. */
export const COUNTS = {
  WORDS: 4,
  DIMENSIONS: 16,
  CLUSTERS: 3,
  LINKS: 10, // every pair of words, then one tether per word
  ECHOES: 26, // per word
  BURSTS: 6,
  SPARKS: 420, // per burst
  AXES: 12,
  STUDS: 32, // per word
  SATELLITES: 3, // per bulb
  NEEDLES: 2600,
  MOTES: 14000,
  ECHO_SEGMENTS: 96, // around each echo
  GLYPH_SLICES: 6, // stacked to give letters depth
} as const;
