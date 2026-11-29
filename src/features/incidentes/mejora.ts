import { mutationOptions, queryOptions } from '@tanstack/react-query'
import { api } from '../../shared/api/cliente'

// Usar un caso cerrado para mejorar al agente: guardarlo como caso de prueba con lo que de verdad pasó, o volver a
// evaluarlo con las reglas de hoy para ver qué cambiaría. Ninguna de las dos toca el incidente.

/** `SIN_EVALUAR`: el modelo no la evaluó (no respondió, o era una regla por cantidad sin el dato). */
export type ResultadoDeCondicion = 'CUMPLIDA' | 'EN_DUDA' | 'NO_CUMPLIDA' | 'SIN_EVALUAR'

/** Un veredicto de `EvaluacionResponse.veredictos`, el JSON tal cual lo guarda el backend. */
export type Veredicto = { condicion: string; resultado: ResultadoDeCondicion }

/** `EvaluacionResponse` del backend, solo lo que se usa acá. */
export type Evaluacion = {
  id: number
  estado: 'PENDIENTE' | 'EN_CURSO' | 'HECHA' | 'DESCARTADA' | 'FALLIDA'
  veredictos: Veredicto[] | null
}

/** `RepeticionDeCasos.Repetida`: cada evaluación del caso, vuelta a hacer con el protocolo de hoy. */
export type Repetida = {
  evaluacionId: number
  /** "CODIGO: ANTES → AHORA", una por condición cuyo resultado sería otro. */
  cambios: string[]
  conModelo: boolean
}

export const mejoraKeys = {
  evaluaciones: (incidenteId: number) => ['incidentes', 'evaluaciones', incidenteId] as const,
}

/** La última evaluación terminada: sus condiciones son las que se marcan como ciertas o no. */
export const evaluacionesQuery = (incidenteId: number) =>
  queryOptions({
    queryKey: mejoraKeys.evaluaciones(incidenteId),
    queryFn: ({ signal }) => api.get<Evaluacion[]>(`/incidentes/${incidenteId}/evaluaciones`, signal),
  })

/**
 * Falla con 409 `SIN_TIPO_DE_SUCESO` si el caso no tiene tipo de suceso o ninguna evaluación terminada, o
 * `CONDICION_DESCONOCIDA` si falta decir alguna condición.
 */
export const guardarCasoDePruebaMutation = () =>
  mutationOptions({
    mutationFn: ({ incidenteId, verdades, nota }: { incidenteId: number; verdades: Record<string, boolean>; nota: string | null }) =>
      api.post<unknown>(`/incidentes/${incidenteId}/caso-de-prueba`, { verdades, nota }),
  })

export const repetirEvaluacionMutation = () =>
  mutationOptions({
    mutationFn: (incidenteId: number) => api.post<Repetida[]>(`/incidentes/${incidenteId}/repeticion`),
  })
