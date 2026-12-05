const socket = io();
const $ = id => document.getElementById(id);
let state = null, me = null, keys = {}, lastMove = 0, lastAttack = 0;
let stickVec = { x: 0, y: 0 };
const canvas = $("arena"), ctx = canvas.getContext("2d");
const mapCanvas = $("minimap"), mapCtx = mapCanvas.getContext("2d");

socket.on("connect", () => $("lobbyMsg").textContent = "서버 연결 완료");
socket.on("connect_error", () => $("lobbyMsg").textContent = "서버 연결 실패 — 서버를 실행해 주세요.");

$("create").onclick = () => socket.emit("createRoom", { name: $("name").value }, result);
$("join").onclick = () => socket.emit("joinRoom", { name: $("name").value, code: $("roomCode").value }, result);
$("startGame").onclick = () => socket.emit("startRoom", r => {
  if (!r.ok) $("waitingMsg").textContent = r.error;
});

function result(r) {
  if (!r.ok) { $("lobbyMsg").textContent = r.error; return; }
  me = r.playerId;
  $("lobby").hidden = true;
  $("waitingRoom").hidden = false;
  $("waitingCode").textContent = r.code;
  $("roomLabel").textContent = r.code;
  $("startGame").hidden = !r.isHost;
  $("waitingMsg").textContent = r.isHost ? "방장이야! 참가자가 모이면 시작을 눌러 줘." : "방장이 시작할 때까지 기다려 줘.";
}

socket.on("state", s => {
  state = s;
  renderHud();
  if (s.started) {
    $("waitingRoom").hidden = true;
    $("game").hidden = false;
  } else {
    $("waitingRoom").hidden = false;
    $("game").hidden = true;
  }
});

function renderHud() {
  if (!state) return;
  $("players").textContent = state.players.length + " / 5";
  $("waitingCount").textContent = state.players.length + " / 5";
  $("waitingPlayers").innerHTML = state.players.map(p =>
    '<div class="waitingPlayer"><span>✦ ' + esc(p.name) + '</span>' +
    (p.id === state.hostId ? '<b class="hostTag">방장</b>' : '<span>참가자</span>') + '</div>'
  ).join("");
  $("party").innerHTML = state.players.map(p =>
    '<div class="member">✦ ' + esc(p.name) + ' <b>' + p.hp + '/' + p.maxHp + ' HP</b></div>'
  ).join("");
  const p = state.players.find(x => x.id === me);
  $("coins").textContent = p?.coins || 0;
  $("startGame").hidden = state.started || state.hostId !== me;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

const stick = $("stick"), knob = $("knob");
let dragging = false;
function stickMove(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const len = Math.hypot(dx, dy), max = 35;
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  stickVec = { x: dx / max, y: dy / max };
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
stick.addEventListener("pointerdown", e => { dragging = true; stick.setPointerCapture(e.pointerId); stickMove(e); });
stick.addEventListener("pointermove", e => { if (dragging) stickMove(e); });
function release() {
  dragging = false; stickVec = { x: 0, y: 0 };
  knob.style.transform = "translate(0,0)";
}
stick.addEventListener("pointerup", release);
stick.addEventListener("pointercancel", release);

function autoAttack() {
  if (!state || !state.started || Date.now() - lastAttack < 450) return;
  lastAttack = Date.now();
  const p = state.players.find(x => x.id === me);
  if (!p) return;
  const target = state.enemies
    .filter(e => Math.hypot(e.x - p.x, e.y - p.y) < 145)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (target) socket.emit("attack", { targetId: target.id });
}

function loop() {
  requestAnimationFrame(loop);
  if (!state || !me || !state.started) return;
  const dxRaw = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stickVec.x;
  const dyRaw = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stickVec.y;
  let dx = dxRaw, dy = dyRaw;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  const p = state.players.find(x => x.id === me);
  if (p && (dx || dy) && Date.now() - lastMove > 45) {
    lastMove = Date.now();
    socket.emit("move", { x: p.x + dx * 13, y: p.y + dy * 13 });
  }
  autoAttack();
  draw();
}

function draw() {
  ctx.clearRect(0, 0, 900, 600);
  ctx.fillStyle = "#1c2c47";
  ctx.fillRect(0, 0, 900, 600);
  ctx.strokeStyle = "#2c3e5d";
  ctx.lineWidth = 1;
  for (let x = 0; x < 900; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 600); ctx.stroke(); }
  for (let y = 0; y < 600; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(900, y); ctx.stroke(); }
  ctx.fillStyle = "#314a62";
  for (let i = 0; i < 14; i++) {
    const x = (i * 137 + 40) % 880, y = (i * 83 + 60) % 580;
    ctx.beginPath(); ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  if (!state) return;
  const meP = state.players.find(p => p.id === me);
  const camX = meP ? Math.max(0, Math.min(900, meP.x / 2 - 450)) : 0;
  const camY = meP ? Math.max(0, Math.min(600, meP.y / 2 - 300)) : 0;
  function pos(o) { return { x: o.x / 2 - camX, y: o.y / 2 - camY }; }

  for (const e of state.enemies) {
    const q = pos(e);
    ctx.fillStyle = "#74d9a0";
    ctx.beginPath(); ctx.arc(q.x, q.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#20334a"; ctx.fillRect(q.x - 17, q.y - 25, 34, 5);
    ctx.fillStyle = "#ff758d"; ctx.fillRect(q.x - 17, q.y - 25, 34 * e.hp / e.maxHp, 5);
  }
  for (const p of state.players) {
    const q = pos(p);
    ctx.fillStyle = p.id === me ? "#ffd36f" : "#91a5ff";
    ctx.beginPath(); ctx.arc(q.x, q.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#26314a"; ctx.beginPath(); ctx.arc(q.x, q.y - 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(p.name, q.x, q.y - 23);
  }
  drawMinimap();
}

function drawMinimap() {
  mapCtx.clearRect(0, 0, 150, 100);
  mapCtx.fillStyle = "#17243a"; mapCtx.fillRect(0, 0, 150, 100);
  mapCtx.strokeStyle = "#52658e"; mapCtx.strokeRect(.5, .5, 149, 99);
  if (!state) return;
  for (const e of state.enemies) {
    mapCtx.fillStyle = "#ff718b";
    mapCtx.beginPath(); mapCtx.arc(e.x / 12, e.y / 12, 2.2, 0, Math.PI * 2); mapCtx.fill();
  }
  for (const p of state.players) {
    mapCtx.fillStyle = p.id === me ? "#ffd36f" : "#91a5ff";
    mapCtx.beginPath(); mapCtx.arc(p.x / 12, p.y / 12, 3, 0, Math.PI * 2); mapCtx.fill();
  }
}

loop();
