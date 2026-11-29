import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { hora } from '../../shared/formato/fechas'
import { pasosDesde, type Paso } from '../../shared/ui/armarPasos'
import type { EstadoTraslado, Movilidad, Traslado, TrasladoDelPanel } from './api'

export const TEXTO_ESTADO_TRASLADO: Record<EstadoTraslado, string> = {
  PROGRAMADO: 'Programado',
  BUSCANDO_UNIDAD: 'Sin unidad',
  ASIGNADO: 'En curso',
  COMPLETADO: 'Completado',
  NO_REALIZADO: 'No realizado',
  NO_CUBIERTO: 'No cubierto',
  CANCELADO: 'Cancelado',
}

export const TEXTO_MOVILIDAD: Record<Movilidad, string> = {
  CAMINA_CON_AYUDA: 'Camina con ayuda',
  SILLA_DE_RUEDAS: 'Silla de ruedas',
  CAMILLA: 'Camilla',
}

/** Por qué cada estado terminal terminó así, para el detalle. */
export const EXPLICACION_ESTADO: Partial<Record<EstadoTraslado, string>> = {
  BUSCANDO_UNIDAD: 'Se sigue buscando una unidad que sirva. Pasada la hora límite, el pedido se cierra.',
  // El detalle le suma el motivo que dio la tripulación.
  NO_REALIZADO: 'Fue una unidad pero nadie viajó.',
  NO_CUBIERTO: 'Se pasó la última salida posible sin conseguir unidad.',
}

/**
 * "10:05–10:25": la ventana de recogida, que es lo que se le prometió a la familia y no la hora de salida. Null en
 * los traslados pedidos antes de que existiera.
 */
export function ventanaDeRecogida(traslado: Traslado): string | null {
  if (!traslado.horaRecogidaDesde || !traslado.horaRecogidaHasta) {
    return null
  }
  return `${hora(traslado.horaRecogidaDesde)}–${hora(traslado.horaRecogidaHasta)}`
}

/**
 * Lo que le queda a un traslado sin unidad hasta la última salida posible: "Quedan 25 min", "Queda 1 min",
 * "Quedan 1 h 10 min". Con el tiempo cumplido, el sistema lo da por no cubierto en su próxima vuelta.
 */
export function textoTiempoRestante(minutos: number): string {
  if (minutos < 0) {
    return 'Ya no queda tiempo'
  }
  if (minutos === 0) {
    return 'Queda menos de 1 min'
  }
  if (minutos === 1) {
    return 'Queda 1 min'
  }
  if (minutos < 60) {
    return `Quedan ${minutos} min`
  }
  const horas = Math.floor(minutos / 60)
  return minutos % 60 === 0 ? `Quedan ${horas} h` : `Quedan ${horas} h ${minutos % 60} min`
}

/**
 * Qué tiene que hacer el administrador con un traslado, dicho igual en la bandeja, en el centro de control y en el
 * detalle. El que está sin unidad no lleva aviso: el sistema sigue buscando, y lo que importa es cuánto le queda.
 */
export function avisoDelProblema(fila: TrasladoDelPanel): string | null {
  switch (fila.problema) {
    case 'NO_CUBIERTO':
      return 'No se consiguió unidad: avisa a la familia'
    case 'UNIDAD_ATRASADA':
      return `La ${fila.placa ? nombreDeAmbulancia(fila.placa) : 'ambulancia asignada'} no llegó y ya pasó la ventana de recogida`
    default:
      return null
  }
}

/** Los tipos que sirven para un traslado, de menor a mayor. El IB es de rescate y no entra en el reparto. */
export const TIPOS_DE_TRASLADO = ['IA', 'II', 'III'] as const
export type TipoDeTraslado = (typeof TIPOS_DE_TRASLADO)[number]

/**
 * El tipo que sugiere el backend (`SelectorDeUnidad`): el más bajo que alcance. Camilla y oxígeno piden al menos II;
 * equipo, III. Peso, acompañantes y aislamiento no lo cambian.
 * shortcut: copia los mínimos de fábrica de `TrasladoProperties`; si se configuran otros en el servidor, la sugerencia
 * del panel se desfasa (el servidor igual rechaza un tipo menor con UNIDAD_INSUFICIENTE).
 */
export function tipoSugerido(movilidad: Movilidad | '', oxigeno: boolean, equipo: boolean): TipoDeTraslado {
  if (equipo) {
    return 'III'
  }
  return movilidad === 'CAMILLA' || oxigeno ? 'II' : 'IA'
}

/** Por qué se sugiere ese tipo, en una frase. */
export function motivoDelTipo(movilidad: Movilidad | '', oxigeno: boolean, equipo: boolean): string {
  if (equipo) {
    return 'Lleva vía, sonda o monitoreo: hace falta soporte vital avanzado.'
  }
  if (movilidad === 'CAMILLA' && oxigeno) {
    return 'Va en camilla y necesita oxígeno: hace falta al menos soporte vital básico.'
  }
  if (movilidad === 'CAMILLA') {
    return 'Va en camilla: hace falta al menos soporte vital básico.'
  }
  if (oxigeno) {
    return 'Necesita oxígeno: hace falta al menos soporte vital básico.'
  }
  return 'Es un paciente estable: alcanza con un transporte simple.'
}

export const ETAPAS_DEL_TRASLADO = ['Programado', 'Ambulancia asignada', 'En el origen', 'Con el paciente', 'Entregado']

/** En qué etapa va el traslado, para la barra de avance. Null en los que terminaron sin viaje: no hay avance. */
export function etapaDelTraslado(fila: TrasladoDelPanel): { indice: number; trabado: boolean } | null {
  switch (fila.traslado.estado) {
    case 'PROGRAMADO':
      return { indice: 0, trabado: false }
    case 'BUSCANDO_UNIDAD':
      return { indice: 1, trabado: true }
    case 'COMPLETADO':
      return { indice: ETAPAS_DEL_TRASLADO.length, trabado: false }
    case 'ASIGNADO':
      switch (fila.estadoAtencion) {
        case 'EN_EL_LUGAR':
          return { indice: 2, trabado: false }
        case 'PACIENTE_RECOGIDO':
        case 'EN_HOSPITAL':
          return { indice: 3, trabado: false }
        case 'PACIENTE_ENTREGADO':
          return { indice: 4, trabado: false }
        default:
          return { indice: 1, trabado: false }
      }
    default:
      return null
  }
}

/** Los pasos de la barra de avance, o null si el traslado terminó sin viaje. */
export function pasosDelTraslado(fila: TrasladoDelPanel): Paso[] | null {
  const etapa = etapaDelTraslado(fila)
  return etapa ? pasosDesde(ETAPAS_DEL_TRASLADO, etapa.indice, etapa.trabado) : null
}

/** Lo que necesita el paciente, en palabras: "Camilla · oxígeno · 1 acompañante". */
export function comoViaja(traslado: Traslado): string {
  return [
    TEXTO_MOVILIDAD[traslado.movilidad],
    traslado.oxigeno ? 'oxígeno' : null,
    traslado.equipo ? 'vía, sonda o monitoreo' : null,
    traslado.aislamiento ? 'aislamiento' : null,
    traslado.acompanantes > 0
      ? `${traslado.acompanantes} ${traslado.acompanantes === 1 ? 'acompañante' : 'acompañantes'}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** "Casa verde → Hospital de Clínicas". El backend no guarda calles: va la referencia o "el punto marcado". */
export function recorridoDe(traslado: Traslado): string {
  const origen = traslado.origenReferencia ?? 'Punto marcado en el mapa'
  const destino = traslado.centroSaludDestino ?? traslado.destinoDetalle ?? 'Punto marcado en el mapa'
  return `${origen} → ${destino}`
}
