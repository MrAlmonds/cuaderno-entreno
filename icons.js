'use strict';
/* FORJA: iconos propios. Rejilla de 24, trazo uniforme, puntas redondas y el color del texto. */
const ICONS = {
  /* disco de frente y de canto */
  plates: '<circle cx="9" cy="12" r="7"/><circle cx="9" cy="12" r="1.8"/><path d="M19 6.5v11M22 9v6"/>',
  /* añadir y quitar serie: dos marcas inclinadas con su signo */
  setadd: '<path d="M6.5 5l-3 14M12.5 5l-3 14M18 9v8M14 13h8"/>',
  setdel: '<path d="M6.5 5l-3 14M12.5 5l-3 14M14 13h8"/>',
  /* agarre: la empuñadura sobre la barra */
  grip: '<path d="M2 12h4M18 12h4M6 7.5h12v9H6zM10 7.5v9M14 7.5v9"/>',
  /* quitar de hoy: la hoja del día con un menos */
  skip: '<path d="M4 5.5h16v15H4zM4 10.5h16M8 3v5M16 3v5M9 15.5h6"/>',
  /* calentamiento: escalera hasta el peso de trabajo */
  warmup: '<path d="M4 20v-4M10 20v-8M16 20V8M20.5 20V4"/>',
  /* récord: barra que supera la línea anterior */
  pr: '<path d="M4 15h16" stroke-dasharray="2 3"/><path d="M12 21V4M6.5 9.5L12 4l5.5 5.5"/>',
  /* superserie: dos ejercicios enlazados */
  superset: '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
  /* descanso: cronómetro de corte */
  rest: '<circle cx="12" cy="14" r="7.5"/><path d="M9.5 2.5h5M12 6.5V3M12 14l3-3.5"/>',
  /* RIR: repeticiones hechas y las que quedan */
  rir: '<path d="M4 6v12M9 6v12"/><path d="M15 6v12M20 6v12" stroke-dasharray="1.5 3.6"/>',
  /* sustituir ejercicio: una pesa por otra */
  swap: '<path d="M3 7h14l-3-3M21 17H7l3 3"/><path d="M7 11v4M17 9v4"/>'
};
function ico(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }
