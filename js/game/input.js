const DEAD_ZONE = 0.6;
const FULL_ZONE = 3.2;
/** 나라 지역에서 한 번씩 쓰는 동작 */
const ACTIONS = { KeyW: 'spit', KeyF: 'spit', ArrowUp: 'spit', KeyS: 'dive', ArrowDown: 'dive', ShiftLeft: 'dive', ShiftRight: 'dive', KeyE: 'wave', KeyQ: 'wave' };
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };

/** 마우스(또는 손가락)로 가리킨 쪽으로 움직인다. 방향키와 WASD도 된다 */
export function createInput(canvas, handlers) {
  const held = new Set();
  let pointer = null;
  let useKeys = false;
  let jumpQueued = false;
  let touchJump = null;
  /** 나라 지역: 누르고 있는 흡입, 한 번씩 쓰는 뱉기, 잠수, 해일 */
  let mouseHeld = false;
  let spaceHeld = false;
  const queued = new Set();

  canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; useKeys = false; });
  canvas.addEventListener('pointerdown', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    useKeys = false;
    // 마우스 왼쪽은 능력, 오른쪽은 점프. 손가락은 내 몸보다 위를 누르면 점프
    if (e.pointerType === 'mouse' && e.button === 0) { mouseHeld = true; queued.add('tap'); handlers.ability(); }
    if (e.pointerType === 'mouse' && e.button === 2) { jumpQueued = true; queued.add('spit'); }
    if (e.pointerType !== 'mouse') touchJump = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') pointer = null;
    if (e.button === 0) mouseHeld = false;
  });
  canvas.addEventListener('pointercancel', () => { pointer = null; mouseHeld = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') spaceHeld = true;
    if (!e.repeat && ACTIONS[e.code]) queued.add(ACTIONS[e.code]);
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
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'Space') spaceHeld = false;
  });
  window.addEventListener('pointerup', (e) => { if (e.button === 0) mouseHeld = false; });
  window.addEventListener('blur', () => { held.clear(); mouseHeld = false; spaceHeld = false; queued.clear(); handlers.blur(); });

  return {
    reset() { held.clear(); pointer = null; jumpQueued = false; touchJump = null; mouseHeld = false; spaceHeld = false; queued.clear(); },
    /** 나라: 흡입을 누르고 있는지 */
    holding: () => mouseHeld || spaceHeld,
    /** 나라: 한 번 누른 동작(spit, dive, wave)을 읽고 지운다 */
    take(name) { const on = queued.has(name); queued.delete(name); return on; },
    /** 나라: 걷는 쪽(-1~1) */
    axisX() {
      let x = 0;
      held.forEach((k) => { if (k !== 'KeyW' && k !== 'KeyS' && k !== 'ArrowUp' && k !== 'ArrowDown') x += KEYS[k][0]; });
      return Math.max(-1, Math.min(1, x));
    },
    /** 나라: 마우스가 가리키는 화면 자리. 키보드만 쓰면 없음 */
    aimPoint: () => pointer,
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
