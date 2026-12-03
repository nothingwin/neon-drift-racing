// NEON DRIFT RACING — input.js
// One input state for keyboard, mouse and touch. The race reads this, never
// raw events: keys are edge-detected (pressedThisFrame) so menus and the
// boost button behave the same on every device.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
    pause: false,
    mute: false,
    confirm: false,
    mouse: { x: 0, y: 0, clicked: false, down: false },
    // Buttons the UI registers each frame; input resolves the click.
    buttons: [],
    anyKey: false,
  };

  function codeToAction(code) {
    switch (code) {
      case 'ArrowUp':
      case 'KeyW':
        return 'up';
      case 'ArrowDown':
      case 'KeyS':
        return 'down';
      case 'ArrowLeft':
      case 'KeyA':
        return 'left';
      case 'ArrowRight':
      case 'KeyD':
        return 'right';
      case 'Space':
        return 'boost';
      case 'Escape':
      case 'KeyP':
        return 'pause';
      case 'KeyM':
        return 'mute';
      case 'Enter':
        return 'confirm';
      default:
        return null;
    }
  }

  window.addEventListener('keydown', (e) => {
    const action = codeToAction(e.code);
    if (action) {
      if (['up', 'down', 'left', 'right', 'boost'].includes(action)) e.preventDefault();
      if (!keys.has(e.code)) pressed.add(e.code);
      keys.add(e.code);
      input.anyKey = true;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener('pointermove', (e) => {
    const p = pointerPos(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = pointerPos(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  input.poll = function poll() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.boost = keys.has('Space');
    input.pause = pressed.has('Escape') || pressed.has('KeyP');
    input.mute = pressed.has('KeyM');
    input.confirm = pressed.has('Enter') || input.mouse.clicked;
    pressed.clear();
    // Resolve registered buttons against this frame's click.
    if (input.mouse.clicked) {
      for (const b of input.buttons) {
        if (
          input.mouse.x >= b.x &&
          input.mouse.x <= b.x + b.w &&
          input.mouse.y >= b.y &&
          input.mouse.y <= b.y + b.h
        ) {
          b.onClick();
          break;
        }
      }
    }
    input.buttons.length = 0;
    input.mouse.clicked = false;
  };

  input.registerButton = function registerButton(x, y, w, h, onClick) {
    input.buttons.push({ x, y, w, h, onClick });
  };

  return input;
}
