// 소개 웹사이트의 첫 화면: 게임의 한 판을 그대로 해 본다. tools/site.py가 복사한다.
// 확률은 게임 1라운드와 같다 (한 칸에 1/6의 1.45배). 화면의 숫자는 언제나 진짜다.
// 가운데에서 뻗는 햇살 줄은 그리지 않는다. 화면 전체가 바뀌는 것은 1초에 세 번을 넘기지 않는다.
(() => {
const T = window.WORDS, $ = id => document.getElementById(id);
const SYM = [0, 1, 3, 5, 6, 2], PAY = [0, 0, 15, 35, 60, 95, 160, 300, 800, 3000];
const EACH = 1.45 / 6, KICK = 0.3;
const TONE = {0: "#f5852a", 1: "#6a6180", 3: "#e8559f", 5: "#4f8fe6", 6: "#5cc46a", 2: "#a9d6c8"};
const INK = "#fff4dc", KEY = "#ffd34d", DARK = "#241c3f";
const POSE = {a: 0, sit: 4, loaf: 24, up: 26, down: 28, down2: 30, land: 32, kick: 34, leg: 36};
const BITS = [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 15, 16, 17, 20, 23, 27, 30, 34, 37, 43, 46, 71, 74, 75, 76, 77];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hero = $("hero"), board = $("board"), back = $("back"), front = $("front");
const B = back.getContext("2d"), F = front.getContext("2d");
const art = new Image();
const R = (a, b) => a + Math.random() * (b - a), pickOf = a => a[Math.random() * a.length | 0];
let now = 0, W = 0, H = 0, VW = 0, VH = 0, S = 270, bx = 0, by = 0, heroY = 0;
let cells = Array(9).fill(null), kind = -1, busy = true, over = false, plus = 0, sound = false;
let bits = [], says = [], crowd = [], waits = [], scene = null, shake = 0, level = 0, mouse = {x: -999, y: -999};

const count = () => cells.filter(c => c && c.c === kind).length;
const odds = () => { const n = 9 - count(); return n ? Math.min(0.95, 1 - (1 - EACH) ** n + plus / 100) : 0; };
const wait = s => new Promise(ok => waits.push([now + s, ok]));

// ---- 소리: 켜기 전에는 나지 않는다
let ac;
function beep(f, d = 0.08, at = 0, vol = 0.05, to = 0, type = "square") {
	if (!sound) return;
	const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
	o.type = type; o.frequency.setValueAtTime(f, t);
	if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
	g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
	o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
const note = n => 262 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + (n / 5 | 0));
const meow = (n = 0) => { beep(760 + n * 60, 0.05, 0, 0.05, 1150 + n * 70, "sawtooth"); beep(1150 + n * 70, 0.09, 0.05, 0.05, 800 + n * 50, "sawtooth"); };
const tune = a => a.forEach((f, i) => beep(f, 0.12, i * 0.08));

// ---- 그리기
function cat(g, c, pose, x, y, k, flip = false, dark = 0) {      // x, y = 발 밑 가운데
	const w = ["down", "down2"].includes(pose) ? 10 : (["kick", "leg"].includes(pose) ? 11 : 8), h = w === 10 ? 10 : 8;
	const tall = pose === "sit" || w > 8 ? h : (pose === "loaf" || pose === "land" ? 6 : 7);
	if (flip) { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); x = 0; }
	g.drawImage(art, (POSE[pose] + dark) * 12, c * 12, w, tall, Math.round(x - w * k / 2), Math.round(y - tall * k), w * k, tall * k);
	if (flip) g.restore();
}
function thing(g, i, x, y, k, a = 0) {
	g.save(); g.translate(Math.round(x), Math.round(y)); if (a) g.rotate(a);
	g.drawImage(art, i % 30 * 16, 1200 + (i / 30 | 0) * 12, 16, 12, -8 * k, -6 * k, 16 * k, 12 * k); g.restore();
}
const inkOf = {};
function glyph(s, color) {      // 글자를 작게 찍어 도트로 만든다
	const key = s + color;
	if (inkOf[key]) return inkOf[key];
	const o = document.createElement("canvas"); let g = o.getContext("2d");
	const font = '15px Galmuri, "Noto Sans Thai", "Noto Sans TC", sans-serif';
	g.font = font; o.width = Math.ceil(g.measureText(s).width) + 4; o.height = 24;
	g = o.getContext("2d", {willReadFrequently: true}); g.font = font; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, 2, 12);
	const d = g.getImageData(0, 0, o.width, 24);
	for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
	g.putImageData(d, 0, 0);
	return inkOf[key] = o;
}
function text(g, s, x, y, k, color = INK, edge = DARK) {
	const e = glyph(s, edge), o = glyph(s, color), w = o.width * k, h = 24 * k;
	x = Math.round(x - w / 2); y = Math.round(y - h / 2);
	for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2]]) g.drawImage(e, x + a * k, y + b * k, w, h);
	g.drawImage(o, x, y, w, h);
}
const fit = (s, w, most) => Math.max(1, Math.min(most, Math.floor(w / (glyph(s, INK).width + 4))));

// 도트 무늬. 게임의 gfx/sky.gdshader를 옮긴 것
const RAIN = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#b58cff"];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const packed = {};
const pack = h => packed[h] ??= (([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0)(rgb(h));
const dice = n => { const v = Math.sin(n * 12.9898) * 4375.545; return v - Math.floor(v); };
const mod = (a, b) => ((a % b) + b) % b;
const tiles = {};
function sky(g, id, w, h, mode, look, t, cx, cy, cut = Infinity) {
	const D = 8, c = tiles[id] ??= document.createElement("canvas"), nw = Math.ceil(w / D), nh = Math.ceil(h / D);
	if (c.width !== nw || c.height !== nh) { c.width = nw; c.height = nh; c.g = c.getContext("2d"); c.d = c.g.createImageData(nw, nh); c.p = new Uint32Array(c.d.data.buffer); }
	const P = c.p, [a, b, e] = look.map(pack), rain = RAIN.map(pack);
	for (let j = 0, i = 0; j < nh; j++) for (let q = 0; q < nw; q++, i++) {
		const x = q * D, y = j * D, dx = Math.abs(x - cx), dy = Math.abs(y - cy), gem = (dx + dy) * 0.75;
		if (gem > cut) { P[i] = 0; continue; }
		let o = a, k;
		if (mode === 0) { k = mod(Math.floor(gem / 48 - t * 1.6), 4); o = k < 2 ? a : (k < 3 ? b : e); }
		else if (mode === 2) { k = mod(Math.floor(Math.log(Math.max(dx, dy * 0.8) + 8) * 4 - t * 5), 4); o = k % 2 < 1 ? a : (k < 2 ? b : e); }
		else if (mode === 3) o = rain[mod(Math.floor(Math.max(dx, dy) / 48 - t * 5), 6)];
		else if (mode === 4) { const n = Math.floor(x / 16), r = dice(n + 1), s = mod(y / 460 - t * (1.6 + r) + r * 7, 1); o = s < 0.3 && r > 0.35 ? (r > 0.8 ? e : b) : a; }
		else if (mode === 5) { k = mod(Math.floor((Math.sin(x / 70 + t * 3) + Math.sin(y / 90 - t * 4) + Math.sin((x + y) / 110 + t * 2.2)) * 2.2 + 12), 3); o = k < 1 ? a : (k < 2 ? b : e); }
		else { const n = Math.floor(y / 16), r = dice(n + 3), s = mod(x / 460 + t * (1.4 + 2 * r) + r * 5, 1); o = s < 0.34 ? (r > 0.75 ? e : b) : a; }
		P[i] = o;
	}
	c.g.putImageData(c.d, 0, 0);
	g.drawImage(c, 0, 0, nw * D, nh * D);
}

// ---- 조각과 숫자. 자리는 문서 좌표
function burst(x, y, n, speed, colors, stuff = 0) {
	if (calm) n = Math.min(n, 6);
	for (let i = 0; i < n; i++) {
		const a = R(0, 7), v = R(0.3, 1) * speed;
		bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.5, c: pickOf(colors), s: pickOf([4, 6, 8]), end: now + R(0.5, 1.1), th: i < stuff ? pickOf(BITS) : -1, k: pickOf([2, 3, 4]), a: R(-3, 3)});
	}
	if (bits.length > 700) bits.splice(0, bits.length - 700);
}
const say = (s, x, y, k, c) => says.push({s, x, y, k, c, t: now});
const mid = i => [bx + S * (i % 3 + 0.5) / 3, by + S * ((i / 3 | 0) + 0.5) / 3];

function measure() {
	const h = hero.getBoundingClientRect(), b = board.getBoundingClientRect();
	heroY = h.top + scrollY;
	if (W !== Math.round(h.width) || H !== Math.round(h.height)) {
		W = back.width = Math.round(h.width); H = back.height = Math.round(h.height);
		const k = W < 720 ? 4 : 6, step = 10 * k, n = Math.ceil(W / step) + 1;
		crowd = Array.from({length: n}, (_, i) => ({c: (i * 37 + 11) % 100, x: i * step + R(-6, 6), k, flip: Math.random() < 0.5, t: -9, h: 0, nap: Math.random() < 0.25}));
	}
	if (VW !== innerWidth || VH !== innerHeight) { VW = front.width = innerWidth; VH = front.height = innerHeight; }
	B.imageSmoothingEnabled = F.imageSmoothingEnabled = false;      // 크기를 바꾸면 되돌아간다
	S = b.width; bx = b.left; by = b.top + scrollY;
}

function drawBack() {
	if (!busy || kind < 0) level = kind < 0 ? 0 : count();      // 떨어지는 동안 무늬가 자꾸 바뀌지 않게
	const n = level, g = B, tone = TONE[kind] || "#7d5bd0";
	const deep = "#2f2463", far = Math.max(0, n - 3) * 0.09;
	const look = [deep, mix("#3a2d78", tone, far), mix("#46378c", tone, far * 1.3)];
	sky(g, "back", W, H, calm ? 5 : [5, 5, 5, 5, 0, 6, 2, 4, 2, 0][n], look, calm ? 0 : now * (0.12 + n * 0.035), bx + S / 2, by + S / 2 - heroY);
	// 바닥에 앉은 고양이들
	for (const p of crowd) {
		const near = Math.hypot(mouse.x - p.x, mouse.y - heroY - (H - 40)) < 90;
		if (near && now - p.t > 0.7) hop(p, 60);
		const u = (now - p.t) / 0.55, up = u < 1 ? Math.sin(u * Math.PI) * p.h : 0;
		cat(g, p.c, u < 0.5 ? "up" : u < 1 ? "down" : u < 1.2 ? "land" : p.nap ? "loaf" : "sit", p.x, H - up, p.k, p.flip);
	}
	// 판
	const sx = shake > 0 && !calm ? Math.round(R(-1, 1) * shake) : 0, sy = shake > 0 && !calm ? Math.round(R(-1, 1) * shake) : 0;
	const x0 = Math.round(bx + sx), y0 = Math.round(by - heroY + sy), q = S / 3, k = Math.floor(q / 10);
	g.fillStyle = DARK; g.fillRect(x0 - 12, y0 - 12, S + 24, S + 24);
	for (let i = 0, step = 12, all = Math.floor((S + 12) / step); i < all * 4; i++) {      // 테두리에서 도는 불빛
		const side = i / all | 0, at = (i % all) * step - 6;
		g.fillStyle = mod(i + (calm ? 0 : Math.floor(now * (3 + n))), 3) ? DARK : (i % 2 ? KEY : tone);
		if (side === 0) g.fillRect(x0 + at, y0 - 12, 6, 6); else if (side === 1) g.fillRect(x0 + S + 6, y0 + at, 6, 6);
		else if (side === 2) g.fillRect(x0 + S - at, y0 + S + 6, 6, 6); else g.fillRect(x0 - 12, y0 + S - at, 6, 6);
	}
	g.save(); g.beginPath(); g.rect(x0, y0, S, S); g.clip();
	for (let i = 0; i < 9; i++) {
		const c = cells[i], on = c && c.c === kind && c.down, x = x0 + q * (i % 3), y = y0 + q * (i / 3 | 0);
		g.fillStyle = on ? KEY : "#9dc4dc"; g.fillRect(x + 1, y + 1, q - 2, q - 2);
	}
	for (let i = 0; i < 9; i++) {
		const c = cells[i]; if (!c) continue;
		const x = x0 + q * (i % 3 + 0.5), y = y0 + q * ((i / 3 | 0) + 1) - 4;
		if (c.out) { const u = Math.max(0, now - c.out); cat(g, c.c, "down", x + c.vx * u, y - 260 * u + 1500 * u * u, k); continue; }
		const u = (now - c.from) / c.d;
		if (u < 0) continue;
		if (u < 1) { cat(g, c.c, u * 8 % 2 < 1 ? "down" : "down2", x, y - (1 - u * u) * (y - y0 + q), k); continue; }
		const v = now - c.t, hopping = v < 0.3 ? Math.sin(v / 0.3 * Math.PI) * q * 0.14 : 0;
		cat(g, c.c, u < 1.25 && now - c.from < c.d + 0.12 ? "land" : "sit", x, y - hopping, k, false, !busy || c.c === kind || kind < 0 ? 0 : 1);
	}
	g.restore();
}
function hop(p, h) { if (!calm) { p.t = now; p.h = h * R(0.7, 1.3); } }
const cheer = h => crowd.forEach(p => wait(R(0, 0.26)).then(() => hop(p, h)));

function drawFront(dt) {
	const g = F;
	g.clearRect(0, 0, VW, VH);
	g.save(); g.translate(0, -scrollY);
	bits = bits.filter(b => b.end > now);
	for (const b of bits) {
		b.vy += 1300 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
		if (b.th >= 0) thing(g, b.th, b.x, b.y, b.k); else { g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
	}
	says = says.filter(s => now - s.t < 0.9);
	for (const s of says) text(g, s.s, s.x, s.y - Math.min(1, (now - s.t) * 5) * 26, s.k, s.c);
	g.restore();
	if (scene) {
		const u = now - scene.t;
		if (u >= scene.d) { const s = scene; scene = null; s.ok(); } else scene.draw(g, u, scene.d);
	}
}

// ---- 화면을 통째로 쓰는 장면
const play = (d, draw) => new Promise(ok => { scene = {t: now, d, draw, ok}; });
const iris = (u, d) => { const far = (VW + VH) * 0.4; return Math.min(u / 0.16, (d - u) / 0.16, 1) * far; };
const ease = u => 1 - (1 - Math.min(1, u)) ** 3;

function cut(n) {      // 다섯 마리부터: 커다란 고양이와 숫자
	const c = kind, tone = TONE[c], deep = mix(tone, DARK, 0.45), look = [deep, tone, mix(tone, INK, 0.5)];
	return play([0, 0, 0, 0, 0, 0.6, 0.75, 0.95, 1.2][n], (g, u, d) => {
		const r = iris(u, d);
		sky(g, "cut", VW, VH, [6, 0, 2, 4][n - 5], look, calm ? 0 : u, VW / 2, VH / 2, r);
		if (r < 160) return;
		const k = Math.floor(Math.min(VW / 11, VH / 13)), x = VW / 2 + (1 - ease(u / 0.22)) * VW * 0.7;
		cat(g, c, "sit", x, VH * 0.86, k);
		text(g, String(n), VW / 2, VH * 0.2, Math.floor(VH / 60), KEY);
	});
}
function kickScene(c, add) {      // 지나가던 고양이가 확률을 차 올린다
	const before = Math.round(odds() * 100);
	let hit = false;
	return play(1.25, (g, u, d) => {
		const r = iris(u, d);
		sky(g, "cut", VW, VH, 6, [KEY, "#ffe28a", INK], calm ? 0 : u, VW / 2, VH / 2, r);
		if (r < 160) return;
		const k = Math.floor(Math.min(VW / 21, VH / 20)), go = ease(u / 0.4), y = VH * 0.6;
		if (u > 0.45 && !hit) { hit = true; shake = 14; plus = add; meow(6); beep(120, 0.2, 0, 0.12, 50); paint(); }
		cat(g, c, u > 0.38 && u < 0.8 ? "leg" : "kick", -8 * k + go * (VW * 0.28 + 8 * k), y + k * 3, k);
		const fly = Math.max(0, u - 0.45);
		text(g, (hit ? Math.round(odds() * 100) : before) + "%", VW * 0.66, y - k * 2 - (hit ? Math.sin(Math.min(1, fly / 0.35) * Math.PI) * VH * 0.12 : 0), fit("100%", VW * 0.55, 14), DARK, INK);
		if (hit) text(g, "+" + add + "%", VW / 2, VH * 0.22, fit("+30%", VW * 0.7, 14), "#1f8a4c", INK);
	});
}
function nineScene() {
	const c = kind;
	return play(calm ? 1.6 : 2.6, (g, u, d) => {
		const r = iris(u, d);
		if (calm) { g.fillStyle = KEY; g.fillRect(0, 0, VW, VH); } else sky(g, "cut", VW, VH, 3, [DARK, KEY, INK], u * 0.55, VW / 2, VH / 2, r);
		if (r < 160) return;
		const k = Math.floor(Math.min(VW, VH) / 60), far = Math.min(VW * 0.4, VH * 0.34) * ease(u / 0.5);
		for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + (calm ? 0 : u * 2.4); cat(g, c, i % 2 ? "up" : "down", VW / 2 + Math.cos(a) * far, VH / 2 + Math.sin(a) * far + 4 * k, k, Math.sin(a) > 0); }
		g.fillStyle = DARK; g.fillRect(0, VH / 2 - 70, VW, 140);
		text(g, T.nine, VW / 2, VH / 2, fit(T.nine, VW - 24, 6), KEY);
	});
}
function avalanche(pay) {      // 고양이와 물건이 화면을 채우고, 생선 수가 올라간다
	const k = VW < 720 ? 6 : 10, wide = 9 * k, cols = Math.ceil(VW / wide) + 1, rows = Math.ceil(VH / (6 * k)) + 1, heap = [];
	for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) heap.push({x: x * wide + R(-1, 1) * k * 2, y: VH - y * 6 * k + 2 * k, at: 0.05 + y / rows * 0.9 + R(0, 0.16), c: Math.random() * 100 | 0, th: Math.random() < 0.25 ? pickOf(BITS) : -1, flip: Math.random() < 0.5});
	let last = 0;
	return play(calm ? 1.4 : 2.7, (g, u, d) => {
		if (calm) { g.fillStyle = "#3c2c78"; g.fillRect(0, 0, VW, VH); }
		else for (const p of heap) {
			const v = (u - p.at) / 0.4, off = Math.max(0, u - d + 0.5);
			if (v < 0) continue;
			const y = p.y - (v < 1 ? (1 - v * v) * VH * 1.1 : 0) + off * off * VH * 5;
			if (p.th >= 0) thing(g, p.th, p.x, y - 4 * k, k); else cat(g, p.c, v < 1 ? "down" : "sit", p.x, y, k, p.flip);
		}
		if (u < 0.5 || u > d - 0.25) return;
		const n = Math.round(pay * ease((u - 0.5) / 1.1));
		if (n !== last && now * 20 % 1 < 0.4) beep(500 + 900 * n / pay, 0.04, 0, 0.03); last = n;
		g.fillStyle = DARK; g.fillRect(0, VH / 2 - 64, VW, 128);
		text(g, String(n), VW / 2, VH / 2, fit(String(pay), VW - 60, 6), KEY);
	});
}

// ---- 한 판
function paint() {
	const n = kind < 0 ? 0 : count(), pay = PAY[n];
	$("odds").textContent = kind < 0 || over || n === 9 ? "" : Math.round(odds() * 100) + "%";
	document.querySelectorAll("#pay span").forEach((e, i) => e.classList.toggle("on", !over && i + 2 === n));
	$("keep").querySelector("b").textContent = pay || "";
	$("more").querySelector("b").textContent = n < 9 ? PAY[n + 1] + "+" : "";
	$("more").disabled = $("keep").disabled = busy;
	$("round").hidden = over; $("again").hidden = !over;
}
async function drop(list) {      // [칸, 고양이]들을 아래 줄부터
	let n = kind < 0 ? 0 : count(), got = 0;
	for (const [i, c] of list) {
		cells[i] = {c, from: now, d: 0.26, t: -9};
		const slow = list.length < 4 && kind >= 0;
		if (slow) cells[i].d = 0.5;
		await wait(slow ? 0.5 : kind < 0 ? 0.09 : 0.2);
		const land = () => { const o = cells[i]; if (!o || o.c !== c) return; o.down = true; const [x, y] = mid(i); burst(x, y + S / 7, 5, 160, ["#fff4dc", "#9dc4dc"]); beep(170, 0.05, 0, 0.04, 90); };
		if (kind < 0) wait(0.17).then(land); else { if (!slow) await wait(0.07); land(); }
		if (kind >= 0 && c === kind) {
			got++; n++;
			const [x, y] = mid(i);
			shake = 4 + n; meow(n); beep(note(n + 3), 0.16, 0.02, 0.05); cells[i].t = now;
			burst(x, y, 14 + n * 5, 260 + n * 45, [KEY, INK, TONE[kind]], n);
			say(String(n), x, y - 20, 3 + (n > 5) + (n > 7), KEY);
			cheer(20 + n * 8); paint();
			if (got > 1) say("x" + got, bx + S / 2, by - 6, 3, INK);
			await wait(0.16);
		}
	}
	return got;
}
async function start() {
	busy = true; over = false; plus = 0; kind = -1; paint();
	if (cells[0]) { cells.forEach(c => { if (c && !c.out) { c.out = now; c.vx = R(-120, 120); } }); await wait(0.45); }
	cells.fill(null);
	const nine = () => Array.from({length: 9}, () => pickOf(SYM)), most = a => Math.max(...SYM.map(c => a.filter(v => v === c).length));
	let g = nine();
	if (Math.random() < 0.6) { const h = nine(); if (most(h) > most(g)) g = h; }      // 게임 1라운드와 같다
	await drop([6, 7, 8, 3, 4, 5, 0, 1, 2].map(i => [i, g[i]]));
	await wait(0.35);
	kind = SYM.find(c => g.filter(v => v === c).length === most(g));
	cells.forEach(c => { c.down = true; if (c.c === kind) c.t = now; });
	meow(count()); busy = false; paint();
	if (count() === 9) await finish();
}
async function more() {
	if (busy || over || count() === 9) return;
	busy = true; paint();
	const free = cells.map((c, i) => c.c === kind ? -1 : i).filter(i => i >= 0).sort((a, b) => b - a);
	if (free.length <= 4 && Math.random() < KICK) await kickScene(pickOf(SYM.filter(c => c !== kind)), 10 + (Math.random() * 21 | 0));
	const p = odds(), each = 1 - (1 - p) ** (1 / free.length);      // 화면의 확률이 그대로 되게 칸마다 나눈다
	free.forEach(i => { cells[i].out = now; cells[i].vx = R(-160, 160); }); beep(320, 0.18, 0, 0.05, 110);
	await wait(0.4);
	free.forEach(i => cells[i] = null);
	const others = SYM.filter(c => c !== kind), was = count();
	const got = await drop(free.map(i => [i, Math.random() < each ? kind : pickOf(others)]));
	plus = 0;
	if (!got) return miss();
	const n = was + got;
	if (n === 9) { await wait(0.2); return finish(); }
	if (n >= 5) { tune([note(n), note(n + 2), note(n + 4)]); await cut(n); }
	busy = false; paint();
}
async function miss() {
	beep(300, 0.35, 0, 0.06, 80); shake = 10;
	say(T.miss, bx + S / 2, by + S / 2, fit(T.miss, S, 4), "#ff8f80");
	cells.forEach(c => { c.out = now + R(0, 0.12); c.vx = R(-300, 300); });
	await wait(0.95);
	cells.fill(null); kind = -1; over = true; busy = false; paint(); $("again").focus({preventScroll: true});
}
async function finish() {
	if (over) return;
	const n = count(), pay = PAY[n];
	busy = true; paint();
	if (n === 9) { tune([523, 659, 784, 1047, 784, 1047, 1319, 1568, 2093]); await nineScene(); }
	if (n >= 5) await avalanche(pay);
	else { burst(bx + S / 2, by + S / 2, 30 + n * 20, 620, [KEY, INK, TONE[kind]], 12 + n * 8); tune([note(4), note(6), note(8)]); cheer(90); say("+" + pay, bx + S / 2, by + S / 2, 6, KEY); await wait(0.9); }
	burst(VW / 2, scrollY + VH * 0.4, n >= 5 ? 140 : 0, 800, [KEY, INK, TONE[kind]], 40); cheer(120);
	over = true; busy = false; paint(); $("again").focus({preventScroll: true});
}

// ---- 손
$("more").onclick = more;
$("keep").onclick = () => { if (!busy) finish(); };
$("again").onclick = () => { if (!busy) start(); };
$("sound").onclick = () => {
	sound = !sound; ac ??= new AudioContext(); ac.resume();
	$("sound").textContent = sound ? T.off : T.on; $("sound").setAttribute("aria-pressed", sound); if (sound) meow(3);
};
addEventListener("pointermove", e => mouse = {x: e.clientX, y: e.clientY + scrollY}, {passive: true});
hero.addEventListener("click", e => {      // 아무 데나 눌러도 터진다
	if (e.target.closest("a, button")) return;
	const x = e.clientX, y = e.clientY + scrollY, i = Math.floor((x - bx) / S * 3) + Math.floor((y - by) / S * 3) * 3;
	if (x > bx && x < bx + S && y > by && y < by + S) { const c = cells[i]; if (c && c.down && !c.out) { c.t = now; meow(i); burst(x, y, 8, 260, [INK, KEY]); } return; }
	burst(x, y, 26, 480, [KEY, INK, ...Object.values(TONE)], 12); beep(note(Math.random() * 10 | 0), 0.12);
	crowd.forEach(p => { if (Math.abs(p.x - x) < 200) hop(p, 130); });
});

let prev = 0;
function frame(ms) {
	const dt = Math.min(0.05, (ms - prev) / 1000 || 0); prev = ms; now += dt;
	measure();
	shake = Math.max(0, shake - dt * 40);
	if (scrollY < heroY + H) drawBack();
	drawFront(dt);
	const due = waits.filter(w => w[0] <= now); waits = waits.filter(w => w[0] > now); due.forEach(w => w[1]());
	requestAnimationFrame(frame);
}
art.onload = () => { measure(); requestAnimationFrame(frame); (document.fonts ? document.fonts.load("15px Galmuri", "0") : Promise.resolve()).finally(start); };
art.src = window.ART;
})();
