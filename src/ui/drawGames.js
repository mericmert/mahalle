/** Çay glass: ince belli outline, brew then water. */
export function drawPour(g, m, t) {
  const W = 680;
  g.clearRect(0, 0, W, W);
  const top = 120,
    bot = 560,
    H = bot - top,
    half = (k) => 92 + 46 * Math.pow(Math.abs(k - 0.42) / 0.58, 1.6) * (k > 0.42 ? 1 : 0.75),
    y = (k) => bot - k * H;
  const shape = (k0, k1) => {
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const k = k0 + ((k1 - k0) * i) / 30;
      g.lineTo(340 - half(k), y(k));
    }
    for (let i = 30; i >= 0; i--) {
      const k = k0 + ((k1 - k0) * i) / 30;
      g.lineTo(340 + half(k), y(k));
    }
    g.closePath();
  };
  g.fillStyle = 'rgba(248,241,225,.16)';
  shape(0, 1);
  g.fill();
  if (m.level > 0.005) {
    const dem = m.dem ?? m.level,
      dil = m.level > dem ? dem / m.level : 1,
      d = g.createLinearGradient(0, y(m.level), 0, bot);
    d.addColorStop(0, `rgb(${150 + (1 - dil) * 70},${30 + (1 - dil) * 62},${16 + (1 - dil) * 18})`);
    d.addColorStop(1, `rgb(${105 + (1 - dil) * 70},${16 + (1 - dil) * 40},10)`);
    g.fillStyle = d;
    shape(0, Math.max(0.01, m.level));
    g.fill();
    g.fillStyle = 'rgba(255,210,160,.4)';
    g.beginPath();
    g.ellipse(340, y(m.level), half(m.level), 11, 0, 0, 7);
    g.fill();
  }
  if (!m.done) {
    const { lo, hi } = m.band;
    g.fillStyle = 'rgba(242,165,65,.4)';
    g.fillRect(180, y(hi), 320, (hi - lo) * H);
    g.fillStyle = '#ffdca0';
    g.fillRect(180, y(hi), 320, 4);
    g.fillRect(180, y(lo) - 4, 320, 4);
    g.font = '700 28px "Avenir Next",sans-serif';
    g.textAlign = 'left';
    g.fillText(m.stage ? 'su' : 'dem', 512, y((lo + hi) / 2) + 9);
  }
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(255,255,255,.85)';
  shape(0, 1);
  g.stroke();
  g.fillStyle = '#f8f1e1';
  g.beginPath();
  g.ellipse(340, bot + 14, 170, 20, 0, 0, 7);
  g.fill();
  g.fillStyle = '#b3262a';
  g.beginPath();
  g.ellipse(340, bot + 11, 108, 11, 0, 0, 7);
  g.fill();
  if (m.pouring) {
    g.fillStyle = m.stage ? 'rgba(210,235,245,.85)' : '#9c2a14';
    g.fillRect(332 + Math.sin(t * 40) * 1.5, 30, 14, y(m.level) - 30);
  }
}
export function drawBreath(g, m, held) {
  const c = 340,
    r = 95 + m.size * 185,
    p = m.phase();
  g.clearRect(0, 0, 680, 680);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(248,241,225,.35)';
  for (const q of [95, 280]) {
    g.beginPath();
    g.arc(c, c, q, 0, 7);
    g.stroke();
  }
  g.fillStyle = held ? 'rgba(111,191,143,.62)' : 'rgba(120,170,190,.42)';
  g.beginPath();
  g.arc(c, c, r, 0, 7);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#f8f1e1';
  g.stroke();
  g.lineWidth = 9;
  g.strokeStyle = '#f2a541';
  g.beginPath();
  g.arc(c, c, 318, -Math.PI / 2, -Math.PI / 2 + (m.t / m.length) * Math.PI * 2);
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '700 38px "Avenir Next",sans-serif';
  g.textAlign = 'center';
  g.fillText({ in: 'Nefes al', pause: 'Tut', out: 'Nefes ver' }[p.name], c, c + 13);
}
/** Oscilloscope: ZİFİR's wave in red, yours in teal, with the trace closing in around it. */
export function drawTune(g, m) {
  const W = 680,
    c = 340,
    q = m.target;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(9,16,20,.9)';
  g.beginPath();
  g.roundRect(20, 130, 640, 420, 16);
  g.fill();
  g.strokeStyle = 'rgba(37,224,189,.13)';
  g.lineWidth = 2;
  for (let i = 1; i < 8; i++) {
    g.beginPath();
    g.moveTo(20 + i * 80, 130);
    g.lineTo(20 + i * 80, 550);
    g.stroke();
  }
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(20, 130 + i * 70);
    g.lineTo(660, 130 + i * 70);
    g.stroke();
  }
  const wave = (f, a, col, w, dash) => {
    g.beginPath();
    for (let x = 0; x <= 624; x += 4) {
      const y = c - Math.sin((x / 624) * Math.PI * 2 * (1.2 + f * 5) + 0.6) * a * 175;
      x ? g.lineTo(28 + x, y) : g.moveTo(28 + x, y);
    }
    g.setLineDash(dash);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
    g.setLineDash([]);
  };
  wave(q.f, q.a, m.matched ? '#ffd9a0' : '#ff4a39', 7, [18, 10]);
  wave(m.f, m.a, m.matched ? '#9dffe9' : '#25e0bd', m.matched ? 9 : 6, []);
  g.fillStyle = 'rgba(248,241,225,.18)';
  g.fillRect(20, 572, 640, 14);
  g.fillStyle = m.left > 0.35 ? '#f8f1e1' : '#ff4a39';
  g.fillRect(20, 572, 640 * m.left, 14);
  g.font = '700 26px "Avenir Next",sans-serif';
  g.textAlign = 'left';
  g.fillStyle = '#f8f1e1';
  g.fillText('Yakalanmadan kalan süre', 20, 622);
  for (let i = 0; i < m.layers; i++) {
    const x = 640 - (m.layers - 1 - i) * 52;
    g.beginPath();
    g.arc(x, 86, 17, 0, 7);
    g.fillStyle = i < m.layer ? '#25e0bd' : 'rgba(248,241,225,.2)';
    g.fill();
    if (i === m.layer) {
      g.beginPath();
      g.arc(x, 86, 21, -Math.PI / 2, -Math.PI / 2 + Math.min(1, m.hold / m.constructor.HOLD) * Math.PI * 2);
      g.lineWidth = 7;
      g.strokeStyle = '#25e0bd';
      g.stroke();
    }
  }
  g.textAlign = 'left';
  g.fillStyle = '#f8f1e1';
  g.fillText(m.done ? (m.won ? 'Erişim sağlandı' : 'İzin bulundu') : `Katman ${m.layer + 1} / ${m.layers}`, 20, 95);
}
