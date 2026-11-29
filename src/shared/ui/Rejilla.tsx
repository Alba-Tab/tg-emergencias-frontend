import type { ReactNode } from 'react'
import { YStack } from 'tamagui'

/**
 * Tarjetas del mismo tamaño: columnas iguales de al menos `anchoMinimo` y todas las filas tan altas como la más alta.
 * La última fila no estira sus tarjetas: quedan del ancho de las demás.
 */
export function Rejilla({ anchoMinimo = 260, children }: { anchoMinimo?: number; children: ReactNode }) {
  return (
    <YStack
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(min(${anchoMinimo}px, 100%), 1fr))`,
        gridAutoRows: '1fr',
        gap: 12,
      }}
    >
      {children}
    </YStack>
  )
}
