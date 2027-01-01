/** Pictures of the hacking games in breakers.js, on a 680 x 680 canvas. */
const W = 680,
  C = 340,
  TEAL = '#25e0bd',
  RED = '#ff4a39',
  CREAM = '#f8f1e1';

/** Background, solved layers and time left, shared by all three. */
function frame(g, m) {
  g.clearRect(0, 0, W, W);
  g.fillStyle = m.flash > 0 ? 'rgba(70,14,12,.92)' : 'rgba(9,16,20,.9)';
  g.beginPath();
  g.roundRect(10, 38, 660, 604, 16);
  g.fill();
  g.font = '700 22px "Avenir Next",sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = CREAM;
  g.fillText(m.done ? (m.won ? 'Erişim sağlandı' : 'İzin bulundu') : `Katman ${m.layer + 1} / ${m.layers}`, 12, 25);
  for (let i = 0; i < m.layers; i++) {
    g.beginPath();
    g.arc(656 - (m.layers - 1 - i) * 30, 18, 10, 0, 7);
    g.fillStyle = i < m.layer ? TEAL : 'rgba(248,241,225,.22)';
    g.fill();
  }
  g.fillStyle = 'rgba(248,241,225,.18)';
  g.fillRect(10, 654, 660, 14);
  g.fillStyle = m.left > 0.35 ? CREAM : RED;
  g.fillRect(10, 654, 660 * m.left, 14);
}
export function drawRing(g, m) {
  frame(g, m);
  const R = 205,
    at = (a) => a - Math.PI / 2;
  g.lineCap = 'butt';
  g.lineWidth = 46;
  g.strokeStyle = 'rgba(37,224,189,.14)';
  g.beginPath();
  g.arc(C, C, R, 0, 7);
  g.stroke();
  g.strokeStyle = m.inside ? '#9dffe9' : TEAL;
  g.beginPath();
  g.arc(C, C, R, at(m.gap - m.half), at(m.gap + m.half));
  g.stroke();
  const a = at(m.angle),
    x = Math.cos(a),
    y = Math.sin(a);
  g.strokeStyle = m.inside ? '#fff' : RED;
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(C + x * (R - 42), C + y * (R - 42));
  g.lineTo(C + x * (R + 42), C + y * (R + 42));
  g.stroke();
  // A padlock in the middle that opens layer by layer
  g.lineWidth = 16;
  g.strokeStyle = CREAM;
  const up = m.won ? 34 : 0;
  g.beginPath();
  g.moveTo(C - 34, C - 6 - up);
  g.lineTo(C - 34, C - 34 - up);
  g.arc(C, C - 34 - up, 34, Math.PI, 0);
  g.lineTo(C + 34, C - 6);
  g.stroke();
  g.fillStyle = CREAM;
  g.beginPath();
  g.roundRect(C - 56, C - 10, 112, 84, 12);
  g.fill();
  g.fillStyle = '#14202a';
  g.beginPath();
  g.arc(C, C + 30, 12, 0, 7);
  g.fill();
}
export function drawEcho(g, m) {
  frame(g, m);
  const lit = m.lit;
  for (let d = 0; d < 4; d++) {
    const a = (d * Math.PI) / 2 - Math.PI / 2;
    g.save();
    g.translate(C + Math.cos(a) * 185, C + Math.sin(a) * 185);
    g.rotate(a + Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -78);
    g.lineTo(84, 18);
    g.lineTo(38, 18);
    g.lineTo(38, 74);
    g.lineTo(-38, 74);
    g.lineTo(-38, 18);
    g.lineTo(-84, 18);
    g.closePath();
    g.fillStyle = lit === d ? (m.showing ? RED : '#9dffe9') : 'rgba(37,224,189,.16)';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = m.showing ? 'rgba(255,74,57,.5)' : TEAL;
    g.stroke();
    g.restore();
  }
  g.textAlign = 'center';
  g.fillStyle = CREAM;
  g.font = '700 30px "Avenir Next",sans-serif';
  g.fillText(m.done ? '' : m.showing ? 'İzle' : 'Tekrarla', C, C - 4);
  const n = m.list.length;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(C + (i - (n - 1) / 2) * 24, C + 26, 7, 0, 7);
    g.fillStyle = !m.showing && i < m.at ? TEAL : 'rgba(248,241,225,.25)';
    g.fill();
  }
}
export function drawRoute(g, m) {
  frame(g, m);
  const N = m.walls.length,
    o = W * 0.06,
    c = (W * 0.88) / N,
    cell = (x, y, col, pad = 4, r = 8) => {
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(o + x * c + pad, o + y * c + pad, c - pad * 2, c - pad * 2, r);
      g.fill();
    };
  for (let x = 0; x < N; x++)
    for (let y = 0; y < N; y++) cell(x, y, m.walls[x][y] ? 'rgba(120,134,142,.55)' : 'rgba(37,224,189,.09)');
  for (const q of m.guards) {
    for (let y = 0; y < N; y++) cell(q.x, y, 'rgba(255,74,57,.13)');
    cell(q.x, q.y, RED, 13, 30);
  }
  g.strokeStyle = CREAM;
  g.lineWidth = 6;
  g.setLineDash([12, 8]);
  g.strokeRect(o + m.goal.x * c + 9, o + m.goal.y * c + 9, c - 18, c - 18);
  g.setLineDash([]);
  g.fillStyle = CREAM;
  g.font = '700 18px "Avenir Next",sans-serif';
  g.textAlign = 'center';
  g.fillText('çıkış', o + (m.goal.x + 0.5) * c, o + (m.goal.y + 0.5) * c + 6);
  cell(m.x, m.y, m.won ? '#9dffe9' : TEAL, 15, 10);
}
