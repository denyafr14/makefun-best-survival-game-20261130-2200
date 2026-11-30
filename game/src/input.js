// WILDHOLLOW — keyboard and mouse, kept in one place. The game reads keys by code
// (KeyW, ArrowUp, Space, KeyE, KeyB, KeyP, KeyM, Digit1...) and the mouse in both
// screen and world coordinates, so the draw code and the logic never touch the DOM.
export function createInput(canvas) {
  const input = {
    keys: new Set(), // codes currently held down
    pressed: new Set(), // codes pressed since the last frame was consumed
    mouse: {
      x: 0,
      y: 0, // screen pixels inside the canvas
      wx: 0,
      wy: 0, // world coordinates, filled in each frame by main.js
      down: false,
      clicked: false, // set on mousedown, cleared by endFrame()
      moved: false, // true once the mouse has moved at all
    },
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    input.pressed.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.moved = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Called once per frame by the main loop: one-frame events live exactly one frame.
  input.endFrame = () => {
    input.pressed.clear();
    input.mouse.clicked = false;
  };

  // True only on the frame the key went down.
  input.wasPressed = (code) => input.pressed.has(code);

  // Drop every held key and click: called when the game changes state, so a key
  // held across the title screen cannot fire an action on the first play frame.
  input.reset = () => {
    input.keys.clear();
    input.pressed.clear();
    input.mouse.down = false;
    input.mouse.clicked = false;
  };

  return input;
}
