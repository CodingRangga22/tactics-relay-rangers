// Keyboard and mouse to commands: Tab cycles units, arrows move the cursor, Enter confirms, Esc cancels, E ends turn, U undoes, M mutes.

const KEYMAP = {
  Tab: 'tab', Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Escape: 'cancel', Backspace: 'cancel',
  KeyE: 'end', KeyU: 'undo', KeyM: 'mute', KeyL: 'legend', Digit1: 'ability1', Digit2: 'ability2', Digit3: 'ability3',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};

/**
 * Listen on the window and canvas; queue commands {type, ...} for the game loop to take each frame.
 * Pointer positions are converted to the 1280x800 logical screen by `toLogical`.
 */
export function createInput(canvas, toLogical) {
  const queue = [];
  window.addEventListener('keydown', (event) => {
    const type = KEYMAP[event.code];
    if (!type) return;
    event.preventDefault();
    if (event.repeat && !['up', 'down', 'left', 'right'].includes(type)) return;
    queue.push({ type, shift: event.shiftKey });
  });
  canvas.addEventListener('pointermove', (event) => {
    const [x, y] = toLogical(event.clientX, event.clientY);
    queue.push({ type: 'hover', x, y });
  });
  canvas.addEventListener('pointerdown', (event) => {
    const [x, y] = toLogical(event.clientX, event.clientY);
    queue.push({ type: event.button === 2 ? 'cancel' : 'click', x, y });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return {
    take() {
      return queue.splice(0, queue.length);
    },
  };
}
