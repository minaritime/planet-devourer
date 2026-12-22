const DEAD_ZONE = 0.6;
const FULL_ZONE = 3.2;
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };

/** 마우스(또는 손가락)로 가리킨 쪽으로 움직인다. 방향키와 WASD도 된다 */
export function createInput(canvas, handlers) {
  const held = new Set();
  let pointer = null;
  let useKeys = false;
  let jumpQueued = false;
  let touchJump = null;

  canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; useKeys = false; });
  canvas.addEventListener('pointerdown', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    useKeys = false;
    // 마우스 왼쪽은 능력, 오른쪽은 점프. 손가락은 내 몸보다 위를 누르면 점프
    if (e.pointerType === 'mouse' && e.button === 0) handlers.ability();
    if (e.pointerType === 'mouse' && e.button === 2) jumpQueued = true;
    if (e.pointerType !== 'mouse') touchJump = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointer = null; });
  canvas.addEventListener('pointercancel', () => { pointer = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (KEYS[e.code]) {
      held.add(e.code);
      useKeys = true;
      if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) jumpQueued = true;
      if (handlers.playing()) e.preventDefault();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Space' && handlers.playing()) { e.preventDefault(); handlers.ability(); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && handlers.playing()) {
      e.preventDefault(); // 막지 않으면 같은 Esc 가 방금 연 일시정지 창을 곧바로 닫는다
      handlers.pause();
    }
    if (e.code === 'KeyM') handlers.mute();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => { held.clear(); handlers.blur(); });

  return {
    reset() { held.clear(); pointer = null; jumpQueued = false; touchJump = null; },
    /** 점프를 눌렀는지(한 번 읽으면 지운다) */
    jumpPressed(g) {
      let jump = jumpQueued;
      if (touchJump) {
        const { cam, player, view } = g;
        const py = (player.y - cam.y) * cam.zoom + view.h / 2;
        if (touchJump.y < py - player.r * cam.zoom * 1.5) jump = true;
      }
      jumpQueued = false;
      touchJump = null;
      return jump;
    },
    /** 가고 싶은 방향. 길이는 0~1 */
    direction(g) {
      if (useKeys) {
        let x = 0;
        let y = 0;
        held.forEach((k) => { x += KEYS[k][0]; y += KEYS[k][1]; });
        const len = Math.hypot(x, y) || 1;
        return { x: x / len, y: y / len };
      }
      if (!pointer) return { x: 0, y: 0 };
      const { cam, player, view } = g;
      const dx = pointer.x - ((player.x - cam.x) * cam.zoom + view.w / 2);
      const dy = pointer.y - ((player.y - cam.y) * cam.zoom + view.h / 2);
      const px = player.r * cam.zoom;
      const d = Math.hypot(dx, dy);
      if (d < px * DEAD_ZONE) return { x: 0, y: 0 };
      const k = Math.min(1, (d - px * DEAD_ZONE) / (px * (FULL_ZONE - DEAD_ZONE))) ** 0.7;
      return { x: (dx / d) * k, y: (dy / d) * k };
    },
  };
}
