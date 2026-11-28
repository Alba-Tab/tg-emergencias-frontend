import { Text, YStack } from 'tamagui'

type Props = {
  etiqueta: string
  valor: string
  detalle?: string
  /** El detalle en rojo: solo cuando pide una decisión. */
  pideDecision?: boolean
}

/** Un número clave de la pantalla: lo que se mira de reojo antes que la lista. */
export function Cifra({ etiqueta, valor, detalle, pideDecision = false }: Props) {
  return (
    <YStack flex={1} minW={180} gap={4} px={18} py={16} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      <Text fontSize={13} lineHeight={18} color="$textoSecundario">
        {etiqueta}
      </Text>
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
