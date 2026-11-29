import type { ReactNode } from 'react'
import { Dialog, YStack, XStack } from 'tamagui'
import { BotonCerrar } from './PanelLateral'

type Props = {
  titulo: string
  descripcion?: string
  onCerrar: () => void
  /** Mientras se guarda no se cierra: ni con Esc, ni tocando afuera, ni con la ✕. */
  bloqueada?: boolean
  children: ReactNode
}

/**
 * Una pregunta corta que hay que contestar antes de seguir: una confirmación, un aviso, un código para copiar. Va
 * encima de la pantalla, con lo de atrás oscurecido y quieto. Si pide más de un par de campos o una lista larga, no es
 * una emergente: va en un panel lateral o en una pantalla propia (ver DESIGN.md, Contenedores).
 */
export function VentanaEmergente({ titulo, descripcion, onCerrar, bloqueada = false, children }: Props) {
  return (
    <Dialog modal open onOpenChange={(abierta) => !abierta && !bloqueada && onCerrar()}>
      <Dialog.Portal>
        <Dialog.Overlay key="velo" bg="$velo" transition="quick" enterStyle={{ opacity: 0 }} exitStyle={{ opacity: 0 }} />
        <Dialog.Content
          key="ventana"
          width={460}
          maxW="92%"
          maxH="85vh"
          overflowY="auto"
          p={0}
          rounded={14}
          bg="$superficie"
          borderWidth={1}
          borderColor="$borde"
          elevate
          transition="quick"
          enterStyle={{ opacity: 0, y: -12, scale: 0.97 }}
          exitStyle={{ opacity: 0, y: 8, scale: 0.97 }}
        >
          <XStack items="flex-start" justify="space-between" gap={12} px={24} pt={22} pb={4}>
            <YStack flex={1} minW={0} gap={4}>
              <Dialog.Title color="$texto" fontSize={18} lineHeight={24} fontWeight="600">
                {titulo}
              </Dialog.Title>
              {descripcion ? (
                <Dialog.Description color="$textoSecundario" fontSize={13} lineHeight={18}>
                  {descripcion}
                </Dialog.Description>
              ) : null}
            </YStack>
            {bloqueada ? null : <BotonCerrar onPress={onCerrar} />}
          </XStack>
          <YStack gap={16} px={24} pt={12} pb={24}>
            {children}
          </YStack>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  )
}
