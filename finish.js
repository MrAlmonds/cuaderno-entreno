'use strict';
/* FORJA: resumen al terminar una sesión y su cartel para compartir. */

/* La sesión anterior del mismo día de la misma rutina, para comparar. */
function comparableSession(sess) {
  const all = sortedSessions(), i = all.findIndex(x => x.id === sess.id);
  for (let k = i - 1; k >= 0; k--) { const x = all[k]; if (x.day === sess.day && x.rid === sess.rid && sess.day !== 'LIBRE') return x; }
  return null;
}
function finishData(m) {
  const sess = S.sessions.find(x => x.id === m.id), prev = sess ? comparableSession(sess) : null;
  const diff = (cur, old, unit) => prev == null || old == null || cur == null ? '' : (cur === old ? T('igual') : (cur > old ? '+' : '−') + fmt(Math.abs(cur - old), 0) + unit);
  const rows = [
    [T('Duración'), m.dur ? m.dur + ' min' : '—', prev ? diff(m.dur, prev.dur, ' min') : ''],
    [T('Series'), String(m.sets), prev ? diff(m.sets, nSets(prev), '') : ''],
    [T('Volumen'), fmt(m.vol, 0) + ' kg', prev ? diff(Math.round(m.vol), Math.round(vol(prev)), ' kg') : ''],
    [T('Récords'), String(m.prs.length), '']
  ];
  return { sess, prev, rows };
}
/* Comparación de una sesión del historial con la anterior del mismo día. */
function compareHtml(x) {
  const p = comparableSession(x); if (!p) return '';
  const d = (a, b, u) => a === b ? T('igual') : (a > b ? '+' : '−') + fmt(Math.abs(a - b), 0) + u;
  return '<p class="scmp">' + T('Frente al {f}', { f: fdate(p.date) }) + ': ' + T('series') + ' ' + d(nSets(x), nSets(p), '') + ', ' + T('volumen') + ' ' + d(Math.round(vol(x)), Math.round(vol(p)), ' kg') + '</p>';
}
function finishHtml(m) {
  const d = finishData(m);
  let h = '<section class="finishcard" aria-labelledby="fint"><div class="fhd"><span class="fsym" aria-hidden="true">' + symbolSvg() + '</span><p>' + T('Sesión completada') + '</p></div><h2 id="fint">' + esc(m.name) + '</h2>';
  h += '<dl class="frows">' + d.rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd><dd class="fd">' + r[2] + '</dd></div>').join('') + '</dl>';
  h += '<p class="fcmp">' + (d.prev ? T('Comparado con tu {d} del {f}.', { d: esc(dayName(d.prev.day, d.prev)), f: fdate(d.prev.date) }) : T('Primera vez que registras esta sesión: la próxima podrás compararla.')) + '</p>';
  if (m.prs.length) h += '<ul class="fprs">' + m.prs.map(p => '<li><b>' + ico('pr') + esc(exName(p.n)) + '</b><span>' + esc(p.txt) + '</span></li>').join('') + '</ul>';
  h += kcSessionHtml(d.sess);
  h += '<div class="factions">' + (m.id ? '<button class="btn" data-act="poster">' + T('Compartir imagen') + '</button><button class="link" data-act="sharesess" data-id="' + esc(m.id) + '">' + T('Compartir como texto') + '</button>' : '') + '<button class="link" data-act="dismiss">' + T('Cerrar') + '</button></div></section>';
  return h;
}
/* El símbolo tal como se entregó (brand/simbolo.svg). */
const SYMBOL_PATH = 'M24 39L20 27C16 14 25 5 38 5H62C75 5 84 14 80 27L76 39C85 46 90 56 90 67Q90 82 76 94H67L66 90L61 85C56 78 61 67 82 65V56H36V59H16C23 66 31 69 39 70C46 71 48 80 45 85L39 90L38 94H24Q10 82 10 67C10 56 15 46 24 39ZM35 33Q50 29 65 33L68 24Q70 16 61 16H39Q30 16 32 24Z';
function symbolSvg() { return '<svg viewBox="0 0 100 100"><path fill="currentColor" fill-rule="evenodd" d="' + SYMBOL_PATH + '"/></svg>'; }

/* Cartel 1080 x 1350 con los colores de la marca. */
const token = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
async function drawPoster(m) {
  const d = finishData(m), c = document.createElement('canvas'), W = 1080, H = 1350; c.width = W; c.height = H;
  const g = c.getContext('2d'), F = 'Archivo, system-ui, sans-serif', MONO = '"IBM Plex Mono", monospace';
  try { await Promise.all([document.fonts.load('800 100px Archivo'), document.fonts.load('600 40px "IBM Plex Mono"')]); } catch (e) { /* se usa la fuente del sistema */ }
  g.fillStyle = token('--forge-graphite'); g.fillRect(0, 0, W, H);
  g.fillStyle = token('--forge-blue'); g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 300); g.lineTo(0, 300 + W * Math.tan(14 * Math.PI / 180)); g.fill();
  g.save(); g.translate(80, 70); g.scale(2.2, 2.2); g.fillStyle = '#FFFFFF'; g.fill(new Path2D(SYMBOL_PATH), 'evenodd'); g.restore();
  const fit = (text, size, weight, max) => { let s = size; do { g.font = weight + ' ' + s + 'px ' + F; s -= 4; } while (g.measureText(text).width > max && s > 24); };
  g.fillStyle = '#F7F9FC'; g.textBaseline = 'alphabetic';
  fit(m.name, 108, 800, W - 160); g.fillText(m.name, 80, 670);
  g.font = '500 34px ' + MONO; g.fillStyle = '#C9CACE'; g.fillText(d.sess ? flong(d.sess.date) : '', 80, 730);
  d.rows.forEach((r, i) => {
    const y = 850 + i * 110;
    g.fillStyle = '#4C4F55'; g.fillRect(80, y - 74, W - 160, 2);
    g.fillStyle = '#F7F9FC'; g.font = '450 40px ' + F; g.fillText(r[0], 80, y);
    g.textAlign = 'right'; g.font = '800 68px ' + F; g.fillText(r[1], W - 300, y);
    g.font = '600 30px ' + MONO; g.fillStyle = '#C9CACE'; g.fillText(r[2], W - 80, y); g.textAlign = 'left';
  });
  g.fillStyle = token('--forge-polar'); g.font = 'italic 800 52px ' + F; g.fillText('FORJA', 80, H - 60);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
async function sharePoster() {
  const m = ui.summary; if (!m) return;
  const blob = await drawPoster(m); if (!blob) return;
  const file = new File([blob], 'forja-' + today() + '.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
