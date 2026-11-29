import type { Derivacion } from '../coordinacion/api'

const RANGO_DE_PRIORIDAD = { ROJA: 0, AMARILLA: 1, VERDE: 2 } as const

/**
 * Las que esperan respuesta, de la más urgente a la menos: primero la prioridad del caso y, entre iguales, la que vence
 * antes. Las vencidas no entran: ya se aplicó la opción segura y solo falta que alguien las vea.
 */
export function pendientesPorUrgencia(derivaciones: Derivacion[]) {
  return derivaciones
    .filter((derivacion) => derivacion.estado === 'ABIERTA')
    .sort(
      (a, b) =>
        (a.prioridad ? RANGO_DE_PRIORIDAD[a.prioridad] : 3) - (b.prioridad ? RANGO_DE_PRIORIDAD[b.prioridad] : 3) ||
        Date.parse(a.venceEn) - Date.parse(b.venceEn),
    )
}

/** Las que vencieron y nadie marcó como vistas, la última primero. */
export function vencidasSinVer(derivaciones: Derivacion[]) {
  return derivaciones.filter((derivacion) => derivacion.estado === 'VENCIDA').sort((a, b) => Date.parse(b.venceEn) - Date.parse(a.venceEn))
}
