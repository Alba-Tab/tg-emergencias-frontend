import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Form, Input, Label, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { MensajeDeCampo, textoDeErrores } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { BotonPrincipal } from '../../shared/ui/botones'
import { PanelConfirmacion } from '../flota/PanelConfirmacion'
import type { EditarParamedico, Paramedico } from './api'
import { editarParamedicoMutation, registrarParamedicoMutation } from './queries'

const esquema = z.object({
  nombreCompleto: z.string().trim().min(1, 'El nombre completo es obligatorio.').max(255, 'El nombre es demasiado largo.'),
  // El backend no valida el formato del celular: se pide el mismo que exige para el teléfono de un traslado.
  telefono: z
    .string()
    .trim()
    .min(1, 'El celular es obligatorio.')
    .regex(/^\+?[0-9][0-9 -]{6,28}$/, 'Escribe solo números, por ejemplo 72665897.'),
})

type Props = {
  /** Sin paramédico se registra uno nuevo; con él se corrigen su nombre y su celular. */
  paramedico?: Paramedico
  onListo: (paramedico: Paramedico) => void
  onCerrar: () => void
}

/**
 * Registrar o corregir a un paramédico. El celular no es solo un contacto: con él y su PIN entra a su app, y no puede
 * repetirse entre los activos. Por eso cambiarlo se confirma aparte.
 */
export function FormularioParamedico({ paramedico, onListo, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const registrar = useMutation(registrarParamedicoMutation(queryClient))
  const editar = useMutation(editarParamedicoMutation(queryClient))
  const [telefonoPorConfirmar, setTelefonoPorConfirmar] = useState<EditarParamedico | null>(null)
  const [errorDeTelefono, setErrorDeTelefono] = useState<string | null>(null)

  async function guardar(datos: EditarParamedico) {
    setErrorDeTelefono(null)
    try {
      const guardado = paramedico
        ? await editar.mutateAsync({ id: paramedico.id, datos })
        : await registrar.mutateAsync(datos)
      toast.show(paramedico ? 'Datos corregidos' : 'Paramédico agregado', {
        message: paramedico ? guardado.nombreCompleto : `${guardado.nombreCompleto}: ahora genera su código de activación.`,
      })
      onListo(guardado)
    } catch (error) {
      setTelefonoPorConfirmar(null)
      if (codigoDeError(error) === 'TELEFONO_DUPLICADO') {
        setErrorDeTelefono(mensajeDeError(error))
        return
      }
      toast.show('No se pudo guardar', { message: mensajeDeError(error) })
    }
  }

  const form = useForm({
    defaultValues: { nombreCompleto: paramedico?.nombreCompleto ?? '', telefono: paramedico?.telefono ?? '' },
    validators: { onSubmit: esquema },
    onSubmit: async ({ value }) => {
      const datos = esquema.parse(value)
      if (paramedico && datos.telefono !== paramedico.telefono) {
        setTelefonoPorConfirmar(datos)
        return
      }
      await guardar(datos)
    },
  })

  // La confirmación flota encima del panel, que queda atrás con lo que se estaba cargando.
  function confirmacion() {
    if (!(paramedico && telefonoPorConfirmar)) {
      return null
    }
    const primerNombre = paramedico.nombreCompleto.split(/\s+/)[0] ?? paramedico.nombreCompleto
    return (
      <PanelConfirmacion
        titulo="¿Cambiar su celular?"
        descripcion={`${primerNombre} va a entrar a su app con el número nuevo y su mismo PIN.`}
        despues={['Con el número anterior ya no va a poder entrar: avísale que use el nuevo.']}
        textoConfirmar="Cambiar el celular"
        pendiente={editar.isPending}
        onVolver={() => setTelefonoPorConfirmar(null)}
        onConfirmar={() => {
          guardar(telefonoPorConfirmar).catch(() => {})
        }}
      >
        <XStack items="center" gap={12} px={14} py={12} rounded={10} bg="$fondo" flexWrap="wrap">
          <Text fontFamily="$mono" fontSize={14} color="$textoSecundario">
            {paramedico.telefono}
          </Text>
          <Text fontSize={14} color="$textoSecundario">
            →
          </Text>
          <Text fontFamily="$mono" fontSize={14} fontWeight="600" color="$texto">
            {telefonoPorConfirmar.telefono}
          </Text>
        </XStack>
      </PanelConfirmacion>
    )
  }

  return (
    <>
      <PanelLateral
        titulo={paramedico ? 'Corregir nombre y celular' : 'Agregar paramédico'}
        descripcion={paramedico ? paramedico.nombreCompleto : 'Después le asignas una ambulancia y le generas su código de activación.'}
        onCerrar={onCerrar}
      >
        <Form gap={20} onSubmit={() => form.handleSubmit().catch(() => {})}>
          <form.Field name="nombreCompleto">
            {(field) => (
              <YStack gap={6}>
                <Label htmlFor="nombreCompleto" color="$texto" fontSize={13} fontWeight="500">
                  Nombre completo
                </Label>
                <Input
                  id="nombreCompleto"
                  size="$4"
                  autoFocus
                  value={field.state.value}
                  onChange={(evento) => field.handleChange(evento.currentTarget.value)}
                  onBlur={field.handleBlur}
                  borderColor={field.state.meta.isValid ? '$bordeFuerte' : '$primario'}
                />
                <MensajeDeCampo texto={textoDeErrores(field.state.meta.errors)} />
              </YStack>
            )}
          </form.Field>

          <form.Field name="telefono">
            {(field) => (
              <YStack gap={6}>
                <Label htmlFor="telefono" color="$texto" fontSize={13} fontWeight="500">
                  Celular
                </Label>
                <Input
                  id="telefono"
                  size="$4"
                  type="tel"
                  fontFamily="$mono"
                  value={field.state.value}
                  onChange={(evento) => {
                    setErrorDeTelefono(null)
                    field.handleChange(evento.currentTarget.value)
                  }}
                  onBlur={field.handleBlur}
                  borderColor={field.state.meta.isValid && !errorDeTelefono ? '$bordeFuerte' : '$primario'}
                />
                <Paragraph color="$textoSecundario" fontSize={12} lineHeight={16}>
                  Con este número y su PIN entra a su app. No puede repetir el de otro paramédico activo.
                </Paragraph>
                <MensajeDeCampo texto={errorDeTelefono ?? textoDeErrores(field.state.meta.errors)} />
              </YStack>
            )}
          </form.Field>

          <form.Subscribe selector={(estado) => [estado.isSubmitting] as const}>
            {([enviando]) => (
              <XStack gap={8} flexWrap="wrap">
                <BotonPrincipal size="$4" type="submit" disabled={enviando} icon={enviando ? <Spinner size="small" color="$superficie" /> : undefined}>
                  <Button.Text color="$superficie">{paramedico ? 'Guardar' : 'Agregar paramédico'}</Button.Text>
                </BotonPrincipal>
                <Button size="$4" variant="outlined" disabled={enviando} onPress={onCerrar}>
                  <Button.Text color="$texto">Cancelar</Button.Text>
                </Button>
              </XStack>
            )}
          </form.Subscribe>
        </Form>
      </PanelLateral>
      {confirmacion()}
    </>
  )
}
