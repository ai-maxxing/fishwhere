export type Point = readonly [number, number];

type Layout = {
  width: number;
  height: number;
  case: readonly [left: number, top: number, width: number, height: number];
  shelves: readonly number[];
  lamps: readonly Point[];
  window: readonly [x: number, top: number, halfWidth: number, spring: number, bottom: number];
  waterline: number;
  waterBottom: number;
  floorEdge: readonly Point[];
  corridor: readonly [farLeft: number, farRight: number, farY: number, nearLeft: number, nearRight: number, nearY: number];
  books: readonly (readonly [x: number, y: number, size: number])[];
  floatingBooks: readonly (readonly [x: number, y: number, size: number])[];
};

export const archiveWide: Layout = {
  width: 1672, height: 941,
  case: [756, 233, 163, 445],
  shelves: [588, 536, 475, 417, 359, 303],
  lamps: [[210, 299], [394, 347], [613, 432], [1527, 384]],
  window: [1243, 140, 184, 301, 669],
  waterline: 690,
  waterBottom: 941,
  floorEdge: [
    [0, 939], [58, 905], [118, 884], [175, 860], [207, 847], [218, 756], [271, 753],
    [334, 734], [415, 713], [473, 701], [505, 673], [540, 666], [566, 644], [604, 636],
    [637, 621], [660, 611], [684, 608],
    [694, 690], [742, 692], [755, 687], [919, 687], [931, 691], [974, 692], [1003, 691],
    [1036, 686], [1058, 684], [1074, 671], [1415, 671], [1461, 681], [1490, 687],
    [1500, 861], [1569, 903], [1624, 922], [1672, 941],
  ],
  corridor: [643, 687, 606, 463, 680, 740],
  books: [[555, 519, 38], [1115, 308, 34], [668, 280, 26], [1429, 625, 37]],
  floatingBooks: [[961, 757, 66]],
};

export const archiveTall: Layout = {
  width: 941, height: 1672,
  case: [355, 633, 154, 412],
  shelves: [925, 864, 784, 724, 650],
  lamps: [[170, 638], [447, 557]],
  window: [716, 372, 131, 513, 1021],
  waterline: 1073,
  waterBottom: 1390,
  floorEdge: [
    [0, 1120], [28, 1113], [62, 1106], [76, 1087], [131, 1082], [213, 1079],
    [281, 1075], [308, 1076], [546, 1077], [567, 1081], [588, 1078], [625, 1078],
    [658, 1074], [704, 1073], [824, 1072], [884, 1076], [910, 1084], [941, 1089],
  ],
  corridor: [150, 319, 1086, 69, 408, 1198],
  books: [[280, 566, 31], [629, 639, 29], [760, 879, 28]],
  floatingBooks: [[532, 1157, 57], [305, 1117, 43]],
};

export type ArchiveLayout = Layout;
