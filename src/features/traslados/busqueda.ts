/**
 * El día de la agenda en la URL, por ejemplo `?dia=2026-09-29`. Sin día, hoy. El detalle de un traslado lleva la
 * misma búsqueda, la de la agenda desde la que se abrió, para que su enlace de vuelta la deje como estaba.
 */
export type BusquedaTraslados = {
  /** Formato `AAAA-MM-DD`. */
  dia?: string
}

function esDia(valor: unknown): valor is string {
  return typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)
}

/** `validateSearch` de la agenda y del detalle: lo que llega inválido en la URL se descarta, como si no estuviera. */
export function validarBusquedaTraslados(busqueda: Record<string, unknown>): BusquedaTraslados {
  return { dia: esDia(busqueda.dia) ? busqueda.dia : undefined }
}
