import type { ReactNode } from 'react'
import { Button, H2, Paragraph, XStack, YStack } from 'tamagui'
import { IconoCerrar } from './iconos'

type Props = {
  titulo: string
  descripcion?: string
  onCerrar: () => void
  children: ReactNode
  /** El panel de decisiones va en el marco, al lado de la columna que scrollea, y puede usar todo el alto. */
  enElMarco?: boolean
}

/**
 * El panel que se abre al costado de una pantalla: formularios, detalles y confirmaciones. Es un hermano del
 * contenido dentro de una fila que envuelve, así que lo corre a un lado en vez de taparlo; si no entra, baja debajo.
 * Su encabezado con Cerrar queda fijo arriba mientras su contenido scrollea.
 */
export function PanelLateral({ titulo, descripcion, onCerrar, children, enElMarco = false }: Props) {
  return (
    <YStack
      render="aside"
      aria-label={titulo}
      flexGrow={1}
      flexShrink={1}
      flexBasis={380}
      minW={0}
      self="flex-start"
      // Queda pegado arriba mientras la pantalla scrollea y, si es más alto que la ventana, scrollea por dentro.
      position="sticky"
      t={0}
      overflowY="auto"
      // Dentro de una pantalla le descuenta el margen de abajo de la columna: si no, al final del scroll la fila que
      // lo contiene lo empuja hacia arriba y se corta el título.
      style={{ maxHeight: enElMarco ? '100cqh' : 'calc(100cqh - 32px)' }}
      bg="$superficie"
      borderLeftWidth={1}
      borderColor="$borde"
      // El aire con el contenido lo pone el panel y no la columna: así una ventana emergente, que se monta en el mismo
      // lugar pero flota encima, no corre la pantalla.
      ml={enElMarco ? 0 : 20}
    >
      <XStack position="sticky" t={0} z={1} items="flex-start" justify="space-between" gap={12} px={20} pt={20} pb={12} bg="$superficie">
        <YStack flex={1} minW={0} gap={2}>
          <H2 color="$texto" fontSize={18} lineHeight={24} fontWeight="600">
            {titulo}
          </H2>
          {descripcion ? (
            <Paragraph color="$textoSecundario" fontSize={13} lineHeight={18}>
              {descripcion}
            </Paragraph>
          ) : null}
        </YStack>
        <BotonCerrar onPress={onCerrar} />
      </XStack>
      <YStack gap={16} px={20} pb={20}>
        {children}
      </YStack>
    </YStack>
  )
}

/** Cerrar es la acción más callada de un panel: un ícono sin relleno que se marca al pasar el mouse. */
export function BotonCerrar({ onPress }: { onPress: () => void }) {
  return (
    <Button
      size="$3"
      circular
      chromeless
      aria-label="Cerrar"
      icon={<IconoCerrar size={18} />}
      color="$textoSecundario"
      hoverStyle={{ bg: '$fueraServicioTinte' }}
      onPress={onPress}
    />
  )
}

/**
 * La fila que sostiene una pantalla y su panel lateral. El contenido toma casi todo el ancho y el panel 380 px; con el
 * menú plegado (1024 px) quedan 896 px: 480 + 20 + 380 entran lado a lado.
 */
export function ConPanelLateral({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <XStack flexWrap="wrap" items="stretch">
      <YStack flexGrow={999} flexShrink={1} flexBasis={480} minW={0} gap={24}>
        {children}
      </YStack>
      {panel}
    </XStack>
  )
}
