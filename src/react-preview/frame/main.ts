// Runs inside the sandboxed frame, apart from the game. tooling/vite-plugins.ts builds this file as one script.
// The frame can only talk to the game with postMessage.

document.getElementById("root")!.textContent = "React preview: not built yet";
parent.postMessage({ type: "ready" }, "*");
