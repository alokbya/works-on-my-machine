// Closes what the sandbox and the frame's security policy leave open, before any of the player's code runs.

export function lockDown(): void {
  // The policy in the frame's page has to let this script load from the game's site. Nothing else may load after it.
  // A policy that arrives later can only take rights away.
  const policy = document.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "default-src 'none'; script-src 'unsafe-eval'; style-src 'unsafe-inline'; img-src data:";
  document.head.append(policy);

  // A direct connection to another computer does not count as loading something, so no policy stops it.
  for (const name of ["RTCPeerConnection", "webkitRTCPeerConnection"]) {
    Reflect.deleteProperty(window, name);
  }
}
