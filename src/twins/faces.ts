// Twins: the card faces, with no screen code. Each face is a simple shape and a colour of
// its own; no two faces share a shape or a colour, so a face reads by shape alone as well
// as by colour. The colours also differ in lightness, not only in hue, so they stay apart
// for weaker colour vision; faces.test.ts checks the distances and the contrast. The shape is SVG path data in a 0 to 100 view box, drawn inline by the page
// (no image files, no emoji). Paths use the nonzero fill rule.

export interface Face {
  id: string;
  name: string;
  shape: string;
  /** A strong colour as #rrggbb, readable on a light card. */
  colour: string;
  /** SVG path data in a 0 to 100 view box. */
  path: string;
}

export const FACES: readonly Face[] = [
  { id: "circle", name: "Red circle", shape: "circle", colour: "#c90730", path: "M8 50 A42 42 0 1 1 92 50 A42 42 0 1 1 8 50 Z" },
  { id: "square", name: "Blue square", shape: "square", colour: "#5a66d7", path: "M14 14 H86 V86 H14 Z" },
  { id: "triangle", name: "Green triangle", shape: "triangle", colour: "#34621c", path: "M50 8 L93 88 H7 Z" },
  { id: "diamond", name: "Violet diamond", shape: "diamond", colour: "#4e08d7", path: "M50 4 L90 50 L50 96 L10 50 Z" },
  { id: "star", name: "Mustard star", shape: "star", colour: "#94821c", path: "M50 5 L61 38 H95 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 H39 Z" },
  { id: "heart", name: "Rose heart", shape: "heart", colour: "#ca6a80", path: "M50 90 C20 66 5 49 5 30 C5 15 17 7 29 7 C39 7 46 13 50 21 C54 13 61 7 71 7 C83 7 95 15 95 30 C95 49 80 66 50 90 Z" },
  { id: "hexagon", name: "Teal hexagon", shape: "hexagon", colour: "#008775", path: "M28 12 H72 L94 50 L72 88 H28 L6 50 Z" },
  { id: "cross", name: "Orange cross", shape: "cross", colour: "#fe3d00", path: "M37 8 H63 V37 H92 V63 H63 V92 H37 V63 H8 V37 H37 Z" },
  { id: "crescent", name: "Navy crescent", shape: "crescent", colour: "#143262", path: "M70 10 A42 42 0 1 0 70 90 A50 50 0 0 1 70 10 Z" },
  { id: "drop", name: "Sky drop", shape: "drop", colour: "#0290d7", path: "M50 5 C58 20 82 44 82 64 A32 32 0 0 1 18 64 C18 44 42 20 50 5 Z" },
  { id: "ring", name: "Brown ring", shape: "ring", colour: "#5e2a08", path: "M50 8 A42 42 0 1 1 50 92 A42 42 0 1 1 50 8 Z M50 28 A22 22 0 1 0 50 72 A22 22 0 1 0 50 28 Z" },
  { id: "pentagon", name: "Maroon pentagon", shape: "pentagon", colour: "#6c0026", path: "M50 6 L94 38 L77 90 H23 L6 38 Z" },
  { id: "arrow", name: "Magenta arrow", shape: "arrow", colour: "#c30093", path: "M50 6 L92 48 H66 V94 H34 V48 H8 Z" },
  { id: "bolt", name: "Charcoal bolt", shape: "bolt", colour: "#354343", path: "M58 4 L18 56 H46 L38 96 L82 40 H54 Z" },
  { id: "leaf", name: "Fern leaf", shape: "leaf", colour: "#66944d", path: "M12 88 C12 40 40 12 88 12 C88 60 60 88 12 88 Z" },
];

/** The most pairs a deal can hold: one pair per face. */
export const MAX_PAIRS = FACES.length;
