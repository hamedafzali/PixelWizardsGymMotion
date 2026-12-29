import { loadBody, type LayeredBody, type LayeredBodyName, type LoadBodyOptions } from "./body.js";

// The body that viewers show when they are given no figure: fetched once and
// shared by them all.

export interface PreloadOptions extends LoadBodyOptions {
  /** Which body viewers show by default. Default "reference". */
  name?: LayeredBodyName;
}

let body: LayeredBody | null = null;
let pending: Promise<LayeredBody> | null = null;

/** The default body, if it is here. */
export const preloaded = (): LayeredBody | null => body;

/** True once the default body is here, so a new viewer shows it without a wait. */
export const bodyReady = (): boolean => body !== null;

/**
 * Fetches the default body ahead of the first viewer. The first call settles which body it is and where its files are; later ones
 * wait for the same. If the download fails, the next call tries again.
 */
export function preloadBody({ name = "reference", ...options }: PreloadOptions = {}): Promise<LayeredBody> {
  pending ??= loadBody(name, options).then(
    (b) => (body = b),
    (e) => {
      pending = null;
      throw e;
    },
  );
  return pending;
}
