'use strict';
/* Biblioteca de ejercicios y plantillas de rutina. [nombre, grupo muscular, material, tipo] ; tipo: w = peso y reps, reps = solo repeticiones, time = segundos */
const GROUPS = ['Pecho', 'Espalda', 'Hombro', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Isquios', 'Glúteo y cadera', 'Gemelo', 'Core'];
const LIB = [
  ['Press banca con barra', 'Pecho', 'Barra'], ['Press banca inclinado con barra', 'Pecho', 'Barra'], ['Press con mancuernas en banco plano', 'Pecho', 'Mancuernas'],
  ['Press inclinado con mancuernas', 'Pecho', 'Mancuernas'], ['Press de pecho en máquina', 'Pecho', 'Máquina'], ['Aperturas con mancuernas', 'Pecho', 'Mancuernas'],
  ['Cruce de poleas', 'Pecho', 'Polea'], ['Peck deck', 'Pecho', 'Máquina'], ['Flexiones', 'Pecho', 'Peso corporal', 'reps'], ['Fondos en paralelas', 'Pecho', 'Peso corporal', 'reps'],
  ['Dominadas', 'Espalda', 'Peso corporal', 'reps'], ['Jalón al pecho', 'Espalda', 'Polea'], ['Jalón agarre neutro', 'Espalda', 'Polea'], ['Jalón a una mano', 'Espalda', 'Polea'],
  ['Remo con barra', 'Espalda', 'Barra'], ['Remo con mancuerna', 'Espalda', 'Mancuernas'], ['Remo en polea baja', 'Espalda', 'Polea'], ['Remo en máquina', 'Espalda', 'Máquina'],
  ['Remo en T', 'Espalda', 'Barra'], ['Remo invertido', 'Espalda', 'Peso corporal', 'reps'], ['Pullover en polea', 'Espalda', 'Polea'], ['Peso muerto', 'Espalda', 'Barra'],
  ['Hiperextensiones', 'Espalda', 'Máquina', 'reps'],
  ['Press militar con barra', 'Hombro', 'Barra'], ['Press militar con mancuernas', 'Hombro', 'Mancuernas'], ['Press de hombro en máquina', 'Hombro', 'Máquina'],
  ['Elevaciones laterales con mancuernas', 'Hombro', 'Mancuernas'], ['Elevaciones laterales en polea', 'Hombro', 'Polea'], ['Pájaros con mancuernas', 'Hombro', 'Mancuernas'],
  ['Pájaros en máquina', 'Hombro', 'Máquina'], ['Face pull', 'Hombro', 'Polea'], ['Elevaciones frontales', 'Hombro', 'Mancuernas'], ['Encogimientos con mancuernas', 'Hombro', 'Mancuernas'],
  ['Curl con barra', 'Bíceps', 'Barra'], ['Curl con mancuernas', 'Bíceps', 'Mancuernas'], ['Curl martillo', 'Bíceps', 'Mancuernas'], ['Curl en polea', 'Bíceps', 'Polea'],
  ['Curl predicador en máquina', 'Bíceps', 'Máquina'], ['Curl inclinado con mancuernas', 'Bíceps', 'Mancuernas'],
  ['Extensión de tríceps en polea con cuerda', 'Tríceps', 'Polea'], ['Extensión de tríceps con barra recta', 'Tríceps', 'Polea'], ['Press francés', 'Tríceps', 'Barra'],
  ['Extensión de tríceps sobre la cabeza', 'Tríceps', 'Mancuernas'], ['Fondos en banco', 'Tríceps', 'Peso corporal', 'reps'], ['Press cerrado', 'Tríceps', 'Barra'],
  ['Sentadilla con barra', 'Cuádriceps', 'Barra'], ['Sentadilla frontal', 'Cuádriceps', 'Barra'], ['Sentadilla goblet', 'Cuádriceps', 'Mancuernas'], ['Sentadilla con peso corporal', 'Cuádriceps', 'Peso corporal', 'reps'],
  ['Prensa de piernas', 'Cuádriceps', 'Máquina'], ['Prensa unilateral', 'Cuádriceps', 'Máquina'], ['Hack squat', 'Cuádriceps', 'Máquina'], ['Sentadilla búlgara', 'Cuádriceps', 'Mancuernas'],
  ['Zancadas', 'Cuádriceps', 'Mancuernas'], ['Zancadas con peso corporal', 'Cuádriceps', 'Peso corporal', 'reps'], ['Extensión de cuádriceps', 'Cuádriceps', 'Máquina'], ['Step-up', 'Cuádriceps', 'Mancuernas'],
  ['Peso muerto rumano', 'Isquios', 'Barra'], ['Peso muerto rumano con mancuernas', 'Isquios', 'Mancuernas'], ['Curl femoral sentado', 'Isquios', 'Máquina'], ['Curl femoral tumbado', 'Isquios', 'Máquina'],
  ['Buenos días', 'Isquios', 'Barra'], ['Curl nórdico', 'Isquios', 'Peso corporal', 'reps'],
  ['Hip thrust', 'Glúteo y cadera', 'Barra'], ['Puente de glúteo', 'Glúteo y cadera', 'Peso corporal', 'reps'], ['Patada de glúteo en polea', 'Glúteo y cadera', 'Polea'],
  ['Abductores en máquina', 'Glúteo y cadera', 'Máquina'], ['Aductores en máquina', 'Glúteo y cadera', 'Máquina'], ['Sentadilla sumo', 'Glúteo y cadera', 'Mancuernas'],
  ['Gemelos de pie', 'Gemelo', 'Máquina'], ['Gemelos sentado', 'Gemelo', 'Máquina'], ['Gemelos en prensa', 'Gemelo', 'Máquina'], ['Gemelos con peso corporal', 'Gemelo', 'Peso corporal', 'reps'],
  ['Plancha', 'Core', 'Peso corporal', 'time'], ['Plancha lateral', 'Core', 'Peso corporal', 'time'], ['Crunch en polea', 'Core', 'Polea'], ['Crunch abdominal', 'Core', 'Peso corporal', 'reps'],
  ['Elevación de piernas colgado', 'Core', 'Peso corporal', 'reps'], ['Rueda abdominal', 'Core', 'Material', 'reps'], ['Pallof press', 'Core', 'Polea', 'reps'], ['Russian twist', 'Core', 'Peso corporal', 'reps']
].map(a => ({ n: a[0], g: a[1], eq: a[2], t: a[3] || 'w' }));

/* Nombres de la rutina original: no salen en el buscador, pero se les asigna grupo para las estadísticas */
const LEGACY_GROUP = {
  'Pronated Lat Pulldown': 'Espalda', 'Technogym Chest Press': 'Pecho', 'Bilateral Cable Rows': 'Espalda', 'Pullover en polea alta': 'Espalda',
  'Chest supported DB lateral raise': 'Hombro', 'Face pull con cuerda': 'Hombro', 'Cable bicep curl': 'Bíceps', 'Tricep rope extension': 'Tríceps', 'RDL': 'Isquios',
  'Single leg press': 'Cuádriceps', 'Seated leg curl': 'Isquios', 'Abductors': 'Glúteo y cadera', 'Adductors': 'Glúteo y cadera', 'Calves of choice': 'Gemelo',
  'Plancha lateral Copenhague': 'Core', 'Incline DB press': 'Pecho', 'Single arm neutral lat pulldown': 'Espalda', 'Single arm machine row': 'Espalda',
  'Chest high-to-low flys': 'Pecho', 'DB lateral raise': 'Hombro', 'Rotación externa con banda a 90°': 'Hombro', 'Preacher machine bicep curl': 'Bíceps',
  'Tricep straight bar pushdown': 'Tríceps', 'Leg press': 'Cuádriceps', 'Bulgarian split squat': 'Cuádriceps', 'Lying leg curl': 'Isquios', 'Leg extension': 'Cuádriceps'
};

/* Plantillas. Cada ejercicio: [nombre, series, mín, máx, RIR, descanso(s), opciones]. Opciones: 'ss' superserie, 'nf' sin fallo */
const TEMPLATES = [
  { id: 'fullbody3', name: 'Cuerpo completo · 3 días', perWeek: 3, level: 'Principiante', desc: 'Tres sesiones de cuerpo completo para aprender los movimientos básicos y progresar rápido.',
    days: [
      { name: 'Cuerpo completo A', ex: [['Sentadilla goblet', 3, 8, 12, '2', 120], ['Press con mancuernas en banco plano', 3, 8, 12, '2', 120], ['Remo en polea baja', 3, 8, 12, '2', 120], ['Peso muerto rumano con mancuernas', 3, 8, 12, '2', 120], ['Elevaciones laterales con mancuernas', 2, 12, 15, '1', 60], ['Plancha', 3, 30, 45, '—', 60]] },
      { name: 'Cuerpo completo B', ex: [['Prensa de piernas', 3, 10, 12, '2', 120], ['Press militar con mancuernas', 3, 8, 12, '2', 120], ['Jalón al pecho', 3, 8, 12, '2', 120], ['Hip thrust', 3, 8, 12, '2', 120], ['Curl con mancuernas', 2, 10, 12, '1', 75, 'ss'], ['Extensión de tríceps en polea con cuerda', 2, 10, 12, '1', 75, 'ss'], ['Crunch en polea', 3, 10, 15, '1', 60]] },
      { name: 'Cuerpo completo C', ex: [['Zancadas', 3, 10, 12, '2', 90], ['Press inclinado con mancuernas', 3, 8, 12, '2', 120], ['Remo con mancuerna', 3, 8, 12, '2', 90], ['Curl femoral sentado', 3, 10, 12, '1', 90], ['Pájaros con mancuernas', 2, 12, 15, '1', 60], ['Gemelos de pie', 3, 12, 15, '1', 60]] }
    ] },
  { id: 'torso-pierna4', name: 'Torso / pierna · 4 días', perWeek: 4, level: 'Intermedio', desc: 'Dos días de torso y dos de pierna a la semana: cada músculo se entrena dos veces.',
    days: [
      { name: 'Torso A', ex: [['Press banca con barra', 3, 6, 8, '1-2', 150], ['Remo con barra', 3, 6, 8, '1-2', 150], ['Press militar con mancuernas', 3, 8, 10, '1-2', 120], ['Jalón al pecho', 3, 8, 12, '1', 90], ['Curl con barra', 2, 8, 12, '0-1', 75, 'ss'], ['Press francés', 2, 8, 12, '0-1', 75, 'ss']] },
      { name: 'Pierna A', ex: [['Sentadilla con barra', 3, 5, 8, '1-2', 180], ['Peso muerto rumano', 3, 6, 10, '2', 150], ['Prensa de piernas', 3, 10, 12, '1', 120], ['Curl femoral tumbado', 3, 8, 12, '1', 90], ['Gemelos de pie', 4, 10, 15, '1', 60], ['Plancha', 3, 30, 45, '—', 60]] },
      { name: 'Torso B', ex: [['Press inclinado con mancuernas', 3, 8, 12, '1', 120], ['Remo en polea baja', 3, 8, 12, '1', 90], ['Elevaciones laterales con mancuernas', 3, 12, 20, '0-1', 60], ['Jalón agarre neutro', 3, 10, 12, '1', 90], ['Curl martillo', 2, 10, 12, '0-1', 75, 'ss'], ['Extensión de tríceps en polea con cuerda', 2, 10, 15, '0-1', 75, 'ss']] },
      { name: 'Pierna B', ex: [['Hip thrust', 3, 8, 12, '1-2', 120], ['Sentadilla búlgara', 3, 8, 12, '1', 90], ['Curl femoral sentado', 3, 10, 12, '1', 90], ['Extensión de cuádriceps', 3, 12, 15, '0-1', 75], ['Gemelos sentado', 4, 12, 15, '1', 60], ['Crunch en polea', 3, 10, 15, '1', 60]] }
    ] },
  { id: 'ppl3', name: 'Empuje / tirón / pierna', perWeek: 3, level: 'Intermedio', desc: 'Tres días rotando. Si te va bien, repítela dos veces por semana (6 días).',
    days: [
      { name: 'Empuje', ex: [['Press banca con barra', 3, 6, 8, '1-2', 150], ['Press militar con mancuernas', 3, 8, 10, '1-2', 120], ['Press inclinado con mancuernas', 3, 8, 12, '1', 120], ['Elevaciones laterales con mancuernas', 3, 12, 20, '0-1', 60], ['Extensión de tríceps en polea con cuerda', 3, 10, 15, '0-1', 75]] },
      { name: 'Tirón', ex: [['Dominadas', 3, 5, 10, '1-2', 150], ['Remo con barra', 3, 6, 10, '1-2', 150], ['Remo en polea baja', 3, 8, 12, '1', 90], ['Face pull', 3, 12, 20, '1-2', 60, 'nf'], ['Curl con barra', 3, 8, 12, '0-1', 75], ['Curl martillo', 2, 10, 12, '0-1', 75]] },
      { name: 'Pierna', ex: [['Sentadilla con barra', 3, 5, 8, '1-2', 180], ['Peso muerto rumano', 3, 6, 10, '2', 150], ['Prensa de piernas', 3, 10, 12, '1', 120], ['Curl femoral tumbado', 3, 8, 12, '1', 90], ['Gemelos de pie', 4, 10, 15, '1', 60], ['Crunch abdominal', 3, 12, 20, '1', 60]] }
    ] },
  { id: 'fuerza5x5', name: 'Fuerza 5×5 · 3 días', perWeek: 3, level: 'Principiante', desc: 'Pocos ejercicios, mucho peso y descansos largos. Alterna las sesiones A y B.',
    days: [
      { name: 'Fuerza A', ex: [['Sentadilla con barra', 5, 5, 5, '2', 180], ['Press banca con barra', 5, 5, 5, '2', 180], ['Remo con barra', 5, 5, 5, '2', 180]] },
      { name: 'Fuerza B', ex: [['Sentadilla con barra', 5, 5, 5, '2', 180], ['Press militar con barra', 5, 5, 5, '2', 180], ['Peso muerto', 1, 5, 5, '2', 240]] }
    ] },
  { id: 'casa', name: 'En casa sin material · 3 días', perWeek: 3, level: 'Principiante', desc: 'Solo con el peso del cuerpo. Sube repeticiones antes de añadir dificultad.',
    days: [
      { name: 'Casa A', ex: [['Sentadilla con peso corporal', 3, 12, 20, '2', 60], ['Flexiones', 3, 8, 15, '1-2', 75], ['Puente de glúteo', 3, 12, 20, '1', 60], ['Plancha', 3, 30, 45, '—', 45]] },
      { name: 'Casa B', ex: [['Zancadas con peso corporal', 3, 10, 15, '2', 60], ['Fondos en banco', 3, 8, 15, '1-2', 60], ['Remo invertido', 3, 8, 12, '1-2', 75], ['Gemelos con peso corporal', 3, 15, 25, '1', 45], ['Crunch abdominal', 3, 12, 20, '1', 45]] },
      { name: 'Casa C', ex: [['Sentadilla con peso corporal', 3, 15, 25, '1', 60], ['Flexiones', 3, 8, 15, '1', 75], ['Curl nórdico', 3, 4, 8, '1-2', 90], ['Plancha lateral', 3, 20, 40, '—', 45]] }
    ] },
  { id: 'original', name: 'Upper / lower de recomposición', perWeek: 4, level: 'Avanzado', desc: 'La rutina original del cuaderno: cuatro sesiones con superseries y mucho cuidado de la técnica.', original: true, days: [] }
];
