import { createContext, useContext } from 'react'

export type EstadoDelPanel = {
  abierto: boolean
  /** La derivación que se resalta al abrir el panel desde un caso o desde la barra. */
  enfocada: number | null
  abrir: (derivacionId?: number | null) => void
  cerrar: () => void
}

export const ContextoDelPanel = createContext<EstadoDelPanel | null>(null)

/** El panel de decisiones vive en el marco del panel: se abre desde cualquier pantalla sin salir de ella. */
export function usePanelDeDecisiones() {
  const valor = useContext(ContextoDelPanel)
  if (!valor) {
    throw new Error('usePanelDeDecisiones va dentro de ProveedorDeDecisiones')
  }
  return valor
}
