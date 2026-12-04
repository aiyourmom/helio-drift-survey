// HELIO DRIFT — keyboard and mouse input. One job: turn keys and clicks into
// game intent. WASD or arrows thrust, Space scans, click plots a nav route,
// Enter starts, R restarts, P pauses, M mutes. Nothing here knows about the
// ship or the world; it only reports what the player asked for.

export function makeInput() {
  return {
    keys: new Set(),
    // World position of the last click, for the plotted route. Null means none.
    clickTarget: null,
    // Set true for one frame when the player asks for a scan.
    scanPressed: false,
    // Set true for one frame when the player asks to start or restart.
    confirmPressed: false,
    restartPressed: false,
    pausePressed: false,
    mutePressed: false,
  };
}

// Thrust direction from the keys held down right now.
export function thrustFromKeys(input) {
  const keys = input.keys;
  return {
    up: keys.has('KeyW') || keys.has('ArrowUp'),
    down: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
  };
}

// Wire the listeners. canvas is the element clicks land on; toWorld converts a
// click's screen pixels into world coordinates for the nav plot.
export function attachInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Space') {
      input.scanPressed = true;
      event.preventDefault();
    }
    if (event.code === 'Enter') input.confirmPressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyP') input.pausePressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const screenX = (event.clientX - rect.left) * scaleX;
    const screenY = (event.clientY - rect.top) * scaleY;
    input.clickTarget = toWorld(screenX, screenY);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
}

// One-frame presses are consumed by the game loop after it reads them.
export function consumePresses(input) {
  input.scanPressed = false;
  input.confirmPressed = false;
  input.restartPressed = false;
  input.pausePressed = false;
  input.mutePressed = false;
}
