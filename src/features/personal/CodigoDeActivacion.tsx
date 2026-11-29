import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Text, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { IconoCheck, IconoCopiar } from '../../shared/ui/iconos'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'
import { BotonPrincipal } from '../../shared/ui/botones'
import { PanelConfirmacion } from '../flota/PanelConfirmacion'
import type { Paramedico } from './api'
import { generarCodigoActivacionMutation, personalKeys } from './queries'

type Props = {
  paramedico: Paramedico
  onCerrar: () => void
}

/**
 * El código con que el paramédico activa su app y crea su PIN. Se genera al confirmar y no al abrir, porque cada código
 * nuevo anula al anterior sin usar y su acceso de antes: el PIN, el teléfono vinculado y sus sesiones. Solo se ve acá:
 * el servidor lo guarda cifrado y no lo vuelve a mostrar.
 */
export function CodigoDeActivacion({ paramedico, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const generar = useMutation(generarCodigoActivacionMutation())
  const [copiado, setCopiado] = useState(false)
  const codigo = generar.data
  const primerNombre = paramedico.nombreCompleto.split(/\s+/)[0] ?? paramedico.nombreCompleto

  // La fila cambia al generarlo (queda sin activar) y otra vez cuando lo usa: se recarga al cerrar.
  function cerrar() {
    void queryClient.invalidateQueries({ queryKey: personalKeys.todos })
    onCerrar()
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
    } catch {
      toast.show('No se pudo copiar el código', { message: 'Selecciónalo en la pantalla o díctaselo.' })
    }
  }

  if (!codigo) {
    return (
      <PanelConfirmacion
        titulo={`¿Generar un código para ${primerNombre}?`}
        descripcion={`Con el código, ${primerNombre} activa su app en su teléfono y crea el PIN que le piden al iniciar cada turno.`}
        despues={[
          paramedico.activado
            ? 'Su PIN y su teléfono vinculado dejan de servir en el acto y su app se cierra.'
            : 'Si le habías dado otro código que no usó, ese deja de servir.',
          'El código sirve una sola vez, vence en 24 horas y no se vuelve a mostrar.',
        ]}
        textoConfirmar="Generar código"
        pendiente={generar.isPending}
        onVolver={cerrar}
        onConfirmar={() =>
          generar.mutate(paramedico.id, {
            onError: (error) => {
              cerrar()
              toast.show('No se pudo generar el código', { message: mensajeDeError(error) })
            },
          })
        }
      />
    )
  }

  return (
    // Bloqueada: no se vuelve a mostrar, así que solo se cierra con Listo y no con un toque afuera por error.
    <VentanaEmergente titulo="Código de activación" descripcion={paramedico.nombreCompleto} onCerrar={cerrar} bloqueada>
      <YStack items="center" gap={6} py={20} px={16} rounded={12} bg="$fondo">
        <Text fontFamily="$mono" fontSize={34} lineHeight={42} fontWeight="600" letterSpacing={4} color="$texto" userSelect="all">
          {codigo.codigo}
        </Text>
        <Text fontSize={13} lineHeight={18} color="$textoSecundario">
          Vence el {fechaHoraCorta(codigo.venceEn)}
        </Text>
      </YStack>
      <Text fontSize={14} lineHeight={21} color="$texto">
        Entrégaselo en persona o díctaselo. No se vuelve a mostrar: si lo pierde, genera otro.
      </Text>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal size="$4" onPress={cerrar}>
          <Button.Text color="$accionSobre">Listo</Button.Text>
        </BotonPrincipal>
        <Button
          size="$4"
          variant="outlined"
          icon={copiado ? <IconoCheck size={16} /> : <IconoCopiar size={16} />}
          onPress={() => {
            void copiar(codigo.codigo)
          }}
        >
          <Button.Text color="$texto">{copiado ? 'Copiado' : 'Copiar código'}</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  )
}
