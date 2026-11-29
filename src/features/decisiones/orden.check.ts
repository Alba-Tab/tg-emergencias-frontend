// Self-check del orden de las decisiones: corre con `node src/features/decisiones/orden.check.ts`.
import type { Derivacion } from '../coordinacion/api.ts'
import { pendientesPorUrgencia, vencidasSinVer } from './orden.ts'

const d = (id: number, estado: Derivacion['estado'], prioridad: Derivacion['prioridad'], venceEn: string) =>
  ({ id, estado, prioridad, venceEn }) as Derivacion

const lista = [
  d(1, 'ABIERTA', 'VERDE', '2026-11-29T10:00:00Z'),
  d(2, 'ABIERTA', 'ROJA', '2026-11-29T10:05:00Z'),
  d(3, 'ABIERTA', 'ROJA', '2026-11-29T10:01:00Z'),
  d(4, 'VENCIDA', 'ROJA', '2026-11-29T09:00:00Z'),
  d(5, 'ABIERTA', null, '2026-11-29T09:59:00Z'),
  d(6, 'VENCIDA', 'VERDE', '2026-11-29T09:30:00Z'),
]
const orden = pendientesPorUrgencia(lista).map((x) => x.id).join(',')
if (orden !== '3,2,1,5') throw new Error(`pendientes: ${orden}`)
const vencidas = vencidasSinVer(lista).map((x) => x.id).join(',')
if (vencidas !== '6,4') throw new Error(`vencidas: ${vencidas}`)
console.log('ok: orden de decisiones')
