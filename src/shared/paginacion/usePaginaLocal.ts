import { useState } from 'react'

/**
 * Pagina en el navegador una lista que el backend manda entera. `clave` es lo que la filtra (la pestaña elegida, la
 * búsqueda): si cambia, vuelve a la primera página. Si la lista se achica, nunca queda en una página vacía.
 */
export function usePaginaLocal<T>(lista: T[], tamano: number, clave = '') {
  const [estado, setEstado] = useState({ clave, pagina: 0 })
  const totalPaginas = Math.max(1, Math.ceil(lista.length / tamano))
  const pagina = Math.min(estado.clave === clave ? estado.pagina : 0, totalPaginas - 1)
  return {
    visibles: lista.slice(pagina * tamano, (pagina + 1) * tamano),
    pagina,
    totalPaginas,
    totalElementos: lista.length,
    desde: pagina * tamano + 1,
    irA: (nueva: number) => setEstado({ clave, pagina: nueva }),
  }
}
