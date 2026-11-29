/** `hecho` ya pasó; `actual` es donde está; `espera` es donde está pero trabado (sin unidad); `pendiente` falta. */
export type EstadoDePaso = 'hecho' | 'actual' | 'espera' | 'pendiente'

export type Paso = { etiqueta: string; estado: EstadoDePaso }

/** Arma los pasos a partir del índice del paso en curso. */
export function pasosDesde(etiquetas: string[], indiceActual: number, trabado = false): Paso[] {
  return etiquetas.map((etiqueta, indice) => ({
    etiqueta,
    estado: indice < indiceActual ? 'hecho' : indice === indiceActual ? (trabado ? 'espera' : 'actual') : 'pendiente',
  }))
}
