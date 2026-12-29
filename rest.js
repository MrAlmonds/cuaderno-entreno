'use strict';
/* Cuaderno de entreno: avisos del descanso (sonido, vibración, destello y pantalla bloqueada).

   Una web no puede dibujar su propio contador en la pantalla bloqueada. Hay dos aproximaciones, ambas opcionales:
   - Notificación (restNotify): al bloquear el móvil enseña la hora a la que termina el descanso. No corta la música.
   - Cuenta atrás (restLock): el descanso se reproduce como un audio (casi mudo, con la alarma al final) y el móvil
     muestra su reproductor con el tiempo restante. Sigue sonando bloqueado, pero pausa la música de otras apps. */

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

/* WAV mono de 16 bits: `lead` segundos casi mudos y, si se pide, la alarma a continuación. */
function restWav(lead, withAlarm) {
  const n0 = Math.round(lead * REST_RATE), n = n0 + ALARM_PCM.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), pcm = new Int16Array(buf, 44);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, REST_RATE, true); v.setUint32(28, REST_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  /* un ruido de un bit, inaudible, para que el sistema no lo trate como silencio y mantenga el reproductor */
  for (let i = 0; i < n0; i += 2) pcm[i] = 1;
  if (withAlarm) for (let i = 0; i < ALARM_PCM.length; i++) pcm[n0 + i] = ALARM_PCM[i] * 32767;
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/* iOS 16.4+: 'transient' suena por encima de la música; 'playback' permite seguir sonando con el móvil bloqueado. */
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
    if (!alarmEl) alarmEl = new Audio(restWav(0, true));
    alarmEl.currentTime = 0;
    const p = alarmEl.play(); if (p && p.catch) p.catch(webAudioAlarm);
  } catch (e) { webAudioAlarm(); }
}
function flashScreen() {
  const el = $('#flash'); if (!el) return;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
/* `covered`: el sonido ya lo pone la cuenta atrás de la pantalla bloqueada. */
function alarm(covered) {
  if (!S.settings.sound) return;
  try { navigator.vibrate && navigator.vibrate(REST_VIBRATION); } catch (e) { /* sin vibración */ }
  flashScreen();
  if (!covered) playAlarm();
}

/* ---------- cuenta atrás en la pantalla bloqueada ---------- */
let cdEl = null, cdUrl = null, cdTimer = null;
function startCountdown() {
  const t = ui.timer;
  if (!S.settings.restLock || !t) return;
  const left = (t.end - Date.now()) / 1000; if (left <= 0) { stopCountdown(); return; }
  try {
    if (!cdEl) cdEl = new Audio();
    const old = cdUrl; cdUrl = restWav(left, !!S.settings.sound); cdTimer = t;
    audioSessionType('playback');
    cdEl.src = cdUrl; if (old) URL.revokeObjectURL(old);
    const p = cdEl.play(); if (p && p.catch) p.catch(() => { cdTimer = null; });
    const ms = navigator.mediaSession; if (!ms) return;
    ms.metadata = new MediaMetadata({ title: T('Descanso hasta las {h}', { h: clockAt(t.end) }), artist: t.next ? T('Siguiente') + ': ' + t.next : t.label, album: T('Cuaderno de entreno'), artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
    const on = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) { /* acción no disponible */ } };
    on('seekbackward', () => adjustTimer(-15)); on('seekforward', () => adjustTimer(15)); on('stop', () => stopTimer());
    on('pause', () => {}); on('play', () => cdEl.play().catch(() => {}));
    /* la barra del reproductor llega a cero cuando acaba el descanso, no cuando acaba la alarma */
    cdEl.onplaying = () => { try { ms.setPositionState({ duration: left, position: Math.min(left, cdEl.currentTime), playbackRate: 1 }); } catch (e) { /* sin barra */ } };
    cdEl.onended = () => { ms.metadata = null; };
  } catch (e) { cdTimer = null; }
}
function stopCountdown() {
  if (!cdTimer) return;
  cdTimer = null;
  try { cdEl.pause(); cdEl.onplaying = null; if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch (e) { /* nada */ }
  audioSessionType('auto');
}
/* ¿Se ha encargado (o se está encargando) la cuenta atrás de avisar de este descanso? */
function countdownCovers(t) { return !!cdEl && cdTimer === t && (cdEl.ended || !cdEl.paused); }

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
  const t = ui.timer; if (!t || t.end <= Date.now() || !canNotify() || countdownCovers(t)) return;
  restNotification(T('Descanso hasta las {h}', { h: clockAt(t.end) }), { body: t.next ? T('Siguiente') + ': ' + t.next : t.label, silent: true });
}
/* Al terminar, si la app no está a la vista (en iPhone la web suele estar suspendida y esto no llega a ejecutarse). */
function notifyDone(t) {
  if (document.visibilityState !== 'hidden' || !canNotify() || Date.now() - t.end > 60000) return;
  const loud = !!S.settings.sound && !countdownCovers(t);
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
  alarm(false);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') notifyRunning(); else closeRestNotification(); });
