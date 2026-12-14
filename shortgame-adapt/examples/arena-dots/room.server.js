export function initial(seats) {
  return {
    frame: 0,
    dots: Array.from({ length: seats }, (_, seat) => ({
      x: seat % 2 ? 440 : 200, y: seat < 2 ? 110 : 250, dx: 0, dy: 0,
    })),
  };
}

export function view(state) {
  return state;
}

export function step(state, inputs, dtMs, frame) {
  state.frame = frame;
  state.dots.forEach((dot, seat) => {
    for (const action of inputs[seat]) {
      if (!action || ![-1, 0, 1].includes(action.dx) || ![-1, 0, 1].includes(action.dy)) continue;
      dot.dx = action.dx;
      dot.dy = action.dy;
    }
    const distance = 0.16 * dtMs / (Math.hypot(dot.dx, dot.dy) || 1);
    dot.x = Math.max(12, Math.min(628, dot.x + dot.dx * distance));
    dot.y = Math.max(12, Math.min(348, dot.y + dot.dy * distance));
  });
  return { state };
}

export function result(state) {
  return { done: state.frame >= 1500 };
}
