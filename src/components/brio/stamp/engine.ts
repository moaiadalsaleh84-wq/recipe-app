/** Loads the stamp painter. On phones Skia is built in; see engine.web.ts for the browser. */
export const loadPainter = async () => (await import('./draw')).createPainter();
