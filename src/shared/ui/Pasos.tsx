import { Text, XStack, YStack } from 'tamagui'
import type { Paso } from './armarPasos'

const BARRA = {
  hecho: '$fueraServicioTexto',
  actual: '$enAtencionFuerte',
  espera: '$primario',
  pendiente: '$borde',
} as const

const TEXTO = {
  hecho: '$fueraServicioTexto',
  actual: '$texto',
  espera: '$primarioTinteTexto',
  pendiente: '$textoSecundario',
} as const

/** El avance de un caso o de un traslado en barras: se lee de reojo dónde está sin leer estados. */
export function Pasos({ pasos, grande = false }: { pasos: Paso[]; grande?: boolean }) {
  return (
    <XStack render="ol" aria-label="Avance" gap={6} m={0} p={0}>
      {pasos.map((paso) => (
        <YStack
          key={paso.etiqueta}
          render="li"
          flex={1}
          minW={0}
          gap={6}
          aria-current={paso.estado === 'actual' || paso.estado === 'espera' ? 'step' : undefined}
        >
          <XStack height={6} rounded={999} bg={BARRA[paso.estado]} />
          <Text
            fontSize={grande ? 13 : 12}
            lineHeight={16}
            fontWeight={paso.estado === 'actual' || paso.estado === 'espera' ? '600' : '400'}
            color={TEXTO[paso.estado]}
          >
            {paso.etiqueta}
          </Text>
        </YStack>
      ))}
    </XStack>
  )
}
