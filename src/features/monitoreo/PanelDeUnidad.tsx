import { Link } from '@tanstack/react-router'
import { Fragment, useState } from 'react'
import { Button, Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { hora, tiempoTranscurrido } from '../../shared/formato/fechas'
import { TIPO_UNIDAD_CORTO } from '../flota/api'
import { PanelLateral } from '../../shared/ui/PanelLateral'
import { cierreSegunEstado, type AtencionEnCurso, type CierreDesdeLaCentral } from './api'
import { PanelCerrarAtencion } from './PanelCerrarAtencion'
import type { UnidadMonitoreada } from './posiciones'
import { TEXTO_HITO } from './textos'

type Props = {
  unidad: UnidadMonitoreada
  ahora: number
  onCerrar: () => void
}

/**
 * La atención que se va a cerrar y el cierre que le corresponde, tomados al abrir el diálogo: si la unidad avanza
 * mientras está abierto, el diálogo no cambia de acción bajo el cursor, y el servidor rechaza lo que quedó viejo.
 */
type AtencionPorCerrar = { atencion: AtencionEnCurso; cierre: CierreDesdeLaCentral }

/**
 * Una ambulancia en el panel del costado: a quién llamar, cuánto tardó en cada paso y por dónde seguir. Si la
 * tripulación no puede cerrar su salida, se resuelve desde acá, en el mismo panel. Cerrar un turno olvidado está en
 * Personal: no es algo del día a día de En vivo.
 */
export function PanelDeUnidad({ unidad, ahora, onCerrar }: Props) {
  const { placa, tipoUnidad, tripulacion, turnoDesde, atencion } = unidad.unidad
  const [porCerrar, setPorCerrar] = useState<AtencionPorCerrar | null>(null)
  const cierre = atencion ? cierreSegunEstado(atencion.estado) : null

  if (porCerrar) {
    return (
      <PanelCerrarAtencion
        atencion={porCerrar.atencion}
        cierre={porCerrar.cierre}
        placa={placa}
        onCerrar={() => setPorCerrar(null)}
      />
    )
  }

  return (
    <PanelLateral titulo={nombreDeAmbulancia(placa)} descripcion={TIPO_UNIDAD_CORTO[tipoUnidad]} onCerrar={onCerrar}>
      <YStack gap={20}>
        <YStack gap={8}>
          <Text fontSize={12} fontWeight="500" color="$textoSecundario">
            {tripulacion.length === 1 ? 'A bordo' : `A bordo (${tripulacion.length})`}
          </Text>
          {tripulacion.length === 0 ? (
            <Text fontSize={13} color="$textoSecundario">
              Nadie abrió turno en esta unidad.
            </Text>
          ) : (
            tripulacion.map((tripulante) => (
              <XStack key={tripulante.id} items="center" gap={10} flexWrap="wrap">
                <Text fontSize={13} color="$texto">
                  {tripulante.nombreCompleto}
                </Text>
                <a href={`tel:${tripulante.telefono}`} style={{ textDecoration: 'none' }}>
                  <Text fontSize={13} fontFamily="$mono" color="$texto" textDecorationLine="underline">
                    {tripulante.telefono}
                  </Text>
                </a>
              </XStack>
            ))
          )}
          {turnoDesde ? (
            <Text fontSize={12} color="$textoSecundario">
              En turno desde las {hora(turnoDesde)}
            </Text>
          ) : null}
        </YStack>

        <YStack gap={8}>
          <Text fontSize={12} fontWeight="500" color="$textoSecundario">
            Lo que va del trabajo
          </Text>
          {atencion ? (
            <LineaDeTiempo atencion={atencion} ahora={ahora} />
          ) : (
            <Text fontSize={13} color="$textoSecundario">
              Esta unidad no está atendiendo nada ahora.
            </Text>
          )}
          {atencion ? (
            <XStack items="center" gap={16} flexWrap="wrap">
              <EnlaceAlTrabajo atencion={atencion} />
              {/* Para cuando la tripulación no puede cerrarla desde su app: la central la destraba. */}
              {cierre ? (
                <Button size="$3" variant="outlined" onPress={() => setPorCerrar({ atencion, cierre })}>
                  <Button.Text fontSize={12} fontWeight="600" color="$texto">
                    Resolver salida trabada
                  </Button.Text>
                </Button>
              ) : null}
            </XStack>
          ) : null}
        </YStack>
      </YStack>

      {unidad.posicion === null ? (
        <Text fontSize={12} color="$textoSecundario">
          Esta unidad nunca reportó su posición, así que no está en el mapa.
        </Text>
      ) : null}

    </PanelLateral>
  )
}

/**
 * Los hitos ocurridos con el tiempo que pasó entre uno y el siguiente, que es lo que se mira para saber dónde se
 * está demorando. El último tramo llega hasta ahora, porque ese paso todavía no terminó.
 */
function LineaDeTiempo({ atencion, ahora }: { atencion: AtencionEnCurso; ahora: number }) {
  if (atencion.hitos.length === 0) {
    return (
      <Text fontSize={13} color="$textoSecundario">
        Todavía no hay hitos registrados.
      </Text>
    )
  }

  return (
    <XStack items="center" gap={8} flexWrap="wrap">
      {atencion.hitos.map((hito, indice) => {
        const anterior = indice === 0 ? null : atencion.hitos[indice - 1]
        return (
          <Fragment key={hito.clave}>
            {anterior ? <Separador texto={tiempoEntre(anterior.hora, hito.hora)} /> : null}
            <YStack gap={2}>
              <Text fontSize={12} color="$textoSecundario">
                {TEXTO_HITO[hito.clave]}
              </Text>
              <Text fontSize={13} fontFamily="$mono" color="$texto">
                {hora(hito.hora)}
              </Text>
            </YStack>
          </Fragment>
        )
      })}
      <Separador texto={tiempoTranscurrido(atencion.hitos[atencion.hitos.length - 1].hora, ahora)} />
      <Text fontSize={13} color="$textoSecundario">
        ahora
      </Text>
    </XStack>
  )
}

function Separador({ texto }: { texto: string }) {
  return (
    <XStack items="center" gap={6}>
      <YStack width={16} height={1} bg="$bordeFuerte" />
      <Text fontSize={12} color="$textoSecundario">
        {texto}
      </Text>
      <YStack width={16} height={1} bg="$bordeFuerte" />
    </XStack>
  )
}

/** El origen completo, que es donde están el paciente, la dirección y el resto de la historia. */
function EnlaceAlTrabajo({ atencion }: { atencion: AtencionEnCurso }) {
  const etiqueta = atencion.origen === 'TRASLADO' ? 'Ver el traslado' : 'Ver el caso'

  if (atencion.origen === 'TRASLADO' && atencion.trasladoId !== null) {
    return (
      <Link
        to="/traslados/$trasladoId"
        params={{ trasladoId: atencion.trasladoId }}
        style={{ textDecoration: 'none' }}
      >
        <Text fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
          {etiqueta}
        </Text>
      </Link>
    )
  }

  if (atencion.incidenteId !== null) {
    return (
      <Link
        to="/incidentes/$incidenteId"
        params={{ incidenteId: atencion.incidenteId }}
        style={{ textDecoration: 'none' }}
      >
        <Text fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
          {etiqueta}
        </Text>
      </Link>
    )
  }

  return null
}

/** Cuánto pasó entre dos hitos. Se escribe sin "hace", que acá no aplica: es un tramo, no una antigüedad. */
function tiempoEntre(desde: string, hasta: string): string {
  return tiempoTranscurrido(desde, new Date(hasta).getTime())
}
