import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Form, Input, Label, Paragraph, Spinner, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { MensajeDeCampo, textoDeErrores } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { TIPOS_UNIDAD, type Ambulancia, type TipoUnidad } from './api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { editarAmbulanciaMutation, registrarAmbulanciaMutation } from './queries'
import { SelectorTipoUnidad } from './SelectorTipoUnidad'

const esquema = z.object({
  placa: z.string().trim().min(1, 'La placa es obligatoria.').max(255, 'La placa es demasiado larga.'),
  tipoUnidad: z.enum(TIPOS_UNIDAD, { message: 'Elige el tipo de unidad.' }),
})

const MOTIVO_TIPO_BLOQUEADO =
  'El tipo no se puede cambiar con una atención en curso: es lo que decide qué traslados toma, y cambiarlo a mitad de viaje dejaría al paciente con una ambulancia que no le corresponde. La placa sí se puede corregir.'

type Props = {
  /** Sin ambulancia se registra una nueva; con ella se corrige su placa o su tipo. */
  ambulancia?: Ambulancia
  onListo: (ambulancia: Ambulancia) => void
  onCerrar: () => void
}

/** PB-01: registrar una ambulancia o corregir lo que se cargó mal. La placa repetida se muestra en su campo. */
export function FormularioAmbulancia({ ambulancia, onListo, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const registrar = useMutation(registrarAmbulanciaMutation(queryClient))
  const editar = useMutation(editarAmbulanciaMutation(queryClient))
  const [errorPlaca, setErrorPlaca] = useState<string | null>(null)
  const enAtencion = ambulancia?.estado === 'EN_ATENCION'

  const form = useForm({
    defaultValues: { placa: ambulancia?.placa ?? '', tipoUnidad: ambulancia?.tipoUnidad ?? ('' as TipoUnidad) },
    validators: { onSubmit: esquema },
    onSubmit: async ({ value }) => {
      setErrorPlaca(null)
      const datos = esquema.parse(value)
      try {
        const guardada = ambulancia
          ? await editar.mutateAsync({ id: ambulancia.id, datos })
          : await registrar.mutateAsync(datos)
        toast.show(ambulancia ? 'Ambulancia corregida' : 'Ambulancia agregada', { message: nombreDeAmbulancia(guardada.placa) })
        onListo(guardada)
      } catch (error) {
        if (codigoDeError(error) === 'PLACA_DUPLICADA') {
          setErrorPlaca(mensajeDeError(error))
          return
        }
        // `AMBULANCIA_EN_ATENCION` llega si salió a atender con el panel abierto: el backend tiene la última palabra.
        toast.show('No se pudo guardar', { message: mensajeDeError(error) })
      }
    },
  })

  return (
    <PanelLateral
      titulo={ambulancia ? 'Corregir placa y tipo' : 'Agregar ambulancia'}
      descripcion={ambulancia ? nombreDeAmbulancia(ambulancia.placa) : 'Queda activa y sin turno hasta que alguien de su tripulación lo abra.'}
      onCerrar={onCerrar}
    >
      <Form gap={20} onSubmit={() => form.handleSubmit().catch(() => {})}>
        <form.Field name="placa">
          {(field) => (
            <YStack gap={6}>
              <Label htmlFor="placa" color="$texto" fontSize={13} fontWeight="500">
                Placa
              </Label>
              <Input
                id="placa"
                size="$4"
                fontFamily="$mono"
                placeholder="Ej.: 3890-PLM"
                autoFocus
                value={field.state.value}
                onChange={(evento) => {
                  field.handleChange(evento.currentTarget.value)
                  setErrorPlaca(null)
                }}
                onBlur={field.handleBlur}
                borderColor={errorPlaca || !field.state.meta.isValid ? '$primario' : '$bordeFuerte'}
              />
              <Paragraph color="$textoSecundario" fontSize={12} lineHeight={16}>
                Se guarda en mayúsculas y sin espacios. No puede repetir la de otra ambulancia, aunque esté dada de baja.
              </Paragraph>
              <MensajeDeCampo texto={errorPlaca ?? textoDeErrores(field.state.meta.errors)} />
            </YStack>
          )}
        </form.Field>

        <form.Field name="tipoUnidad">
          {(field) => (
            <YStack gap={6}>
              <Label color="$texto" fontSize={13} fontWeight="500">
                Tipo de unidad
              </Label>
              <SelectorTipoUnidad
                valor={field.state.value}
                onElegir={field.handleChange}
                motivoBloqueado={enAtencion ? MOTIVO_TIPO_BLOQUEADO : undefined}
              />
              <MensajeDeCampo texto={textoDeErrores(field.state.meta.errors)} />
            </YStack>
          )}
        </form.Field>

        <form.Subscribe selector={(estado) => [estado.isSubmitting] as const}>
          {([enviando]) => (
            <XStack gap={8} flexWrap="wrap">
              <BotonPrincipal
                size="$4"
                type="submit"
                disabled={enviando}
                icon={enviando ? <Spinner size="small" color="$superficie" /> : undefined}
              >
                <Button.Text color="$superficie">{ambulancia ? 'Guardar' : 'Agregar ambulancia'}</Button.Text>
              </BotonPrincipal>
              <Button size="$4" variant="outlined" disabled={enviando} onPress={onCerrar}>
                <Button.Text color="$texto">Cancelar</Button.Text>
              </Button>
            </XStack>
          )}
        </form.Subscribe>
      </Form>
    </PanelLateral>
  )
}
