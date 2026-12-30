/**
 * The kitchen doodles behind BrioPattern: lines only, each drawn in a 24 × 24 box, one line weight, round caps.
 * `turn`: a fixed tilt so a long thing (fork, spoon, knife) sits at an angle, as if it were lying on the counter.
 */
export type Doodle = { d: string; turn?: number };

export const DOODLES: Record<string, Doodle> = {
  // A fork: four tines, a rounded head, a thin neck and a handle.
  fork: { d: 'M8 2.2V8.4C8 11 9.6 12 12 12S16 11 16 8.4V2.2M10.700 2.200V9M13.300 2.200V9M12 12V16.200M11 16.200V21.200a1 1 0 0 0 2 0V16.200', turn: 22 },
  // A spoon: one outline, an egg-shaped bowl that narrows into a long handle with a rounded end.
  spoon: { d: 'M12 1.500C9 1.500 8 5 8.500 8C9 10.500 10.500 12 11 13.200L10.500 20.800a1.500 1.500 0 0 0 3 0L13 13.200C13.500 12 15 10.500 15.500 8C16 5 15 1.500 12 1.500Z', turn: -18 },
  // A knife: a curved blade, a handle.
  knife: { d: 'M9 2.200H10.200C13.400 4.600 14.800 8.800 14.600 13.200H9ZM9.600 13.200V20.200a1.400 1.400 0 0 0 2.800 0V13.200', turn: 14 },
  chopsticks: { d: 'M7 2.600L15.600 21.400M11.200 2L19.200 19.600' },
  whisk: { d: 'M12 22V15M12 15C6 15 6 3 12 3C18 3 18 15 12 15M12 15C9 12.500 9 5.500 12 3M12 15C15 12.500 15 5.500 12 3M10.400 15H13.600' },
  // A fried egg.
  egg: { d: 'M6 10C5 6 9 3.500 12.500 4.500C16 3.500 20 6.500 18.500 10.500C21 13.500 19 18.500 14.500 18.500C11.500 20.500 6.500 19 6.500 15C4 13.500 4.500 11.500 6 10ZM12 8.500a3 3 0 1 0 0.010 0' },
  // A classic chili: a curved body that tapers to a point, a small cap and a short stem on top.
  chili: { d: 'M7 9C7 8 8 7.500 9 7.500H13.500C15.500 7.500 17 9 17 11.500C17 16 13 20.500 5.500 21.500C9.500 18.500 10.500 15 10.500 12.500V10.500C10.500 9.800 9.800 9.300 9 9.300C8 9.300 7 9.200 7 9ZM9.500 7.500C9.200 6.200 9.700 5.200 10.800 4.800C11.500 4.500 12.200 4 12.400 3M8 7.700L7.200 6.700M13.600 7.500L14.600 6.600', turn: 12 },
  tomato: { d: 'M12 6.800C6.800 6.800 3.500 10.200 3.500 14.200C3.500 18.400 7.400 21.500 12 21.500S20.500 18.400 20.500 14.200C20.500 10.200 17.200 6.800 12 6.800ZM12 6.800C10.600 7.800 9.200 8.100 7.600 7.600M12 6.800C13.400 7.800 14.800 8.100 16.400 7.600M12 6.800V9.200M12 6.800C12 4.800 12.600 3.600 14.200 2.800' },
  // A garlic bulb: wide, a pointed neck, clove lines, a few roots.
  garlic: { d: 'M12 2C12.500 4 13 5 15 6.500C18.500 9 20 12 19 15.500C18 19 15 20.500 12 20.500C9 20.500 6 19 5 15.500C4 12 5.500 9 9 6.500C11 5 11.500 4 12 2ZM12 6.500V20.500M9.300 8C7.500 11.500 8 16.500 10 20M14.700 8C16.500 11.500 16 16.500 14 20M10 22.500H14', turn: 0 },
  // A frying pan from the side: a flat pan, a straight handle, a little egg in it.
  pan: { d: 'M2.500 12.500H16L15 17.200a2.200 2.200 0 0 1-2.200 1.800H5.700a2.200 2.200 0 0 1-2.200-1.800ZM16 13.800H22M6.200 12.500C6.200 9.600 9 8.800 10.400 10.200C11.800 9 14 10.200 13.600 12.500M9.600 11.300a1 1 0 1 0 0.010 0', turn: -4 },
  // A noodle bowl with a few noodles over the rim.
  noodles: { d: 'M3 12.500H21C21 17 17 21 12 21S3 17 3 12.500ZM9 22H15M7 11.500C7.600 9.500 9 9.500 9.600 7.500M11 11.500C11.600 9.500 13 9.500 13.600 6.800M15 11.500C15.600 9.800 16.600 9.500 17.200 7.600' },
  // A pot with a lid and steam.
  pot: { d: 'M4.500 11.500H19.500V17.200a3 3 0 0 1-3 3H7.500a3 3 0 0 1-3-3ZM3.500 11.500H20.500M10.500 11.500V10H13.500V11.500M4.500 14H2.500M19.500 14H21.500M8.500 8C8.500 6.500 10 6.500 10 5M14 8C14 6.500 15.500 6.500 15.500 5' },
  leaf: { d: 'M4.500 19.500C4.500 10 10.500 4 20 4C20 13.500 14.500 19.500 4.500 19.500ZM4.500 19.500L14 10' },
};
export const DOODLE_NAMES = Object.keys(DOODLES);
