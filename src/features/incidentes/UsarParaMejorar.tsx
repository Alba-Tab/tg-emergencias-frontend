import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Input, Label, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { legible } from '../../shared/formato/codigo'
import { Segmentado } from '../../shared/ui/Segmentado'
import { protocoloVigenteQuery } from '../protocolo/queries'
import { evaluacionesQuery, guardarCasoDePruebaMutation, repetirEvaluacionMutation, type Repetida } from './mejora'

const RESULTADO: Record<string, string> = { CUMPLIDA: 'se cumple', EN_DUDA: 'en duda', NO_CUMPLIDA: 'no se cumple', SIN_EVALUAR: 'sin evaluar' }

/** "PERSONA_ATRAPADA: EN_DUDA → CUMPLIDA" dicho en palabras, con el enunciado de la condición si se conoce. */
function cambioLegible(cambio: string, enunciado: (codigo: string) => string) {
  const [codigo, resto = ''] = cambio.split(': ')
  const [antes, ahora] = resto.split(' → ')
  return `${enunciado(codigo)}: antes ${RESULTADO[antes] ?? antes}, ahora ${RESULTADO[ahora] ?? ahora}`
}

/**
 * Un caso cerrado sirve para probar al agente: se guarda como caso de prueba diciendo qué era cierto, o se vuelve a
 * evaluar con las reglas de hoy para ver qué cambiaría. Ninguna de las dos cambia nada del caso.
 */
export function UsarParaMejorar({ incidenteId }: { incidenteId: number }) {
  const toast = useToastController()
  const evaluaciones = useQuery(evaluacionesQuery(incidenteId))
  const vigente = useQuery(protocoloVigenteQuery())
  const guardar = useMutation(guardarCasoDePruebaMutation())
  const repetir = useMutation(repetirEvaluacionMutation())
  const [verdades, setVerdades] = useState<Record<string, boolean>>({})
  const [nota, setNota] = useState('')
  const [repetidas, setRepetidas] = useState<Repetida[] | null>(null)

  const ultima = [...(evaluaciones.data ?? [])].reverse().find((evaluacion) => evaluacion.estado === 'HECHA')
  // Las que nunca se evaluaron no entran al caso de prueba: marcarlas como «no se cumplió» sería inventar la respuesta.
  const veredictos = (ultima?.veredictos ?? []).filter((veredicto) => veredicto.resultado !== 'SIN_EVALUAR')
  const condiciones = (vigente.data?.tipos ?? []).flatMap((tipo) => tipo.condiciones)
  const enunciado = (codigo: string) =>
    condiciones.find((condicion) => condicion.codigo === codigo)?.enunciado ?? legible(codigo) ?? codigo
  // Arranca con lo que concluyó la evaluación: la persona corrige solo lo que no fue así.
  const verdadDe = (codigo: string, resultado: string) => verdades[codigo] ?? resultado === 'CUMPLIDA'

  function guardarCaso() {
    const todas = Object.fromEntries(veredictos.map((v) => [v.condicion, verdadDe(v.condicion, v.resultado)]))
    guardar.mutate(
      { incidenteId, verdades: todas, nota: nota.trim() || null },
      {
        onSuccess: () => toast.show('Caso de prueba guardado', { message: 'Ya entra en las próximas pruebas del agente.' }),
        onError: (error) => toast.show('No se pudo guardar el caso', { message: mensajeDeError(error) }),
      },
    )
  }

  function volverAEvaluar() {
    repetir.mutate(incidenteId, {
      onSuccess: setRepetidas,
      onError: (error) => toast.show('No se pudo volver a evaluar', { message: mensajeDeError(error) }),
    })
  }

  const cambios = [...new Set((repetidas ?? []).flatMap((repetida) => repetida.cambios))]

  return (
    <YStack gap={16} px={24} py={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      <YStack gap={2}>
        <Text fontSize={16} fontWeight="600" color="$texto">
          Usar este caso para mejorar al agente
        </Text>
        <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
          Opcional. Sirve para probar las reglas con casos reales en Ajustes › Qué tan bien decide el agente.
        </Paragraph>
      </YStack>

      <XStack gap={24} flexWrap="wrap" items="flex-start">
        <YStack flexGrow={3} flexShrink={1} flexBasis={320} minW={0} gap={10}>
          <Text fontSize={14} fontWeight="600" color="$texto">
            Guardar como caso de prueba
          </Text>
          {evaluaciones.isPending ? (
            <Spinner size="small" self="flex-start" />
          ) : veredictos.length === 0 ? (
            <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
              Este caso no tiene un tipo de suceso evaluado, así que no hay condiciones que marcar.
            </Paragraph>
          ) : (
            <>
              <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
                Marca qué era cierto. Arranca con lo que concluyó el sistema.
              </Paragraph>
              {veredictos.map((veredicto) => (
                <XStack key={veredicto.condicion} items="center" justify="space-between" gap={8} flexWrap="wrap" py={6} borderTopWidth={1} borderColor="$borde">
                  <Text flex={1} minW={180} fontSize={14} color="$texto">
                    {enunciado(veredicto.condicion)}
                  </Text>
                  <Segmentado
                    etiqueta={enunciado(veredicto.condicion)}
                    opciones={[
                      { valor: 'si', etiqueta: 'Era cierto' },
                      { valor: 'no', etiqueta: 'No' },
                    ]}
                    valor={verdadDe(veredicto.condicion, veredicto.resultado) ? 'si' : 'no'}
                    onCambiar={(valor) => setVerdades({ ...verdades, [veredicto.condicion]: valor === 'si' })}
                  />
                </XStack>
              ))}
              <YStack gap={6}>
                <Label htmlFor="nota-caso-de-prueba" fontSize={13} fontWeight="500" color="$texto">
                  Nota (opcional)
                </Label>
                <Input
                  id="nota-caso-de-prueba"
                  size="$4"
                  maxLength={1000}
                  value={nota}
                  onChange={(evento) => setNota(evento.currentTarget.value)}
                  borderColor="$bordeFuerte"
                />
              </YStack>
              <Button size="$4" self="flex-start" disabled={guardar.isPending || guardar.isSuccess} onPress={guardarCaso}>
                <Button.Text color="$texto">{guardar.isSuccess ? 'Guardado' : 'Guardar como caso de prueba'}</Button.Text>
              </Button>
            </>
          )}
        </YStack>

        <YStack flexGrow={2} flexShrink={1} flexBasis={260} minW={0} gap={10}>
          <Text fontSize={14} fontWeight="600" color="$texto">
            Volver a evaluar con las reglas de hoy
          </Text>
          <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
            Muestra qué decidiría el protocolo vigente con lo que se sabía. No cambia nada del caso.
          </Paragraph>
          <Button
            size="$4"
            self="flex-start"
            disabled={repetir.isPending}
            icon={repetir.isPending ? <Spinner size="small" /> : undefined}
            onPress={volverAEvaluar}
          >
            <Button.Text color="$texto">Volver a evaluar</Button.Text>
          </Button>
          {repetidas === null ? null : cambios.length === 0 ? (
            <Paragraph fontSize={14} lineHeight={20} color="$texto">
              Con las reglas de hoy se decidiría lo mismo.
            </Paragraph>
          ) : (
            <YStack gap={4}>
              <Text fontSize={13} fontWeight="600" color="$texto">
                Cambiaría:
              </Text>
              {cambios.map((cambio) => (
                <Paragraph key={cambio} fontSize={14} lineHeight={20} color="$texto">
                  {cambioLegible(cambio, enunciado)}
                </Paragraph>
              ))}
            </YStack>
          )}
        </YStack>
      </XStack>
    </YStack>
  )
}
