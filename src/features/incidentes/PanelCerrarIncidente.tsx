import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Label, Paragraph, Spinner, Text, TextArea, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { BotonPrimario } from '../../shared/ui/botones'
import { MensajeDeCampo, textoDeErrores } from '../../shared/ui/EstadosDeCarga'
import { OpcionElegible } from '../../shared/ui/OpcionElegible'
import { MOTIVOS_CIERRE_INCIDENTE, type MotivoCierreIncidente } from './api'
import { cerrarIncidenteMutation } from './queries'
import { OPCION_MOTIVO_CIERRE } from './textos'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

const esquema = z
  .object({
    motivo: z.enum(MOTIVOS_CIERRE_INCIDENTE, { message: 'Elige por qué lo cierras.' }),
    detalle: z.string().trim().max(1000, 'El detalle es demasiado largo.'),
  })
  .superRefine((valor, ctx) => {
    // Es lo que después sirve para evaluar el mal uso de una cuenta (PB-23): sin fundamento no cuenta.
    if (valor.motivo === 'FALSA_ALARMA_VERIFICADA' && !valor.detalle) {
      ctx.addIssue({ code: 'custom', path: ['detalle'], message: 'Escribe cómo se verificó que era una falsa alarma.' })
    }
  })

type Props = {
  incidenteId: number
  onCerrar: () => void
}

/**
 * Cerrar a mano un incidente que no se va a atender: era una falsa alarma, lo atendieron por otro medio, no hay
 * unidad que pueda ir u otro motivo. Es lo que hace el despachador cuando confirma que no hay nada que mandar. Se
 * confirma en el mismo panel porque no tiene vuelta atrás: a quienes pidieron la ambulancia les llega el aviso.
 *
 * Se monta solo al abrirlo, así el motivo siempre arranca sin elegir.
 */
export function PanelCerrarIncidente({ incidenteId, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const cerrar = useMutation(cerrarIncidenteMutation(queryClient))

  const form = useForm({
    defaultValues: { motivo: '' as MotivoCierreIncidente, detalle: '' },
    validators: { onSubmit: esquema },
    onSubmit: async ({ value }) => {
      const { motivo, detalle } = esquema.parse(value)
      try {
        await cerrar.mutateAsync({ id: incidenteId, motivo, detalle: detalle || null })
        toast.show('Caso cerrado', {
          message: 'Se les avisó a quienes pidieron la ambulancia.',
        })
        onCerrar()
      } catch (error) {
        toast.show('No se pudo cerrar el caso', { message: mensajeDeError(error) })
        // Cambió mientras se lo miraba: una unidad lo tomó, o ya estaba cerrado. El detalle se recarga y lo muestra.
        const codigo = codigoDeError(error)
        if (codigo === 'TRANSICION_INVALIDA' || codigo === 'INCIDENTE_CERRADO') {
          onCerrar()
        }
      }
    },
  })

  return (
    <VentanaEmergente
      titulo="Cerrar el caso"
      descripcion="Para cuando no se va a atender. Queda cerrado con el motivo que elijas y sale del mapa."
      onCerrar={onCerrar}
    >
          <form.Field name="motivo">
            {(campo) => (
              <YStack gap={8}>
                <Label color="$texto" fontSize={13} fontWeight="500">
                  ¿Por qué lo cierras?
                </Label>
                <YStack role="radiogroup" aria-label="Por qué lo cierras" gap={6}>
                  {MOTIVOS_CIERRE_INCIDENTE.map((motivo) => (
                    <OpcionElegible
                      key={motivo}
                      titulo={OPCION_MOTIVO_CIERRE[motivo].titulo}
                      detalle={OPCION_MOTIVO_CIERRE[motivo].detalle}
                      elegida={campo.state.value === motivo}
                      onElegir={() => campo.handleChange(motivo)}
                    />
                  ))}
                </YStack>
                <MensajeDeCampo texto={textoDeErrores(campo.state.meta.errors)} />
              </YStack>
            )}
          </form.Field>

          <form.Subscribe selector={(estado) => estado.values.motivo}>
            {(motivo) => (
              <form.Field name="detalle">
                {(campo) => (
                  <YStack gap={6}>
                    <Label htmlFor="detalle-cierre" color="$texto" fontSize={13} fontWeight="500">
                      {motivo === 'FALSA_ALARMA_VERIFICADA' ? '¿Cómo se verificó?' : 'Detalle (opcional)'}
                    </Label>
                    <TextArea
                      id="detalle-cierre"
                      size="$4"
                      rows={3}
                      placeholder={
                        motivo === 'FALSA_ALARMA_VERIFICADA'
                          ? 'Ej.: se devolvió la llamada y no había ninguna emergencia'
                          : undefined
                      }
                      value={campo.state.value}
                      onChangeText={campo.handleChange}
                      onBlur={campo.handleBlur}
                      borderColor={campo.state.meta.isValid ? '$bordeFuerte' : '$primario'}
                    />
                    {motivo === 'FALSA_ALARMA_VERIFICADA' ? (
                      <Paragraph fontSize={12} lineHeight={17} color="$textoSecundario">
                        Queda en el historial de quien pidió la ambulancia y sirve para evaluar el mal uso de su cuenta.
                      </Paragraph>
                    ) : null}
                    <MensajeDeCampo texto={textoDeErrores(campo.state.meta.errors)} />
                  </YStack>
                )}
              </form.Field>
            )}
          </form.Subscribe>

          <YStack gap={2} p={12} rounded={10} bg="$fondo">
            <Text fontSize={12} fontWeight="600" color="$textoSecundario">
              Qué pasa después
            </Text>
            <Paragraph fontSize={13} lineHeight={19} color="$texto">
              A quienes pidieron la ambulancia les llega un aviso de que su pedido se cerró, para que la vuelvan a pedir
              si todavía la necesitan. Las decisiones pendientes de este caso se retiran.
            </Paragraph>
          </YStack>

          <form.Subscribe selector={(estado) => [estado.isSubmitting] as const}>
            {([enviando]) => (
              <XStack gap={8} justify="flex-end">
                <Button size="$4" variant="outlined" disabled={enviando} onPress={onCerrar}>
                  Cancelar
                </Button>
                <BotonPrimario
                  size="$4"
                  disabled={enviando}
                  opacity={enviando ? 0.6 : 1}
                  icon={enviando ? <Spinner size="small" color="$primarioTexto" /> : undefined}
                  onPress={() => {
                    form.handleSubmit().catch(() => {})
                  }}
                >
                  <Button.Text color="$primarioTexto">Cerrar el caso</Button.Text>
                </BotonPrimario>
              </XStack>
            )}
          </form.Subscribe>
    </VentanaEmergente>
  )
}
