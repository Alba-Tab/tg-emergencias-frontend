import type { Derivacion } from '../coordinacion/api'
import { TITULO_DEL_MOTIVO } from '../coordinacion/textos'

/** Lo que se pregunta, en una frase: la condición, la propuesta del agente o el motivo. */
export function asuntoDe(derivacion: Derivacion) {
  return derivacion.detalle.condicion?.enunciado ?? derivacion.detalle.propuesta ?? TITULO_DEL_MOTIVO[derivacion.motivo]
}

export function segundosParaVencer(derivacion: Derivacion, ahora: number) {
  return Math.max(0, Math.ceil((new Date(derivacion.venceEn).getTime() - ahora) / 1000))
}

/** "0:48": lo que le queda a una decisión antes de que se aplique la opción segura. */
export function cuentaRegresiva(segundos: number) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}
