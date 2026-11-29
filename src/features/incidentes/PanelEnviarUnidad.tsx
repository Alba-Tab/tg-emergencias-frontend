import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { textoDistancia } from '../../shared/formato/distancia'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { BotonPrimario } from '../../shared/ui/botones'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import type { UnidadCandidata } from '../flota/api'
import { UnidadesCandidatas, type TextosDeCandidatas } from '../flota/UnidadesCandidatas'
import { despacharUnidadMutation, unidadesParaIncidenteQuery } from './queries'

const TEXTOS: TextosDeCandidatas = {
  referencia: 'del lugar',
  yaLoTuvo: 'Ya estuvo en este caso',
  sinUnidades:
    'Ninguna ambulancia está libre ahora: las que atienden otro caso, sin turno o fuera de servicio no se ofrecen. Para liberar una, resuelve su salida o responde la decisión de este caso.',
  elegir: 'Elegir',
  marcadas: 'Las marcadas se pueden enviar igual si sabes que sirven.',
}

type Props = {
  incidenteId: number
  /** Cuántas lo están atendiendo ahora: la que se envía se suma, no las reemplaza. */
  trabajando: number
  onCerrar: () => void
}

/**
 * Mandar una ambulancia a un caso, como hace el despachador: en el día a día el sistema la ofrece solo, y esto es para
 * cuando hace falta una más. Primero se elige y después se confirma, diciendo qué pasa: sale en el momento, sin que
 * la tripulación tenga que aceptar (el despacho a mano crea la salida directo).
 */
export function PanelEnviarUnidad({ incidenteId, trabajando, onCerrar }: Props) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const unidades = useQuery(unidadesParaIncidenteQuery(incidenteId))
  const despachar = useMutation(despacharUnidadMutation(queryClient))
  const [elegida, setElegida] = useState<UnidadCandidata | null>(null)

  function enviar(unidad: UnidadCandidata) {
    despachar.mutate(
      { id: incidenteId, ambulanciaId: unidad.ambulanciaId },
      {
        onSuccess: () => {
          toast.show('Ambulancia enviada', {
            message: `La ${nombreDeAmbulancia(unidad.placa)} va al caso. Su tripulación recibe el aviso en su app.`,
          })
          onCerrar()
        },
        onError: (error) => {
          toast.show('No se pudo enviar la ambulancia', { message: mensajeDeError(error) })
          setElegida(null)
          if (codigoDeError(error) === 'INCIDENTE_CERRADO') {
            // Se cerró mientras se elegía: ya no hay adónde mandarla.
            onCerrar()
          } else {
            // Lo más probable es que se haya ocupado, o que su tripulación haya cerrado el turno.
            void unidades.refetch()
          }
        },
      },
    )
  }

  return (
    <PanelLateral
      titulo="Enviar otra ambulancia"
      descripcion="Las libres, de la más cercana al lugar a la más lejana, en línea recta."
      onCerrar={onCerrar}
    >
      {trabajando > 0 ? (
        <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
          {trabajando === 1
            ? 'Ya hay una ambulancia en este caso: la que envíes se suma, no la reemplaza.'
            : `Ya hay ${trabajando} ambulancias en este caso: la que envíes se suma, no las reemplaza.`}
        </Paragraph>
      ) : null}

      {elegida ? (
        <YStack gap={14} p={16} rounded={12} borderWidth={1} borderColor="$bordeFuerte">
          <YStack gap={2}>
            <Text fontSize={16} fontWeight="600" color="$texto">
              {nombreDeAmbulancia(elegida.placa)}
            </Text>
            <Text fontSize={13} color="$textoSecundario">
              {`Tipo ${elegida.tipoUnidad}${elegida.distanciaMetros === null ? '' : ` · a ${textoDistancia(elegida.distanciaMetros)} del lugar`}`}
            </Text>
          </YStack>
          <YStack gap={2} p={12} rounded={10} bg="$fondo">
            <Text fontSize={12} fontWeight="600" color="$textoSecundario">
              Qué pasa después
            </Text>
            <Paragraph fontSize={13} lineHeight={19} color="$texto">
              Sale en el momento: no hace falta que la tripulación acepte. Le llega el aviso en su app y el caso la
              muestra en camino.
            </Paragraph>
          </YStack>
          <XStack gap={8} flexWrap="wrap">
            <BotonPrimario
              size="$4"
              disabled={despachar.isPending}
              icon={despachar.isPending ? <Spinner size="small" color="$primarioTexto" /> : undefined}
              onPress={() => enviar(elegida)}
            >
              <Button.Text color="$primarioTexto">Enviarla ahora</Button.Text>
            </BotonPrimario>
            <Button size="$4" variant="outlined" disabled={despachar.isPending} onPress={() => setElegida(null)}>
              Elegir otra
            </Button>
          </XStack>
        </YStack>
      ) : (
        <UnidadesCandidatas consulta={unidades} textos={TEXTOS} enviando={null} onElegir={setElegida} />
      )}
    </PanelLateral>
  )
}
