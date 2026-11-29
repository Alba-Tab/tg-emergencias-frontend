import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Label, Paragraph, TextArea, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { MensajeDeCampo } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { BotonPrincipal } from '../../shared/ui/botones'
import { PanelConfirmacion } from '../flota/PanelConfirmacion'
import type { HistorialDeCiudadano } from './api'
import { desactivarCuentaMutation, reactivarCuentaMutation } from './queries'

type Props = {
  ciudadano: HistorialDeCiudadano
  onListo: () => void
  onVolver: () => void
}

/**
 * PB-23: desactivar o reactivar la cuenta, según cómo esté. Primero el motivo, que queda registrado con la fecha y
 * quién lo hizo; después la confirmación con lo que pasa.
 */
export function DecisionDeCuenta({ ciudadano, onListo, onVolver }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const desactivar = useMutation(desactivarCuentaMutation(queryClient))
  const reactivar = useMutation(reactivarCuentaMutation(queryClient))
  const desactivando = ciudadano.activo
  const mutacion = desactivando ? desactivar : reactivar
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  // La confirmación flota encima del panel, que queda atrás con lo que se estaba cargando.
  function confirmacion() {
    if (!(confirmando)) {
      return null
    }
    return (
      <PanelConfirmacion
        titulo={desactivando ? `¿Desactivar la cuenta de ${ciudadano.nombre}?` : `¿Reactivar la cuenta de ${ciudadano.nombre}?`}
        descripcion={`Motivo: ${motivo.trim()}`}
        despues={
          desactivando
            ? [
                'Se le cierran las sesiones en el acto y deja de recibir avisos en su celular.',
                'No puede pedir ambulancias ni traslados. Si intenta entrar, la app le dice que llame al 160 ante una emergencia.',
                'Su historial se conserva.',
              ]
            : ['Vuelve a poder pedir ambulancias, después de entrar de nuevo con su número.', 'La desactivación anterior queda en el historial.']
        }
        textoConfirmar={desactivando ? 'Desactivar la cuenta' : 'Reactivar la cuenta'}
        peligro={desactivando}
        pendiente={mutacion.isPending}
        onVolver={() => setConfirmando(false)}
        onConfirmar={() =>
          mutacion.mutate(
            { id: ciudadano.id, motivo: motivo.trim() },
            {
              onSuccess: () => {
                toast.show(desactivando ? 'Cuenta desactivada' : 'Cuenta reactivada', { message: ciudadano.nombre })
                onListo()
              },
              onError: (error) => toast.show('No se pudo guardar la decisión', { message: mensajeDeError(error) }),
            },
          )
        }
      />
    )
  }

  function seguir() {
    if (!motivo.trim()) {
      setFalta(true)
      return
    }
    setConfirmando(true)
  }

  return (
    <>
      <PanelLateral
        titulo={desactivando ? 'Desactivar la cuenta' : 'Reactivar la cuenta'}
        descripcion={ciudadano.nombre}
        onCerrar={onVolver}
      >
        <YStack gap={6}>
          <Label htmlFor="motivo-cuenta" color="$texto" fontSize={13} fontWeight="500">
            Motivo
          </Label>
          <TextArea
            id="motivo-cuenta"
            size="$4"
            rows={4}
            autoFocus
            maxLength={1000}
            placeholder={desactivando ? 'Ej.: tres falsas alarmas verificadas en una semana' : 'Ej.: el celular lo usaba otra persona'}
            value={motivo}
            onChangeText={(texto: string) => {
              setMotivo(texto)
              setFalta(false)
            }}
            borderColor={falta ? '$primario' : '$bordeFuerte'}
          />
          <Paragraph fontSize={12} lineHeight={16} color="$textoSecundario">
            Queda registrado en la cuenta, con la fecha y quién lo hizo.
          </Paragraph>
          <MensajeDeCampo texto={falta ? 'Escribe el motivo para seguir.' : null} />
        </YStack>
        <XStack gap={8} flexWrap="wrap">
          <BotonPrincipal size="$4" onPress={seguir}>
            <Button.Text color="$accionSobre">Seguir</Button.Text>
          </BotonPrincipal>
          <Button size="$4" variant="outlined" onPress={onVolver}>
            <Button.Text color="$texto">Volver</Button.Text>
          </Button>
        </XStack>
      </PanelLateral>
      {confirmacion()}
    </>
  )
}
