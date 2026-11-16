export type Point = readonly [number, number];

export const seaAsset = '/assets/worlds/dreamcore/sea-below.webp';
export const gateCrossing = 4.3;
export const fallStart = 5.65;
export const fishArrival = 9.0;
export const sequenceEnd = 10.6;

type Layout = {
  width: number;
  height: number;
  bottom: number;
  seaTop: number;
  orb: Point;
  radius: number;
  gate: Point;
  gateWidth: number;
  gateHeight: number;
  outlet: Point;
  foreground: readonly Point[];
  landing: Point;
  clouds: ReadonlyArray<readonly [x: number, y: number, rx: number, ry: number]>;
  vines: readonly Point[];
  ornament: Point;
};

export const wide: Layout = {
  width: 1672, height: 941, bottom: 1210, seaTop: 710,
  orb: [794, 418], radius: 119,
  gate: [1390, 370], gateWidth: 63, gateHeight: 113,
  outlet: [1598, 448], landing: [1595, 1015],
  foreground: [[1430, 309], [1449, 324], [1461, 381], [1478, 355], [1490, 290], [1515, 272],
    [1528, 330], [1543, 353], [1561, 435], [1574, 464], [1554, 509], [1480, 530], [1421, 450]],
  clouds: [[1038, 382, 182, 59], [1547, 561, 111, 57], [883, 817, 250, 83]],
  vines: [[466, 66], [575, 52], [527, 206], [1455, 346]],
  ornament: [598, 185],
};

export const tall: Layout = {
  width: 941, height: 1672, bottom: 2005, seaTop: 1364,
  orb: [374, 701], radius: 119,
  gate: [698, 780], gateWidth: 60, gateHeight: 115,
  outlet: [891, 888], landing: [889, 1740],
  foreground: [[734, 714], [763, 722], [775, 789], [790, 752], [810, 694], [840, 674],
    [853, 745], [865, 775], [879, 846], [889, 881], [874, 924], [793, 978], [728, 879]],
  clouds: [[484, 722, 123, 43], [834, 994, 93, 60], [620, 1389, 193, 75]],
  vines: [[210, 380], [442, 339], [369, 475], [765, 754]],
  ornament: [450, 448],
};

export type DreamcoreLayout = Layout;
