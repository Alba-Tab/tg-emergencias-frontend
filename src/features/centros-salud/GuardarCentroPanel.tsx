import { useForm } from '@tanstack/react-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Label, Spinner, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { mensajeDeError } from '../../shared/api/cliente'
import { MensajeDeCampo, textoDeErrores } from '../../shared/ui/EstadosDeCarga'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { SelectorDePunto } from '../../shared/ui/SelectorDePunto'
import { BotonPrincipal } from '../../shared/ui/botones'
import type { CentroSalud } from './api'
import { corregirCentroSaludMutation, registrarCentroSaludMutation } from './queries'

function coordenada(limite: number, nombre: string) {
  return z
    .string()
    .trim()
    .min(1, `Marca el punto en el mapa o escribe la ${nombre}.`)
    .refine((texto) => Number.isFinite(Number(texto)) && Math.abs(Number(texto)) <= limite, {
      message: `La ${nombre} va de -${limite} a ${limite}.`,
    })
}

const esquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre del centro es obligatorio.').max(255, 'El nombre es demasiado largo.'),
  direccion: z.string().trim().max(255, 'La dirección es demasiado larga.'),
  latitud: coordenada(90, 'latitud'),
  longitud: coordenada(180, 'longitud'),
})

type Props = {
  /** El centro a corregir, o null para registrar uno nuevo. */
  centro: CentroSalud | null
  onCerrar: () => void
}

/**
 * PB-24: registrar o corregir un centro de salud en el panel lateral. Se monta solo mientras está abierto, así el
 * formulario siempre arranca con los datos del centro elegido (o vacío). El punto es obligatorio: sin él no se guarda.
 */
export function GuardarCentroPanel({ centro, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const registrar = useMutation(registrarCentroSaludMutation(queryClient))
  const corregir = useMutation(corregirCentroSaludMutation(queryClient))

  const form = useForm({
    defaultValues: {
      nombre: centro?.nombre ?? '',
      direccion: centro?.direccion ?? '',
      latitud: centro ? String(centro.latitud) : '',
      longitud: centro ? String(centro.longitud) : '',
    },
    validators: { onSubmit: esquema },
    onSubmit: async ({ value }) => {
      const valores = esquema.parse(value)
      const datos = {
        nombre: valores.nombre,
        direccion: valores.direccion || null,
        latitud: Number(valores.latitud),
        longitud: Number(valores.longitud),
      }
      try {
        const guardado = centro
          ? await corregir.mutateAsync({ id: centro.id, datos })
          : await registrar.mutateAsync(datos)
        toast.show(centro ? 'Centro actualizado' : 'Centro registrado', {
          message: centro
            ? `Se guardaron los datos de ${guardado.nombre}.`
            : `${guardado.nombre} ya se ofrece como destino.`,
        })
        onCerrar()
      } catch (error) {
        toast.show('No se pudo guardar el centro', { message: mensajeDeError(error) })
      }
    },
  })

  return (
    <PanelLateral
      titulo={centro ? 'Corregir centro de salud' : 'Agregar centro de salud'}
      descripcion={
        centro
          ? 'Lo que ya se entregó en este centro sigue apuntándolo con los datos nuevos.'
          : 'Queda activo: el paramédico y el ciudadano lo ven como destino desde ya.'
      }
      onCerrar={onCerrar}
    >
          <Form gap={20} onSubmit={() => form.handleSubmit().catch(() => {})}>
            <YStack gap={16}>
              <form.Field name="nombre">
                {(field) => (
                  <YStack gap={6}>
                    <Label htmlFor="nombre-centro" color="$texto" fontSize={13} fontWeight="500">
                      Nombre
                    </Label>
                    <Input
                      id="nombre-centro"
                      size="$4"
                      placeholder="Ej.: Hospital de Niños Mario Ortiz"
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

              <form.Field name="direccion">
                {(field) => (
                  <YStack gap={6}>
                    <Label htmlFor="direccion-centro" color="$texto" fontSize={13} fontWeight="500">
                      Dirección (opcional)
                    </Label>
                    <Input
                      id="direccion-centro"
                      size="$4"
                      placeholder="Ej.: Av. Irala esq. Ejército Nacional"
                      value={field.state.value}
                      onChange={(evento) => field.handleChange(evento.currentTarget.value)}
                      onBlur={field.handleBlur}
                      borderColor={field.state.meta.isValid ? '$bordeFuerte' : '$primario'}
                    />
                    <MensajeDeCampo texto={textoDeErrores(field.state.meta.errors)} />
                  </YStack>
                )}
              </form.Field>

              <YStack gap={8}>
                <Label color="$texto" fontSize={13} fontWeight="500">
                  Ubicación: toca el mapa donde está la entrada del centro
                </Label>
                <form.Subscribe selector={(estado) => [estado.values.latitud, estado.values.longitud] as const}>
                  {([latitud, longitud]) => {
                    const lat = Number(latitud)
                    const lng = Number(longitud)
                    const punto =
                      latitud.trim() && longitud.trim() && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
                    return (
                      <SelectorDePunto
                        punto={punto}
                        titulo="Ubicación del centro"
                        onElegir={({ lat: nuevaLat, lng: nuevaLng }) => {
                          form.setFieldValue('latitud', nuevaLat.toFixed(6))
                          form.setFieldValue('longitud', nuevaLng.toFixed(6))
                        }}
                      />
                    )
                  }}
                </form.Subscribe>

                <XStack gap={12}>
                  {(['latitud', 'longitud'] as const).map((nombre) => (
                    <form.Field key={nombre} name={nombre}>
                      {(field) => (
                        <YStack gap={6} flex={1}>
                          <Label htmlFor={`${nombre}-centro`} color="$textoSecundario" fontSize={12} fontWeight="500">
                            {nombre === 'latitud' ? 'Latitud' : 'Longitud'}
                          </Label>
                          <Input
                            id={`${nombre}-centro`}
                            size="$3"
                            fontFamily="$mono"
                            inputMode="decimal"
                            placeholder={nombre === 'latitud' ? '-17.783300' : '-63.182100'}
                            value={field.state.value}
                            onChange={(evento) => field.handleChange(evento.currentTarget.value)}
                            onBlur={field.handleBlur}
                            borderColor={field.state.meta.isValid ? '$bordeFuerte' : '$primario'}
                          />
                          <MensajeDeCampo texto={textoDeErrores(field.state.meta.errors)} />
                        </YStack>
                      )}
                    </form.Field>
                  ))}
                </XStack>
              </YStack>
            </YStack>

            <form.Subscribe selector={(estado) => [estado.isSubmitting] as const}>
              {([enviando]) => (
                <XStack gap={8} flexWrap="wrap">
                  <Button size="$4" variant="outlined" disabled={enviando} onPress={onCerrar}>
                    Cancelar
                  </Button>
                  <BotonPrincipal
                    size="$4"
                    type="submit"
                    disabled={enviando}
                    opacity={enviando ? 0.6 : 1}
                    icon={enviando ? <Spinner size="small" color="$accionSobre" /> : undefined}
                  >
                    <Button.Text color="$accionSobre">{centro ? 'Guardar' : 'Agregar'}</Button.Text>
                  </BotonPrincipal>
                </XStack>
              )}
            </form.Subscribe>
          </Form>
    </PanelLateral>
  )
}
