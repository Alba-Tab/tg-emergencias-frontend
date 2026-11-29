import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, Input, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { InsigniaPrioridad } from '../../shared/prioridad/InsigniaPrioridad'
import type { Derivacion, OpcionDeDerivacion } from '../coordinacion/api'
import { decidirDerivacionMutation, marcarDerivacionVistaMutation } from '../coordinacion/queries'
import { efectoSiSeCumple, explicacionDe, TEXTO_DE_LA_OPCION, TITULO_DEL_MOTIVO } from '../coordinacion/textos'
import { asuntoDe, cuentaRegresiva, segundosParaVencer } from './textos'

type Props = {
  derivacion: Derivacion
  ahora: number
  /** Se resalta la que se abrió desde la barra o desde un caso. */
  enfocada?: boolean
}

/**
 * Una pregunta del agente a la central. Dice qué pasa, por qué no lo pudo resolver solo, qué cambia según la
 * respuesta y qué se aplica si nadie contesta. Las opciones son las que manda el backend, todas del mismo peso:
 * ninguna se recomienda por encima de otra.
 */
export function TarjetaDeDecision({ derivacion, ahora, enfocada = false }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const decidir = useMutation(decidirDerivacionMutation(queryClient))
  const marcarVista = useMutation(marcarDerivacionVistaMutation(queryClient))
  const [nota, setNota] = useState('')
  const vencida = derivacion.estado === 'VENCIDA'
  const segundos = segundosParaVencer(derivacion, ahora)
  const efecto = derivacion.motivo === 'CONDICION_SIN_RESOLVER' ? efectoSiSeCumple(derivacion) : null

  function contestar(opcion: OpcionDeDerivacion) {
    decidir.mutate(
      { id: derivacion.id, opcion, nota: nota.trim() || null },
      {
        onSuccess: () => toast.show('Respuesta registrada', { message: TEXTO_DE_LA_OPCION[opcion] }),
        onError: (error) =>
          toast.show(codigoDeError(error) === 'DERIVACION_CERRADA' ? 'Ya no esperaba respuesta' : 'No se pudo registrar', {
            message: mensajeDeError(error),
          }),
      },
    )
  }

  return (
    <YStack
      render="article"
      gap={12}
      p={16}
      rounded={12}
      borderWidth={1}
      borderColor={vencida ? '$borde' : enfocada ? '$primario' : '$bordeFuerte'}
      bg="$superficie"
    >
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
        <XStack items="center" height={24} px={10} rounded={999} bg="$fueraServicioTinte">
          <Text fontSize={12} fontWeight="500" color="$fueraServicioTexto">
            {TITULO_DEL_MOTIVO[derivacion.motivo]}
          </Text>
        </XStack>
        {vencida ? (
          <Text fontSize={12} fontWeight="500" color="$fueraServicioTexto">
            Venció sin respuesta
          </Text>
        ) : (
          <XStack px={8} py={2} rounded={6} bg={segundos <= 30 ? '$primario' : '$fueraServicioTinte'} aria-label={`Vence en ${segundos} segundos`}>
            <Text fontFamily="$mono" fontSize={13} fontWeight="500" color={segundos <= 30 ? '$primarioTexto' : '$texto'}>
              {cuentaRegresiva(segundos)}
            </Text>
          </XStack>
        )}
      </XStack>

      <Text fontSize={17} lineHeight={24} fontWeight="600" color="$texto">
        {asuntoDe(derivacion)}
      </Text>

      <XStack items="center" gap={10} flexWrap="wrap">
        {derivacion.prioridad ? <InsigniaPrioridad prioridad={derivacion.prioridad} /> : null}
        <Link to="/incidentes/$incidenteId" params={{ incidenteId: derivacion.incidenteId }}>
          <Text fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
            Ver el caso
          </Text>
        </Link>
      </XStack>

      <YStack gap={4}>
        {explicacionDe(derivacion).map((linea) => (
          <Paragraph key={linea} fontSize={14} lineHeight={21} color="$fueraServicioTexto">
            {linea}
          </Paragraph>
        ))}
      </YStack>

      {efecto ? (
        <YStack p={12} rounded={10} bg="$fondo" gap={2}>
          <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
            Qué cambia
          </Text>
          <Paragraph fontSize={14} lineHeight={21} color="$texto">
            {efecto}
          </Paragraph>
        </YStack>
      ) : null}

      {vencida ? (
        <YStack gap={10}>
          <Paragraph fontSize={14} lineHeight={20} color="$texto">
            {`Nadie respondió a tiempo y se aplicó: ${derivacion.opcionElegida ? TEXTO_DE_LA_OPCION[derivacion.opcionElegida] : '—'}.`}
          </Paragraph>
          <Button size="$3" self="flex-start" disabled={marcarVista.isPending} onPress={() => marcarVista.mutate(derivacion.id)}>
            <Button.Text color="$texto">Entendido</Button.Text>
          </Button>
        </YStack>
      ) : (
        <YStack gap={8}>
          {derivacion.opciones.map((opcion) => (
            <Button
              key={opcion.codigo}
              size="$4"
              justify="flex-start"
              disabled={decidir.isPending}
              icon={decidir.isPending && decidir.variables?.opcion === opcion.codigo ? <Spinner /> : undefined}
              onPress={() => contestar(opcion.codigo)}
            >
              <Button.Text color="$texto" fontWeight="500">
                {opcion.texto}
              </Button.Text>
            </Button>
          ))}
          <Input
            size="$3"
            placeholder="Nota (opcional): qué verificaste o a quién llamaste"
            aria-label="Nota de la decisión"
            value={nota}
            maxLength={1000}
            onChange={(evento) => setNota(evento.currentTarget.value)}
            borderColor="$bordeFuerte"
          />
          <Text fontSize={12} lineHeight={16} color="$fueraServicioTexto">
            {`Si nadie responde en ${cuentaRegresiva(segundos)}, se aplica: ${TEXTO_DE_LA_OPCION[derivacion.opcionSegura]}.`}
          </Text>
        </YStack>
      )}
    </YStack>
  )
}
