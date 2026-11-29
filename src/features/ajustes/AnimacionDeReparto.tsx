import type { ModoDeDespacho } from '../coordinacion/api'

/**
 * Cómo viaja una emergencia en cada modo, en un bucle de 5 s. Asignación: se ofrece a la más cercana, no acepta y pasa
 * a la siguiente, que acepta. Difusión: llega a todas a la vez y la toma una. Con movimiento reducido queda el cuadro
 * final quieto. Los colores son los de la app: rojo la emergencia, ámbar la oferta que espera respuesta, verde la que la tomó.
 */
export function AnimacionDeReparto({ modo }: { modo: ModoDeDespacho }) {
  const m = modo === 'ASIGNACION' ? 'asig' : 'difu'
  return (
    <svg viewBox="0 0 240 92" width="100%" height={92} role="img" aria-label={DESCRIPCION[modo]} className={`reparto reparto-${m}`}>
      <style>{CSS}</style>
      {AMBULANCIAS.map((a, i) => (
        <line key={`l${i}`} x1={EMERGENCIA.x} y1={EMERGENCIA.y} x2={a.x} y2={a.y} className={`linea l${i}`} />
      ))}
      <circle cx={EMERGENCIA.x} cy={EMERGENCIA.y} r={14} className="onda" />
      <circle cx={EMERGENCIA.x} cy={EMERGENCIA.y} r={8} fill="var(--primario)" />
      {AMBULANCIAS.map((a, i) => (
        <g key={`a${i}`}>
          <rect x={a.x - 9} y={a.y - 9} width={18} height={18} rx={5} className="base" />
          <rect x={a.x - 9} y={a.y - 9} width={18} height={18} rx={5} className={`oferta o${i}`} />
          <rect x={a.x - 9} y={a.y - 9} width={18} height={18} rx={5} className={`toma t${i}`} />
          <text x={a.x + 14} y={a.y + 4} className={`marca m${i}`}>
            {i === 0 && modo === 'ASIGNACION' ? 'no aceptó' : ''}
          </text>
        </g>
      ))}
    </svg>
  )
}

const DESCRIPCION: Record<ModoDeDespacho, string> = {
  ASIGNACION: 'La emergencia se ofrece a la ambulancia más cercana; si no acepta, pasa a la siguiente, que la toma.',
  DIFUSION: 'La emergencia llega a todas las ambulancias a la vez y la toma la primera que responde.',
}

const EMERGENCIA = { x: 22, y: 46 }
/** De la más cercana a la más lejana. */
const AMBULANCIAS = [
  { x: 96, y: 22 },
  { x: 132, y: 62 },
  { x: 182, y: 34 },
]

const CSS = `
.reparto .linea { stroke: var(--enAtencion); stroke-width: 2; stroke-dasharray: 4 4; opacity: 0; animation: 5s linear infinite; }
.reparto .onda { fill: none; stroke: var(--primario); stroke-width: 2; opacity: 0; transform-origin: 22px 46px; animation: sga-onda 5s ease-out infinite; }
.reparto .base { fill: var(--superficie); stroke: var(--bordeFuerte); stroke-width: 1.5; }
.reparto .oferta { fill: var(--enAtencionTinte); stroke: var(--enAtencion); stroke-width: 2; opacity: 0; animation: 5s linear infinite; }
.reparto .toma { fill: var(--disponible); stroke: var(--disponible); opacity: 0; animation: 5s linear infinite; }
.reparto .marca { font: 500 10px "IBM Plex Sans", system-ui, sans-serif; fill: var(--textoSecundario); opacity: 0; animation: 5s linear infinite; }

@keyframes sga-onda { 0% { opacity: .8; transform: scale(.6); } 25%, 100% { opacity: 0; transform: scale(1.6); } }
@keyframes sga-fluir { to { stroke-dashoffset: -16; } }

/* Asignación: 0–35 % la primera, 35–45 % no aceptó, 45–70 % la segunda, 70–100 % la toma. */
@keyframes sga-asig-l0 { 0%, 4% { opacity: 0; } 8%, 34% { opacity: 1; } 38%, 100% { opacity: 0; } }
@keyframes sga-asig-o0 { 0%, 4% { opacity: 0; } 8%, 34% { opacity: 1; } 38%, 100% { opacity: 0; } }
@keyframes sga-asig-m0 { 0%, 34% { opacity: 0; } 38%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
@keyframes sga-asig-l1 { 0%, 42% { opacity: 0; } 46%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
@keyframes sga-asig-o1 { 0%, 42% { opacity: 0; } 46%, 68% { opacity: 1; } 72%, 100% { opacity: 0; } }
@keyframes sga-asig-t1 { 0%, 68% { opacity: 0; } 72%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
.reparto-asig .l0 { animation-name: sga-asig-l0, sga-fluir; }
.reparto-asig .o0 { animation-name: sga-asig-o0; }
.reparto-asig .m0 { animation-name: sga-asig-m0; }
.reparto-asig .l1 { animation-name: sga-asig-l1, sga-fluir; }
.reparto-asig .o1 { animation-name: sga-asig-o1; }
.reparto-asig .t1 { animation-name: sga-asig-t1; }

/* Difusión: 0–45 % llega a todas, 45–100 % la toma la segunda y el resto se apaga. */
@keyframes sga-difu-todas { 0%, 4% { opacity: 0; } 8%, 44% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes sga-difu-l1 { 0%, 4% { opacity: 0; } 8%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
@keyframes sga-difu-t1 { 0%, 46% { opacity: 0; } 50%, 92% { opacity: 1; } 98%, 100% { opacity: 0; } }
.reparto-difu .l0, .reparto-difu .l2 { animation-name: sga-difu-todas, sga-fluir; }
.reparto-difu .o0, .reparto-difu .o1, .reparto-difu .o2 { animation-name: sga-difu-todas; }
.reparto-difu .l1 { animation-name: sga-difu-l1, sga-fluir; }
.reparto-difu .t1 { animation-name: sga-difu-t1; }

@media (prefers-reduced-motion: reduce) {
  .reparto * { animation: none !important; }
  .reparto .onda, .reparto .oferta { opacity: 0; }
  .reparto .l1, .reparto .t1 { opacity: 1; }
  .reparto-asig .m0 { opacity: 1; }
}
`
