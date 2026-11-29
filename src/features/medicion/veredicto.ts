import type { Medicion, ResultadoDeCondicion } from './api'

export type Veredicto = 'cumple' | 'no-cumple' | 'pocos-casos'

/**
 * Si una condición llega a las metas de la prueba con los umbrales que tiene hoy el protocolo. Con pocos casos el
 * backend manda una advertencia (menos de 30 medidos o menos de 5 ciertos) y no se juzga. Si nunca actuó sola, no hay
 * acierto que medir: cuenta solo lo que dejó pasar.
 */
export function veredictoDe(resultado: ResultadoDeCondicion, medicion: Medicion): Veredicto {
  const { medido } = resultado
  if (medido.advertencia !== null || medido.actuales === null) {
    return 'pocos-casos'
  }
  const { precisionAlActuar, cobertura } = medido.actuales
  const acierta = precisionAlActuar === null || precisionAlActuar >= medicion.objetivoDePrecision
  const conserva = cobertura !== null && cobertura >= medicion.objetivoDeCobertura
  return acierta && conserva ? 'cumple' : 'no-cumple'
}

/** "Cumple las metas en 3 de 6 condiciones", o null si la prueba no terminó. */
export function resumenDe(medicion: Medicion): string | null {
  if (medicion.estado !== 'HECHA' || !medicion.resultados) {
    return null
  }
  const cumplen = medicion.resultados.filter((resultado) => veredictoDe(resultado, medicion) === 'cumple').length
  return `Cumple las metas en ${cumplen} de ${medicion.resultados.length} condiciones`
}

/** "9 de cada 10" a partir de 0,9: las metas se dicen en palabras, no en decimales. */
export function enPalabras(proporcion: number) {
  const opciones: [number, string][] = [
    [0.01, '1 de cada 100'],
    [0.05, '1 de cada 20'],
    [0.1, '1 de cada 10'],
    [0.5, '1 de cada 2'],
    [0.8, '8 de cada 10'],
    [0.9, '9 de cada 10'],
    [0.95, '19 de cada 20'],
    [0.99, '99 de cada 100'],
    [1, 'todas'],
  ]
  return opciones.find(([valor]) => Math.abs(valor - proporcion) < 0.001)?.[1] ?? `${Math.round(proporcion * 100)} de cada 100`
}
