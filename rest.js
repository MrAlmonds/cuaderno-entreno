'use strict';
/* Cuaderno de entreno: avisos del descanso (sonido, vibración, destello y pantalla bloqueada).

   Una web no puede dibujar su propio contador en la pantalla bloqueada. Con restNotify (opcional), al bloquear el móvil
   una notificación enseña la hora a la que termina el descanso, sin cortar la música. */

const REST_RATE = 16000;
const REST_VIBRATION = [500, 150, 500, 150, 500, 150, 800];

/* Tres tandas de dos tonos agudos, casi al máximo de volumen y con armónicos para que destaquen sobre la música. */
const ALARM_PCM = (() => {
  const notes = [[1320, 0], [1760, 0.16], [1320, 0.62], [1760, 0.78], [1320, 1.24], [1760, 1.40], [2093, 1.56]];
  const dur = 0.15, out = new Float32Array(Math.ceil((1.56 + 0.4) * REST_RATE));
  notes.forEach(([f, at], k) => {
    const len = Math.round((k === notes.length - 1 ? 0.38 : dur) * REST_RATE), start = Math.round(at * REST_RATE), ramp = REST_RATE * 0.005;
    for (let i = 0; i < len; i++) {
      const env = Math.min(1, i / ramp, (len - i) / ramp), p = 2 * Math.PI * f * i / REST_RATE;
      out[start + i] = 0.97 * env * Math.tanh(2.5 * (Math.sin(p) + 0.35 * Math.sin(3 * p)));
    }
  });
  return out;
})();

/* La alarma como WAV mono de 16 bits. */
function alarmWav() {
  const n = ALARM_PCM.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), pcm = new Int16Array(buf, 44);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, REST_RATE, true); v.setUint32(28, REST_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) pcm[i] = ALARM_PCM[i] * 32767;
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/* iOS 16.4+: 'transient' suena por encima de la música. */
function audioSessionType(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* sin soporte */ } }

/* ---------- alarma ---------- */
let alarmEl = null, alarmBuf = null;
function webAudioAlarm() {
  try {
    const ac = ui.ac; if (!ac) return; if (ac.state !== 'running') ac.resume();
    if (!alarmBuf) { alarmBuf = ac.createBuffer(1, ALARM_PCM.length, REST_RATE); alarmBuf.getChannelData(0).set(ALARM_PCM); }
    const src = ac.createBufferSource(); src.buffer = alarmBuf; src.connect(ac.destination); src.start();
  } catch (e) { /* sin audio */ }
}
function playAlarm() {
  /* En Android un audio de menos de 5 s baja el volumen de la música mientras suena (Web Audio no lo hace).
     En iOS un <audio> fuera de un toque está bloqueado, así que se usa Web Audio con sesión 'transient'. */
  if (navigator.audioSession) { audioSessionType('transient'); webAudioAlarm(); return; }
  try {
    if (!alarmEl) alarmEl = new Audio(alarmWav());
    alarmEl.currentTime = 0;
    const p = alarmEl.play(); if (p && p.catch) p.catch(webAudioAlarm);
  } catch (e) { webAudioAlarm(); }
}
function flashScreen() {
  const el = $('#flash'); if (!el) return;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
function alarm() {
  if (!S.settings.sound) return;
  try { navigator.vibrate && navigator.vibrate(REST_VIBRATION); } catch (e) { /* sin vibración */ }
  flashScreen();
  playAlarm();
}

/* ---------- notificación ---------- */
function clockAt(ms) { return new Date(ms).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
function canNotify() { return !!S.settings.restNotify && 'Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator; }
async function restNotification(title, opts) {
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, Object.assign({ tag: 'rest', icon: 'icon-192.png', badge: 'icon-192.png' }, opts));
  } catch (e) { /* sin notificaciones */ }
}
async function closeRestNotification() {
  if (!('serviceWorker' in navigator)) return;
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) (await reg.getNotifications({ tag: 'rest' })).forEach(n => n.close()); } catch (e) { /* nada */ }
}
/* Al bloquear el móvil o cambiar de app: hora a la que termina. */
function notifyRunning() {
  const t = ui.timer; if (!t || t.end <= Date.now() || !canNotify()) return;
  restNotification(T('Descanso hasta las {h}', { h: clockAt(t.end) }), { body: t.next ? T('Siguiente') + ': ' + t.next : t.label, silent: true });
}
/* Al terminar, si la app no está a la vista (en iPhone la web suele estar suspendida y esto no llega a ejecutarse). */
function notifyDone(t) {
  if (document.visibilityState !== 'hidden' || !canNotify() || Date.now() - t.end > 60000) return;
  const loud = !!S.settings.sound;
  restNotification(T('Descanso terminado'), Object.assign({ body: t.next ? T('Siguiente') + ': ' + t.next : t.label, renotify: true, silent: !loud }, loud ? { vibrate: REST_VIBRATION } : {}));
}
async function setRestNotify(on) {
  if (!on) { S.settings.restNotify = false; save(); closeRestNotification(); return; }
  let p = 'unsupported';
  try { if ('Notification' in window && 'serviceWorker' in navigator) p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; } catch (e) { /* sin permiso */ }
  S.settings.restNotify = p === 'granted'; save(); render();
  if (p === 'unsupported') toast(T('Este navegador no permite notificaciones. En iPhone, añade primero la app a la pantalla de inicio.'));
  else if (p !== 'granted') toast(T('Las notificaciones están bloqueadas. Actívalas en los ajustes del móvil.'));
}
/* Botón «Probar el aviso» de Preferencias. */
function testAlarm() {
  if (!S.settings.sound) { toast(T('Activa primero el sonido del aviso')); return; }
  alarm();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') notifyRunning(); else closeRestNotification(); });
