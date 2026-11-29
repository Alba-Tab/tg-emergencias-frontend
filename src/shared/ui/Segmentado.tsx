import { Text, XStack } from 'tamagui'

type Opcion<T extends string> = { valor: T; etiqueta: string }

type Props<T extends string> = {
  etiqueta: string
  opciones: Opcion<T>[]
  valor: T
  onCambiar: (valor: T) => void
}

/** Un filtro de pocas opciones (En curso / Cerradas, Ambulancias / Personal). La elegida se ve como pestaña blanca. */
export function Segmentado<T extends string>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  return (
    <XStack role="group" aria-label={etiqueta} self="flex-start" maxW="100%" gap={4} p={4} rounded={10} bg="$fueraServicioTinte" flexWrap="wrap">
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor
        return (
          <XStack
            key={opcion.valor}
            render="button"
            aria-pressed={elegida}
            onPress={() => onCambiar(opcion.valor)}
            cursor="pointer"
            minH={36}
            px={14}
            items="center"
            rounded={8}
            borderWidth={1}
            borderColor={elegida ? '$borde' : 'transparent'}
            bg={elegida ? '$superficie' : 'transparent'}
            focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
          >
            <Text fontSize={14} fontWeight={elegida ? '600' : '500'} color={elegida ? '$texto' : '$fueraServicioTexto'}>
              {opcion.etiqueta}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}

/** Pestañas de una tarjeta (Lo que se sabe, Fotos y audios…): subrayan la elegida. */
export function Pestanas<T extends string>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  return (
    <XStack role="tablist" aria-label={etiqueta} gap={20} px={24} borderBottomWidth={1} borderColor="$borde" flexWrap="wrap">
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor
        return (
          <XStack
            key={opcion.valor}
            render="button"
            role="tab"
            aria-selected={elegida}
            onPress={() => onCambiar(opcion.valor)}
            cursor="pointer"
            minH={44}
            items="center"
            borderBottomWidth={2}
            borderColor={elegida ? '$texto' : 'transparent'}
            bg="transparent"
            focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
          >
            <Text fontSize={14} fontWeight={elegida ? '600' : '500'} color={elegida ? '$texto' : '$textoSecundario'}>
              {opcion.etiqueta}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}
