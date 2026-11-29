import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Button, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { textoDistancia } from '../../shared/formato/distancia'
import { hora } from '../../shared/formato/fechas'
import { BotonPrimario } from '../../shared/ui/botones'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { TEXTO_TIPO_UNIDAD, type UnidadCandidata } from '../flota/api'
import { UnidadesCandidatas, type TextosDeCandidatas } from '../flota/UnidadesCandidatas'
import type { TrasladoDelPanel } from './api'
import {
  asignarTrasladoMutation,
  devolverTrasladoMutation,
  marcarFamiliaAvisadaMutation,
  unidadesParaTrasladoQuery,
} from './queries'
import { ventanaDeRecogida } from './textos'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

/** Qué panel está abierto al costado de la agenda o del detalle, y sobre qué traslado. */
export type PanelDeTraslado = { tipo: 'asignar' | 'devolver' | 'familia'; fila: TrasladoDelPanel }

export function PanelDelTraslado({ panel, onCerrar }: { panel: PanelDeTraslado; onCerrar: () => void }) {
  switch (panel.tipo) {
    case 'asignar':
      return <PanelAsignar key={panel.fila.traslado.id} fila={panel.fila} onCerrar={onCerrar} />
    case 'devolver':
      return <PanelDevolver key={panel.fila.traslado.id} fila={panel.fila} onCerrar={onCerrar} />
    case 'familia':
      return <PanelFamiliaAvisada key={panel.fila.traslado.id} fila={panel.fila} onCerrar={onCerrar} />
  }
}

const TEXTOS_CANDIDATAS: TextosDeCandidatas = {
  referencia: 'del origen',
  yaLoTuvo: 'Ya lo tuvo',
  sinUnidades:
    'Ahora no hay ninguna ambulancia libre que sirva para este traslado. Cuando alguna se libere, el sistema se la da sola mientras quede tiempo.',
  elegir: 'Elegir',
  marcadas:
    'El sistema no le daría solo las marcadas: una no tiene posición reciente y la otra ya tuvo este traslado. Puedes elegirlas si sabes que sirven.',
}

/**
 * Asignar a mano. Primero se elige la ambulancia y después se confirma, con lo que va a pasar: la asignación es
 * inmediata y la tripulación recibe el aviso. El backend solo lo permite mientras el traslado busca unidad.
 */
function PanelAsignar({ fila, onCerrar }: { fila: TrasladoDelPanel; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const unidades = useQuery(unidadesParaTrasladoQuery(fila.traslado.id))
  const asignar = useMutation(asignarTrasladoMutation(queryClient))
  const [elegida, setElegida] = useState<UnidadCandidata | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { traslado } = fila

  function confirmar() {
    if (!elegida) {
      return
    }
    setError(null)
    asignar.mutate(
      { id: traslado.id, ambulanciaId: elegida.ambulanciaId },
      {
        onSuccess: () => {
          toast.show('Ambulancia asignada', {
            message: `La ${nombreDeAmbulancia(elegida.placa)} va a buscar a ${traslado.pasajero}.`,
          })
          onCerrar()
        },
        onError: (falla) => {
          const codigo = codigoDeError(falla)
          setError(
            codigo === 'AMBULANCIA_NO_DISPONIBLE'
              ? 'Esa ambulancia ya no está disponible o no tiene a nadie de turno. Elige otra.'
              : codigo === 'TRANSICION_INVALIDA'
                ? 'El traslado ya no está buscando ambulancia: puede que el sistema se la haya dado recién. Revisa el traslado.'
                : mensajeDeError(falla),
          )
          setElegida(null)
          void unidades.refetch()
        },
      },
    )
  }

  return (
    <PanelLateral
      titulo="Asignar ambulancia"
      descripcion={`Para ${traslado.pasajero}. Hace falta ${TEXTO_TIPO_UNIDAD[traslado.tipoUnidad]} o más; van de la más cercana al origen a la más lejana.`}
      onCerrar={onCerrar}
    >
      {error ? <Aviso tono="rojo">{error}</Aviso> : null}
      {elegida ? (
        <YStack gap={14}>
          <YStack gap={6} p={16} rounded={12} borderWidth={1} borderColor="$bordeFuerte">
            <Text fontSize={16} fontWeight="600" color="$texto">
              {nombreDeAmbulancia(elegida.placa)}
            </Text>
            <Text fontSize={13} color="$textoSecundario">
              {elegida.distanciaMetros === null
                ? 'Nunca reportó su posición.'
                : `A ${textoDistancia(elegida.distanciaMetros)} del origen, en línea recta.`}
            </Text>
          </YStack>
          <QuePasaDespues>
            <Linea>La ambulancia queda asignada en el momento y su tripulación recibe el aviso.</Linea>
            <Linea>{`Tiene que pasar a buscar a ${traslado.pasajero}${ventanaDeRecogida(traslado) ? ` entre las ${ventanaDeRecogida(traslado)}` : ''}.`}</Linea>
          </QuePasaDespues>
          <XStack gap={8} flexWrap="wrap">
            <BotonPrimario
              size="$4"
              disabled={asignar.isPending}
              icon={asignar.isPending ? <Spinner size="small" color="$primarioTexto" /> : undefined}
              onPress={confirmar}
            >
              <Button.Text color="$primarioTexto">Asignar esta ambulancia</Button.Text>
            </BotonPrimario>
            <Button size="$4" variant="outlined" disabled={asignar.isPending} onPress={() => setElegida(null)}>
              <Button.Text color="$texto">Elegir otra</Button.Text>
            </Button>
          </XStack>
        </YStack>
      ) : (
        <UnidadesCandidatas consulta={unidades} textos={TEXTOS_CANDIDATAS} enviando={null} onElegir={setElegida} />
      )}
    </PanelLateral>
  )
}

/**
 * Sacarle el traslado a la ambulancia que viene en camino. Solo mientras está en camino; la ambulancia queda libre y
 * el traslado vuelve a buscar, primero en la fila, con más tiempo si hacía falta.
 */
function PanelDevolver({ fila, onCerrar }: { fila: TrasladoDelPanel; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const devolver = useMutation(devolverTrasladoMutation(queryClient))
  const [error, setError] = useState<string | null>(null)
  const ambulancia = fila.placa ? nombreDeAmbulancia(fila.placa) : 'ambulancia asignada'

  function confirmar() {
    setError(null)
    devolver.mutate(fila.traslado.id, {
      onSuccess: (nueva) => {
        toast.show('Traslado devuelto a la búsqueda', {
          message: `Va primero en la fila. Última salida posible: ${hora(nueva.traslado.horaLimiteSalida)}.`,
        })
        onCerrar()
      },
      onError: (falla) =>
        setError(
          codigoDeError(falla) === 'TRANSICION_INVALIDA'
            ? 'Ya no se puede: la ambulancia llegó al origen o el traslado cambió. Revisa el traslado.'
            : mensajeDeError(falla),
        ),
    })
  }

  return (
    <VentanaEmergente titulo="Devolver a la búsqueda" descripcion={`Traslado de ${fila.traslado.pasajero}.`} onCerrar={onCerrar}>
      {error ? <Aviso tono="rojo">{error}</Aviso> : null}
      <QuePasaDespues>
        <Linea>{`La ${ambulancia} deja el traslado y queda libre. Su tripulación recibe el aviso de que ya no va.`}</Linea>
        <Linea>El traslado vuelve a buscar ambulancia y va primero en la fila.</Linea>
        <Linea>
          Si hacía falta, se le da más tiempo de búsqueda y se corre la ventana de recogida: avísale a la familia de la
          nueva hora.
        </Linea>
      </QuePasaDespues>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrimario
          size="$4"
          disabled={devolver.isPending}
          icon={devolver.isPending ? <Spinner size="small" color="$primarioTexto" /> : undefined}
          onPress={confirmar}
        >
          <Button.Text color="$primarioTexto">Devolver a la búsqueda</Button.Text>
        </BotonPrimario>
        <Button size="$4" variant="outlined" disabled={devolver.isPending} onPress={onCerrar}>
          <Button.Text color="$texto">Cancelar</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  )
}

/** Un traslado no cubierto ya no tiene arreglo: marcar el aviso lo saca de la bandeja y deja la hora registrada. */
function PanelFamiliaAvisada({ fila, onCerrar }: { fila: TrasladoDelPanel; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const marcar = useMutation(marcarFamiliaAvisadaMutation(queryClient))
  const [error, setError] = useState<string | null>(null)

  function confirmar() {
    setError(null)
    marcar.mutate(fila.traslado.id, {
      onSuccess: () => {
        toast.show('Familia avisada', { message: `El traslado de ${fila.traslado.pasajero} sale de la bandeja.` })
        onCerrar()
      },
      onError: (falla) => setError(mensajeDeError(falla)),
    })
  }

  return (
    <VentanaEmergente titulo="Avisar a la familia" descripcion={`Traslado de ${fila.traslado.pasajero}.`} onCerrar={onCerrar}>
      {error ? <Aviso tono="rojo">{error}</Aviso> : null}
      <Paragraph fontSize={14} lineHeight={21} color="$texto">
        No se consiguió ambulancia antes de la última salida posible. Llama a la familia y cuéntale.
      </Paragraph>
      {fila.telefonoSolicitante ? (
        <Text fontFamily="$mono" fontSize={15} color="$texto">
          {fila.telefonoSolicitante}
        </Text>
      ) : null}
      <QuePasaDespues>
        <Linea>El traslado sigue como no cubierto: no vuelve a buscar ambulancia.</Linea>
        <Linea>Sale de la bandeja y queda anotada la hora del aviso.</Linea>
        <Linea>Si todavía quieren el viaje, hay que cargar un traslado nuevo.</Linea>
      </QuePasaDespues>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrimario
          size="$4"
          disabled={marcar.isPending}
          icon={marcar.isPending ? <Spinner size="small" color="$primarioTexto" /> : undefined}
          onPress={confirmar}
        >
          <Button.Text color="$primarioTexto">Ya avisé a la familia</Button.Text>
        </BotonPrimario>
        <Button size="$4" variant="outlined" disabled={marcar.isPending} onPress={onCerrar}>
          <Button.Text color="$texto">Todavía no</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  )
}

function QuePasaDespues({ children }: { children: ReactNode }) {
  return (
    <YStack gap={6} p={14} rounded={10} bg="$fondo">
      <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
        Qué pasa después
      </Text>
      {children}
    </YStack>
  )
}

function Linea({ children }: { children: ReactNode }) {
  return (
    <Paragraph fontSize={14} lineHeight={21} color="$texto">
      {children}
    </Paragraph>
  )
}

export function Aviso({ tono, children }: { tono: 'rojo' | 'neutro'; children: ReactNode }) {
  return (
    <YStack
      role={tono === 'rojo' ? 'alert' : undefined}
      p={12}
      rounded={10}
      borderWidth={1}
      borderColor={tono === 'rojo' ? '$primario' : '$borde'}
      bg={tono === 'rojo' ? '$primarioTinte' : '$superficie'}
    >
      <Paragraph fontSize={13} lineHeight={19} color={tono === 'rojo' ? '$primarioTinteTexto' : '$texto'}>
        {children}
      </Paragraph>
    </YStack>
  )
}
