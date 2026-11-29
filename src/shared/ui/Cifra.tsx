import { Text, XStack, YStack } from 'tamagui'

type Props = {
  etiqueta: string
  valor: string
  detalle?: string
  /** El detalle en rojo: solo cuando pide una decisión. */
  pideDecision?: boolean
  /** Un punto de color junto a la etiqueta, el mismo que lleva ese dato en los gráficos de la pantalla. */
  color?: ColorDeDato
}

export type ColorDeDato = '$accion' | '$serieDos' | '$disponible' | '$enAtencion' | '$fueraServicio' | '$primario'

/** Un número clave de la pantalla: lo que se mira de reojo antes que la lista. */
export function Cifra({ etiqueta, valor, detalle, pideDecision = false, color }: Props) {
  return (
    <YStack minW={0} gap={4} px={18} py={16} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      <XStack items="center" gap={8}>
        {color ? <XStack width={8} height={8} rounded={999} bg={color} /> : null}
        <Text fontSize={13} lineHeight={18} color="$textoSecundario">
          {etiqueta}
        </Text>
      </XStack>
      <Text fontSize={28} lineHeight={36} fontWeight="600" color="$texto">
        {valor}
      </Text>
      {detalle ? (
        <Text
          fontSize={13}
          lineHeight={18}
          fontWeight={pideDecision ? '500' : '400'}
          color={pideDecision ? '$primarioTinteTexto' : '$fueraServicioTexto'}
        >
          {detalle}
        </Text>
      ) : null}
    </YStack>
  )
}
