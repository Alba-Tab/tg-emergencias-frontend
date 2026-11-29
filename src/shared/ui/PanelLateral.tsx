import type { ReactNode } from 'react'
import { Button, H2, Paragraph, XStack, YStack } from 'tamagui'

type Props = {
  titulo: string
  descripcion?: string
  onCerrar: () => void
  children: ReactNode
}

/**
 * El panel que se abre al costado de una pantalla: formularios, detalles y confirmaciones. Es un hermano del
 * contenido dentro de una fila que envuelve, así que lo corre a un lado en vez de taparlo; si no entra, baja debajo.
 * Reemplaza a los diálogos: nada flota encima de la pantalla.
 */
export function PanelLateral({ titulo, descripcion, onCerrar, children }: Props) {
  return (
    <YStack
      render="aside"
      aria-label={titulo}
      flexGrow={1}
      flexShrink={1}
      flexBasis={380}
      minW={0}
      self="stretch"
      gap={16}
      p={20}
      bg="$superficie"
      borderLeftWidth={1}
      borderColor="$borde"
    >
      <XStack items="flex-start" justify="space-between" gap={12}>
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
        <Button size="$3" variant="outlined" onPress={onCerrar}>
          <Button.Text color="$texto">Cerrar</Button.Text>
        </Button>
      </XStack>
      {children}
    </YStack>
  )
}

/**
 * La fila que sostiene una pantalla y su panel lateral. El contenido toma casi todo el ancho y el panel 380 px; con el
 * menú plegado (1024 px) quedan 896 px: 480 + 20 + 380 entran lado a lado.
 */
export function ConPanelLateral({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <XStack flexWrap="wrap" items="stretch">
      <YStack flexGrow={999} flexShrink={1} flexBasis={480} minW={0} gap={24} pr={panel ? 20 : 0}>
        {children}
      </YStack>
      {panel}
    </XStack>
  )
}
