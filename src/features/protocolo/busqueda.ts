/**
 * Lo que puede llegar en la URL del borrador, por ejemplo desde una propuesta del analista: qué tipo mostrar y qué
 * regla abrir para editar. Los dos son códigos del protocolo; lo que llega mal se ignora.
 */
export type BusquedaBorrador = {
  tipo?: string
  condicion?: string
}

export function validarBusquedaBorrador(busqueda: Record<string, unknown>): BusquedaBorrador {
  const texto = (valor: unknown) => (typeof valor === 'string' && /^[A-Z][A-Z0-9_]{1,59}$/.test(valor) ? valor : undefined)
  return { tipo: texto(busqueda.tipo), condicion: texto(busqueda.condicion) }
}
