// EMOTION GROCERY v1.0 — 문자 그림 + 글리치 조각
// 1) '감정' 글자를 보이지 않는 캔버스에 그린 뒤, 칸마다 밝기를 읽어 문자(@ M J / …)로 바꿈
// 2) 문자 몇 개가 계속 다른 문자로 바뀌며 지글거림, 마우스 근처 문자는 분홍으로
// 3) 네모·십자·별 조각과 점선을 흩뿌려 한 칸씩 뛰게 함

const pre = document.querySelector(".ascii");
const bits = document.querySelector(".bits");

const EDGE = "@M@MW"; // 외곽선 문자
const FILL = "JJZJdJ"; // 안쪽 면 문자
const DOT = ".+*:"; // 궤도·별가루 문자
const BAR = "|I|l"; // 바코드 문자

let grid = []; // 칸마다 { type, ch }
let cols = 0;
let rows = 0;
let mouse = { col: -99, row: -99 };

// ---------- 0) 화면 모양에 맞는 판 고르기 ----------
// 작은(폰) / 중간(태블릿·정사각형) / 큰(가로 모니터) 세 판 중 하나를 고르고,
// 판을 화면에 꼭 맞게 통째로 줄이거나 키움. 판 안의 배치와 크기는 늘 같음
const poster = document.querySelector(".poster");
let L; // 지금 판의 설정

// 판마다: 폭 W, 높이 범위, 그림을 놓을 빈자리(판 폭·높이에 대한 비율), 꾸밈
const LAYOUTS = {
  s: { W: 390, H: [700, 860], area: [0.24, 0.27, 1.0, 0.99], orbits: 0, barcode: false, bits: 34, big: 0.9 },
  m: { W: 1000, H: [760, 1350], area: [0.47, 0.05, 1, 0.97], orbits: 1, barcode: true, bits: 40, big: 1.1 },
  l: { W: 1600, H: [880, 1100], area: [0.42, 0.02, 1, 0.98], orbits: 2, barcode: true, bits: 50, big: 1.3 },
};

function fit() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const a = vw / vh;
  const key = vw < 600 || a < 0.72 ? "s" : a < 1.3 ? "m" : "l";
  L = { key, ...LAYOUTS[key] };
  // 판 높이는 화면 비율을 따라가되 범위 안에서만 (위아래 빈 띠를 줄이려고)
  L.H = Math.round(Math.min(L.H[1], Math.max(L.H[0], L.W / a)));
  const k = Math.min(vw / L.W, vh / L.H);
  poster.className = `poster is-${key}`;
  poster.style.setProperty("--W", L.W);
  poster.style.setProperty("--H", L.H);
  poster.style.setProperty("--k", k);
}

// ---------- 1) 문자 그림 만들기 ----------
// '감정' 글자는 세 판 모두 같은 칸 수(FS줄)로 그림 → 글자 모양이 똑같고 칸 크기만 달라짐
const FS = 24;
let fpx = 12; // 한 칸 높이(px, 판 기준)

function build() {
  fit();
  const { W, H } = L;
  const ax = 1 / 0.6; // 고정폭 글자 한 칸은 폭이 높이의 0.6배 → 캔버스에서 가로로 늘려 그림

  // 빈자리(px) 안에 그림(동그라미 폭 ≈ 1.56FS칸, 높이 ≈ 2.3FS줄)이 꽉 차도록 칸 크기 결정
  const [ax0, ay0, ax1, ay1] = L.area;
  const rx0 = ax0 * W, ry0 = ay0 * H, rw = (ax1 - ax0) * W, rh = (ay1 - ay0) * H;
  fpx = Math.min(rw / (1.78 * FS), rh / (2.5 * FS)); // 기울어진 동그라미가 판 밖으로 안 잘리게 여유
  cols = Math.ceil(W / (fpx * 0.6)) + 1;
  rows = Math.ceil(H / fpx) + 1;
  poster.style.setProperty("--fpx", fpx);

  const cv = document.createElement("canvas");
  cv.width = cols;
  cv.height = rows;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, cols, rows);

  // 그림 가운데 (칸 단위, 정수로 맞춰야 판마다 글자 모양이 똑같이 찍힘)
  const cx = Math.round((rx0 + rw / 2) / (fpx * 0.6));
  const cy = Math.round((ry0 + rh / 2) / fpx);
  const fs = FS;
  const pos = [
    ["감", cx + Math.round(0.03 * fs * ax), cy - fs / 2 + 1],
    ["정", cx + Math.round(0.22 * fs * ax), cy + fs / 2 + 2],
  ];

  // '감정' 글자는 8배 큰 캔버스에 그린 뒤, 칸마다 잉크가 절반 이상 찬 곳만 글자 칸으로 씀
  // (작은 캔버스에 바로 그리면 흐릿한 가장자리 때문에 획이 뭉개지고 구멍이 메워짐)
  const ink = glyphMask(pos, fs, ax);

  ctx.save();
  ctx.scale(ax, 1);
  // 왼쪽으로 기울어진 세로 동그라미 (검정 = 외곽선 문자)
  const rx = fs * 0.86;
  const ry = fs * 1.2;
  ctx.lineWidth = Math.max(1, fs / 16);
  ctx.strokeStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(cx / ax, cy, rx, ry, -0.28, 0, Math.PI * 2);
  ctx.stroke();

  // 궤도 (초록 = 점 문자). 기본 두 줄은 세 판 공통, 판이 클수록 가로로 긴 궤도를 더함
  const wide = (cols / ax / 2 / rx) * 1.05; // 판 폭을 가로지르는 배율
  const orbits = [[1.3, 1.12, -0.5], [1.55, 1.02, -0.15]];
  if (L.orbits >= 1) orbits.push([wide, 0.62, 0.12]);
  if (L.orbits >= 2) orbits.push([wide * 0.8, 0.9, -0.06]);
  ctx.strokeStyle = "rgb(0,255,0)";
  ctx.lineWidth = 1;
  orbits.forEach(([kx, ky, rot]) => {
    ctx.beginPath();
    ctx.ellipse(cx / ax, cy, rx * kx, ry * ky, rot, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // 바코드 띠 (빨강 = 바코드 문자): 동그라미 오른쪽 아래
  if (L.barcode) {
    ctx.fillStyle = "rgb(255,0,0)";
    const bw = L.key === "l" ? 16 : 11;
    const bx = Math.min(cols - bw - 2, cx + Math.round(rx * ax * 0.85));
    const by = cy + Math.round(ry * 0.72);
    for (let i = 0; i < bw; i++) {
      if ((i * 7) % 5 < 3) ctx.fillRect(bx + i, by, 1, 6);
    }
  }

  // 칸마다 색을 읽어 종류 정하기
  const data = ctx.getImageData(0, 0, cols, rows).data;
  const dark = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    if (ink[r * cols + c]) return true;
    const i = (r * cols + c) * 4;
    return data[i] < 128 && data[i + 1] < 128;
  };

  grid = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 4;
      let type = "none";
      if (dark(c, r)) {
        const edge = !dark(c - 1, r) || !dark(c + 1, r) || !dark(c, r - 1) || !dark(c, r + 1);
        type = edge ? "edge" : "fill";
      } else if (data[i] > 200 && data[i + 1] < 120) {
        type = "bar";
      } else if (data[i + 1] > 200 && data[i] < 120 && (r + c) % 2 === 0) {
        type = "dot"; // 궤도: 한 칸씩 건너뛰어 점선처럼
      } else if (Math.random() < 0.012) {
        type = "dot"; // 배경 별가루
      }
      grid.push({ type, ch: pick(type) });
    }
  }
  render();
  knockout();
}

// 분홍 글자가 있는 자리의 문자 그림을 비워서, 화면 크기가 어떻든 글자와 그림이 겹치지 않게 함
function knockout() {
  // 문자 그림 전체 상자 → 한 칸의 실제 폭·높이
  const all = document.createRange();
  all.selectNodeContents(pre);
  const box = all.getBoundingClientRect();
  const cw = box.width / cols;
  const ch = box.height / rows;

  document.querySelectorAll(".title, .date, .items dt, .items dd, .credit").forEach((el) => {
    // 블록 전체가 아니라 실제 글자가 차지한 줄 상자들만 가져옴
    const r = document.createRange();
    r.selectNodeContents(el);
    for (const line of r.getClientRects()) {
      // 글자 둘레로 한 칸씩 여유를 두고 비움
      const c0 = Math.max(0, Math.floor((line.left - box.left) / cw) - 1);
      const c1 = Math.min(cols - 1, Math.ceil((line.right - box.left) / cw));
      const r0 = Math.max(0, Math.floor((line.top - box.top) / ch));
      const r1 = Math.min(rows - 1, Math.ceil((line.bottom - box.top) / ch) - 1);
      for (let y = r0; y <= r1; y++) {
        for (let x = c0; x <= c1; x++) {
          grid[y * cols + x] = { type: "none", ch: " " };
        }
      }
    }
  });
  render();
}

// '감정'을 S배 큰 캔버스에 그리고 칸마다 잉크 비율을 재서 글자 칸(1)과 빈 칸(0)을 정함
function glyphMask(pos, fs, ax) {
  const S = 8;
  const cv = document.createElement("canvas");
  cv.width = cols * S;
  cv.height = rows * S;
  const c = cv.getContext("2d", { willReadFrequently: true });
  c.scale(S * ax, S); // 칸 단위로 그리면 알아서 S배로 커짐
  c.fillStyle = "#000";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `${fs}px "Black Han Sans"`;
  pos.forEach(([t, x, y]) => c.fillText(t, x / ax, y));

  // 획을 흰 선으로 살짝 깎아 가늘게 → ㅁ·ㅇ 안쪽 구멍이 칸 몇 줄 이상 확보됨 (모서리는 각지게)
  c.globalCompositeOperation = "destination-out";
  c.lineWidth = fs * 0.07;
  c.lineJoin = "miter";
  pos.forEach(([t, x, y]) => c.strokeText(t, x / ax, y));
  c.globalCompositeOperation = "source-over";

  // '감'의 ㄱ 윗 가로획만 왼쪽으로 길게 늘림
  const bar = findTopBar(fs);
  const [, gx, gy] = pos[0];
  const ext = Math.max(0, bar.left - bar.boxLeft); // 글자 사각형(ㅁ 왼쪽 끝) 밖으로는 안 나가게
  const cut = fs * 0.035; // 깎인 두께만큼 늘린 획도 가늘게
  c.fillRect(gx / ax + bar.left - ext, gy + bar.top + cut, ext + fs * 0.08, bar.bottom - bar.top - cut * 2);

  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  const out = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      let sum = 0;
      for (let y = 0; y < S; y++) {
        let i = ((r * S + y) * cv.width + k * S) * 4 + 3;
        for (let x = 0; x < S; x++, i += 4) sum += d[i];
      }
      out[r * cols + k] = sum / (S * S * 255) >= 0.5 ? 1 : 0;
    }
  }
  return out;
}

// '감'에서 ㄱ 윗 가로획의 왼쪽 끝과 위아래 위치를 찾음 (글자 가운데 기준, 글자크기 fs 단위)
function findTopBar(fs) {
  const S = 200;
  const cv = document.createElement("canvas");
  cv.width = S * 2;
  cv.height = S * 2;
  const c = cv.getContext("2d", { willReadFrequently: true });
  c.font = `${S}px "Black Han Sans"`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("감", S, S);
  const d = c.getImageData(0, 0, S * 2, S * 2).data;
  const on = (x, y) => d[(y * S * 2 + x) * 4 + 3] > 128;

  // 글자 전체의 왼쪽·오른쪽 끝
  let minX = S * 2, maxX = 0;
  for (let y = 0; y < S * 2; y++)
    for (let x = 0; x < S * 2; x++)
      if (on(x, y)) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  const leftZone = minX + (maxX - minX) * 0.3;

  // 왼쪽 30% 구역에서 위에서부터 처음 잉크가 나오는 줄 = ㄱ 윗 가로획
  let top = 0, left = 0;
  find: for (let y = 0; y < S * 2; y++) {
    for (let x = minX; x < leftZone; x++) {
      if (on(x, y)) { top = y; left = x; break find; }
    }
  }
  // 그 줄에서 가장 왼쪽 점, 그리고 획이 아래로 이어지는 두께
  while (left > 0 && on(left - 1, top + 3)) left--;
  let bottom = top;
  while (bottom < S * 2 - 1 && on(left + 3, bottom + 1)) bottom++;

  // 받침 ㅁ의 왼쪽 끝 = 글자 사각형의 왼쪽 경계 (가로획은 여기까지만 늘림)
  let maxY = 0;
  for (let y = 0; y < S * 2; y++) for (let x = 0; x < S * 2; x++) if (on(x, y)) maxY = y;
  let boxLeft = S * 2;
  for (let y = maxY - 10; y <= maxY; y++)
    for (let x = 0; x < S * 2; x++) if (on(x, y)) { boxLeft = Math.min(boxLeft, x); break; }

  const k = fs / S;
  return { left: (left - S) * k, boxLeft: (boxLeft - S) * k, top: (top - S) * k, bottom: (bottom + 1 - S) * k };
}

function pick(type) {
  const set = type === "edge" ? EDGE : type === "fill" ? FILL : type === "dot" ? DOT : type === "bar" ? BAR : " ";
  return set[Math.floor(Math.random() * set.length)];
}

// 글자 배열을 <pre> 안에 써 넣기 (마우스 근처는 <b>로 감싸 분홍색)
function render() {
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r * cols + c];
      const near = Math.abs(c - mouse.col) < 5 && Math.abs(r - mouse.row) < 3;
      out += near && cell.type !== "none" ? `<b>${cell.ch}</b>` : cell.ch;
    }
    out += "\n";
  }
  pre.innerHTML = `<span>${out}</span>`;
}

// ---------- 2) 지글거림: 0.12초마다 문자 2%를 다른 문자로 ----------
setInterval(() => {
  for (let k = 0; k < grid.length * 0.02; k++) {
    const cell = grid[Math.floor(Math.random() * grid.length)];
    if (cell.type !== "none") cell.ch = pick(cell.type);
  }
  render();
}, 120);

document.addEventListener("pointermove", (e) => {
  if (!L) return; // 아직 그림을 안 그렸으면 건너뜀
  // 판이 줄어들어 있으니 판 안의 좌표로 바꿔서 칸을 찾음
  const r = poster.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * L.W;
  const y = ((e.clientY - r.top) / r.height) * L.H;
  mouse.col = Math.floor(x / (fpx * 0.6));
  mouse.row = Math.floor(y / fpx);
});

// ---------- 3) 픽셀 조각과 점선 ----------
const COLORS = ["#e0235f", "#1e5bc6", "#ffd400", "#18a957", "#ff7a00", "#111111"];
const SHAPES = ["", "bit--plus", "bit--star"];

function scatter() {
  bits.innerHTML = "";
  const rand = (a, b) => a + Math.random() * (b - a);

  // 판이 클수록 조각을 더 많이, 판 크기에 맞춰 더 크게
  const count = L.bits;
  const big = L.big;
  poster.style.setProperty("--big", big);

  for (let k = 0; k < count; k++) {
    const el = document.createElement("span");
    el.className = `bit ${SHAPES[k % 3]}`;
    el.style.setProperty("--x", `${rand(0, 100)}%`);
    el.style.setProperty("--y", `${rand(0, 100)}%`);
    el.style.setProperty("--s", `${Math.round(rand(6, 14) * big)}px`);
    el.style.setProperty("--c", COLORS[k % COLORS.length]);
    el.style.setProperty("--t", `${rand(1.5, 4).toFixed(2)}s`);
    el.style.animationDelay = `-${rand(0, 4).toFixed(2)}s`;
    bits.append(el);
  }

  for (let k = 0; k < Math.round(count / 16); k++) {
    const el = document.createElement("span");
    el.className = "trail";
    el.style.setProperty("--x", `${rand(0, 80)}%`);
    el.style.setProperty("--y", `${rand(0, 100)}%`);
    el.style.setProperty("--w", `${rand(15, 45)}%`);
    el.style.setProperty("--r", `${rand(-12, 12)}deg`); // 거의 수평인 점선만
    el.style.setProperty("--c", COLORS[(k + 2) % COLORS.length]);
    bits.append(el);
  }
}

// 폰트가 다 불러와진 뒤에 그려야 '감정' 모양이 제대로 나옴
// 모든 글꼴이 다 불러와진 뒤에 그려야 '감정' 모양과 글자 자리가 정확함
Promise.all([document.fonts.load('100px "Black Han Sans"', "감정"), document.fonts.ready]).then(() => {
  build();
  scatter();
});

// 화면 크기가 바뀌면 다시 그림 (너무 자주 안 하도록 0.2초 기다림)
let timer;
window.addEventListener("resize", () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    build();
    scatter();
  }, 200);
});
