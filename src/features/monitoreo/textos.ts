import type { TipoEvento } from './api'

// Textos en castellano de los valores crudos que llegan de `/operacion`. Se cambian solo acá.

/** El mismo hito, pero como etiqueta de la línea de tiempo: lo más corto que se entienda. */
export const TEXTO_HITO: Record<TipoEvento, string> = {
  TOMA: 'Salida',
  LLEGADA: 'Llegada',
  RECOGIDA: 'Recogida',
  HOSPITAL: 'Destino',
  ENTREGA: 'Entrega',
  SIN_TRASLADO: 'Sin traslado',
  LIBERACION: 'Liberación',
  CANCELACION: 'Cancelación',
  AVISO_NO_LISTO: 'Paciente no listo',
}
