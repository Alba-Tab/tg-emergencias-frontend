import type { EstadoAtencion } from '../../shared/atencion/api'
import { pasosDesde } from '../../shared/ui/armarPasos'
import type { Paso } from '../../shared/ui/armarPasos'

const ETAPAS = ['Alerta', 'Ambulancia', 'En camino', 'En el lugar', 'Con el paciente']

/** Hasta dónde llegó cada estado de una salida. Una cancelada no hace avanzar el caso. */
const ETAPA_DEL_ESTADO: Record<EstadoAtencion, number> = {
  EN_CAMINO: 2,
  EN_EL_LUGAR: 3,
  PACIENTE_RECOGIDO: 4,
  EN_HOSPITAL: 4,
  PACIENTE_ENTREGADO: 5,
  SIN_TRASLADO: 5,
  CANCELADA: -1,
}

/**
 * El avance de un caso a partir de sus salidas: manda la que más avanzó. Sin ninguna, el caso está trabado esperando
 * ambulancia (en rojo). Un caso cerrado, o con la atención ya resuelta, tiene todos los pasos hechos.
 */
export function pasosDelCaso(estados: EstadoAtencion[], cerrado: boolean): Paso[] {
  const etapa = Math.max(1, ...estados.map((estado) => ETAPA_DEL_ESTADO[estado]))
  if (cerrado || etapa >= ETAPAS.length) {
    return pasosDesde(ETAPAS, ETAPAS.length)
  }
  return pasosDesde(ETAPAS, etapa, etapa === 1)
}
