// Charge Pass — keyboard and mouse. Movement is held state; pass, shoot
// and tackle are one-step edges, consumed by poll(). A click on a teammate
// passes straight to them. Guards keep the headless renderer safe.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0 },
    clicked: null,
    passEdge: false,
    shootEdge: false,
    tackleEdge: false,
    leftEdge: false,
    rightEdge: false,
    confirmEdge: false,
  };
  const onKeyDown = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (input.keys.has(k)) return;
    input.keys.add(k);
    if (k === 'j' || k === 'z' || k === ' ') input.passEdge = true;
    if (k === 'k' || k === 'x') input.shootEdge = true;
    if (k === 'l' || k === 'c') input.tackleEdge = true;
    if (k === 'ArrowLeft' || k === 'a') input.leftEdge = true;
    if (k === 'ArrowRight' || k === 'd') input.rightEdge = true;
    if (k === 'Enter') input.confirmEdge = true;
  };
  const onKeyUp = (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };
  const onMouseMove = (e) => {
    const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  };
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    input.clicked = { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  try {
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('click', onClick);
    }
  } catch (err) {
    // Headless run: no listeners, no problem.
  }
  return input;
}

// Read the current control state for one world step, clearing the edges.
export function pollControl(input) {
  const k = input.keys;
  let mx = 0;
  let my = 0;
  if (k.has('a') || k.has('ArrowLeft')) mx -= 1;
  if (k.has('d') || k.has('ArrowRight')) mx += 1;
  if (k.has('w') || k.has('ArrowUp')) my -= 1;
  if (k.has('s') || k.has('ArrowDown')) my += 1;
  const control = {
    mx,
    my,
    sprint: k.has('Shift'),
    pass: input.passEdge,
    shoot: input.shootEdge,
    tackle: input.tackleEdge,
    clickX: undefined,
    clickY: undefined,
  };
  if (input.clicked) {
    control.clickX = input.clicked.x;
    control.clickY = input.clicked.y;
    input.clicked = null;
  }
  input.passEdge = false;
  input.shootEdge = false;
  input.tackleEdge = false;
  return control;
}

// One-step menu edges (tactics board, penalties, screens).
export function pollMenu(input) {
  const menu = {
    left: input.leftEdge,
    right: input.rightEdge,
    confirm: input.confirmEdge,
    click: input.clicked,
  };
  input.leftEdge = false;
  input.rightEdge = false;
  input.confirmEdge = false;
  input.clicked = null;
  return menu;
}
