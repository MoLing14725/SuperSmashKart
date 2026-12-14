const canvas = document.querySelector("#arena");
const ctx = canvas.getContext("2d");
const status = document.querySelector("#status");
const sdk = window.ShortGame;
const speed = 0.16;
const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const keys = new Set();
const displayed = [];
let pointer;
let state;
let lastSent;

function move(dot, controls, dtMs) {
  const { dx, dy } = controls.at(-1) ?? dot;
  const distance = speed * dtMs / (Math.hypot(dx, dy) || 1);
  return {
    dx, dy,
    x: Math.max(12, Math.min(628, dot.x + dx * distance)),
    y: Math.max(12, Math.min(348, dot.y + dy * distance)),
  };
}

function controls(dot) {
  if (pointer) {
    const box = canvas.getBoundingClientRect();
    const direction = delta => Math.abs(delta) > 12 ? Math.sign(delta) : 0;
    return {
      dx: direction((pointer.clientX - box.left) * canvas.width / box.width - dot.x),
      dy: direction((pointer.clientY - box.top) * canvas.height / box.height - dot.y),
    };
  }
  const [left, right, up, down] = arrows.map(key => Number(keys.has(key)));
  return { dx: right - left, dy: down - up };
}

function dotAt(x, y, local) {
  ctx.fillStyle = local ? "#ff5a36" : "#1976d2";
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, 2 * Math.PI);
  ctx.fill();
}

function drawOpponent(seat, x, y, stepMs) {
  const last = displayed[seat] ?? { x, y };
  const dx = x - last.x;
  const dy = y - last.y;
  // Limit the correction when the browser misses a drawing frame.
  const ratio = Math.min(1, 2 * speed * stepMs / (Math.hypot(dx, dy) || 1));
  const dot = { x: last.x + dx * ratio, y: last.y + dy * ratio };
  displayed[seat] = dot;
  dotAt(dot.x, dot.y, false);
}

if (sdk) {
  sdk.rooms.on("state", next => { state = next; });
  try {
    const live = await sdk.rooms.connect({
      predict(data, inputs, dtMs) {
        data.dots[state.seat] = move(data.dots[state.seat], inputs, dtMs);
        return data;
      },
    });
    function draw() {
      requestAnimationFrame(draw);
      const sample = live.sample();
      const predicted = live.predict();
      if (!sample?.from.data || !sample.to.data || !predicted) return;
      const { from, to, alpha } = sample;
      const own = predicted.dots[state.seat];
      const label = { waiting: "Waiting for players…", playing: "Playing", ended: "Round complete" }[state.phase];
      if (status.textContent !== label) {
        status.textContent = label;
        if (state.phase === "playing") sdk.start();
        if (state.phase === "ended") sdk.finish();
      }
      if (state.phase === "playing") {
        const action = controls(own);
        if (lastSent?.dx !== action.dx || lastSent?.dy !== action.dy) {
          lastSent = action;
          void sdk.rooms.send(action).catch(() => { if (lastSent === action) lastSent = undefined; });
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      to.data.dots.forEach((next, seat) => {
        const previous = from.data.dots[seat];
        if (seat === state.seat) dotAt(own.x, own.y, true);
        else drawOpponent(seat, previous.x + (next.x - previous.x) * alpha,
          previous.y + (next.y - previous.y) * alpha, state.stepMs);
      });
    }
    requestAnimationFrame(draw);
  } catch (error) {
    status.textContent = error.message;
  }
}

for (const event of ["keydown", "keyup"]) addEventListener(event, input => {
  if (!arrows.includes(input.key)) return;
  input.preventDefault();
  if (event === "keydown") keys.add(input.key);
  else keys.delete(input.key);
});
canvas.addEventListener("pointerdown", event => {
  canvas.setPointerCapture(event.pointerId);
  pointer = event;
});
canvas.addEventListener("pointermove", event => {
  if (event.pointerId === pointer?.pointerId) pointer = event;
});
canvas.addEventListener("lostpointercapture", event => {
  if (event.pointerId === pointer?.pointerId) pointer = undefined;
});
addEventListener("blur", () => { keys.clear(); pointer = undefined; });
