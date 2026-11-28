import { useMemo, useState, type ReactNode } from 'react'
import { ContextoDelPanel, type EstadoDelPanel } from './contexto'

export function ProveedorDeDecisiones({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  const [enfocada, setEnfocada] = useState<number | null>(null)

  const valor = useMemo<EstadoDelPanel>(
    () => ({
      abierto,
      enfocada,
      abrir: (derivacionId = null) => {
        setEnfocada(derivacionId)
        setAbierto(true)
      },
      cerrar: () => setAbierto(false),
    }),
    [abierto, enfocada],
  )

  return <ContextoDelPanel.Provider value={valor}>{children}</ContextoDelPanel.Provider>
}
