import type { ReactNode } from 'react'
import { Button, Paragraph, Spinner, Text, XStack, YStack } from 'tamagui'
import { BotonPrimario, BotonPrincipal } from '../../shared/ui/botones'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

type Props = {
  titulo: string
  descripcion: ReactNode
  /** Lo que pasa después de confirmar, dicho antes de hacerlo. */
  despues: string[]
  textoConfirmar: string
  onConfirmar: () => void
  onVolver: () => void
  pendiente?: boolean
  /** `peligro` va en rojo: bajas y desactivaciones. El resto en oscuro. */
  peligro?: boolean
  children?: ReactNode
}

/**
 * La confirmación de una acción que cambia la operación: una ventana emergente encima de lo que se estaba mirando, que
 * queda atrás para no perder el contexto. Se cierra con Volver, con Esc o tocando afuera, salvo mientras se guarda.
 */
export function PanelConfirmacion({
  titulo,
  descripcion,
  despues,
  textoConfirmar,
  onConfirmar,
  onVolver,
  pendiente = false,
  peligro = false,
  children,
}: Props) {
  const icono = pendiente ? <Spinner size="small" color={peligro ? '$primarioTexto' : '$accionSobre'} /> : undefined
  return (
    <VentanaEmergente titulo={titulo} onCerrar={onVolver} bloqueada={pendiente}>
      <Paragraph fontSize={14} lineHeight={21} color="$texto">
        {descripcion}
      </Paragraph>
      {children}
      {despues.length > 0 ? (
        <YStack gap={6} p={12} rounded={10} bg="$fondo">
          <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
            Qué pasa después
          </Text>
          {despues.map((linea) => (
            <Paragraph key={linea} fontSize={13} lineHeight={19} color="$texto">
              {linea}
            </Paragraph>
          ))}
        </YStack>
      ) : null}
      <XStack gap={8} flexWrap="wrap" justify="flex-end">
        <Button size="$4" variant="outlined" disabled={pendiente} onPress={onVolver}>
          <Button.Text color="$texto">Volver</Button.Text>
        </Button>
        {peligro ? (
          <BotonPrimario size="$4" disabled={pendiente} icon={icono} onPress={onConfirmar}>
            <Button.Text color="$primarioTexto">{textoConfirmar}</Button.Text>
          </BotonPrimario>
        ) : (
          <BotonPrincipal size="$4" disabled={pendiente} icon={icono} onPress={onConfirmar}>
            <Button.Text color="$accionSobre">{textoConfirmar}</Button.Text>
          </BotonPrincipal>
        )}
      </XStack>
    </VentanaEmergente>
  )
}
