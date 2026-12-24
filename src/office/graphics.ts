// What this computer can draw 3D with.

/** `software`: the processor draws, because there is no graphics card or the browser does not use it. */
export type Graphics = "card" | "software" | "none";

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

declare global {
  interface Window {
    /** Set by the browser checks of the other folders, which do not need the 3D scene. Nothing in the game sets it. */
    plainOffice?: boolean;
  }
}

export function findGraphics(): Graphics {
  if (import.meta.env.MODE === "check" && window.plainOffice) {
    return "none";
  }
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) {
      return "none";
    }
    const names = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // Browsers allow only a few of these at once.
    return SOFTWARE.test(name) ? "software" : "card";
  } catch {
    return "none";
  }
}
