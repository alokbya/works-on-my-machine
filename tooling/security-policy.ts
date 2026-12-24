// What the browser allows the website to do. The page can load from its own site only, and can send nothing elsewhere.
// Section 11 of INTENT.md needs this: "The browser sends no player code over the network."

/** The game's own page. "wasm-unsafe-eval" allows WebAssembly (.NET, SQLite, Rapier), not JavaScript from text. */
const game = {
  "default-src": "'none'",
  "script-src": "'self' 'wasm-unsafe-eval'",
  "worker-src": "'self'",
  // blob: and data: are files that are already in the page, such as textures inside a 3D model.
  "connect-src": "'self' blob: data:",
  "img-src": "'self' blob: data:",
  "font-src": "'self' data:",
  "media-src": "'self' data:",
  // React, Monaco and the 3D scene set styles from code.
  "style-src": "'self' 'unsafe-inline'",
  "frame-src": "'self'",
  "form-action": "'none'",
  "base-uri": "'none'",
};

/** The frame that runs the player's React code. It may run code from text, and it can reach nothing at all. */
const reactFrame = {
  "default-src": "'none'",
  "script-src": "'self' 'unsafe-eval'",
  "style-src": "'unsafe-inline'",
  "img-src": "data:",
  "form-action": "'none'",
  "base-uri": "'none'",
};

function metaTag(policy: Record<string, string>): string {
  const content = Object.entries(policy).map(([name, value]) => `${name} ${value}`).join("; ");
  return `<meta http-equiv="Content-Security-Policy" content="${content}" />`;
}

/** The development server puts small scripts inside the page, so only there inline scripts are allowed. */
export function gamePolicyTag(development: boolean): string {
  return metaTag(development ? { ...game, "script-src": `${game["script-src"]} 'unsafe-inline'` } : game);
}

export const reactFramePolicyTag = metaTag(reactFrame);
