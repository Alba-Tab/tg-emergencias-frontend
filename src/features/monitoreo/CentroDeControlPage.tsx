import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { Button, H1, H2, Paragraph, Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { tiempoDeSegundos, tiempoTranscurrido } from '../../shared/formato/fechas'
import { InsigniaPrioridad } from '../../shared/prioridad/InsigniaPrioridad'
import { PRIORIDADES, type Prioridad } from '../../shared/prioridad/prioridad'
import { useAhora } from '../../shared/reloj/useAhora'
import { BotonPrimario } from '../../shared/ui/botones'
import { Cifra } from '../../shared/ui/Cifra'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { IconoAviso } from '../../shared/ui/iconos'
import { Insignia, type TonoInsignia } from '../../shared/ui/Insignia'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Pasos } from '../../shared/ui/Pasos'
import { Rejilla } from '../../shared/ui/Rejilla'
import { TEXTO_ESTADO_ATENCION } from '../../shared/atencion/textos'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { usePanelDeDecisiones } from '../decisiones/contexto'
import type { EstadoAmbulancia } from '../flota/api'
import type { IncidenteResumen } from '../incidentes/api'
import { pasosDelCaso } from '../incidentes/avance'
import { incidentesKeys, incidentesQuery } from '../incidentes/queries'
import { MapaDeFlota } from './MapaDeFlota'
import { PanelDeUnidad } from './PanelDeUnidad'
import { cruzarConLaOperacion, useIncidentesAbiertos, usePosiciones, type UnidadMonitoreada } from './posiciones'
import { operacionKeys, operacionQuery } from './queries'

/** Cada cuánto se recalcula el "hace tanto". Un segundo, que es la unidad más chica que se muestra. */
const TIC_RELOJ_MS = 1000

/** Alto del mapa: Google Maps no dibuja nada si su contenedor mide cero. */
const ALTO_MAPA = 360

const ESTADO_DE_UNIDAD: Record<EstadoAmbulancia, { texto: string; tono: TonoInsignia }> = {
  DISPONIBLE: { texto: 'Disponible', tono: 'verde' },
  EN_ATENCION: { texto: 'En atención', tono: 'ambar' },
  FUERA_DE_SERVICIO: { texto: 'Fuera de servicio', tono: 'gris' },
  SIN_TURNO: { texto: 'Sin turno', tono: 'gris' },
}

/** Orden de las unidades en la lista: primero las que trabajan, después las libres y al final las paradas. */
const ORDEN_DE_UNIDAD: Record<EstadoAmbulancia, number> = { EN_ATENCION: 0, DISPONIBLE: 1, FUERA_DE_SERVICIO: 2, SIN_TURNO: 3 }

/**
 * Lo que pasa ahora. Arriba los números que se miran de reojo; a la izquierda las emergencias en curso, primero las
 * que necesitan a la central; a la derecha el mapa y las ambulancias. Lo que sigue funcionando solo no levanta la voz.
 */
export function CentroDeControlPage() {
  const queryClient = useQueryClient()
  const operacion = useQuery(operacionQuery())
  // Las abiertas entran en una página: casi nunca hay más de veinte a la vez. La lista trae la prioridad.
  const abiertos = useQuery(incidentesQuery('ABIERTOS', 0))
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const posiciones = usePosiciones()
  const incidentes = useIncidentesAbiertos()
  const ahora = useAhora(TIC_RELOJ_MS)
  const [elegida, setElegida] = useState<number | null>(null)

  // El estado de las unidades no viaja por Firebase, pero el nodo de incidentes abiertos sí, y que se mueva es
  // señal casi segura de que algo acaba de cambiar. Se adelanta al refresco periódico en vez de esperarlo.
  useEffect(() => {
    if (incidentes.revision > 0) {
      void queryClient.invalidateQueries({ queryKey: operacionKeys.todo })
      void queryClient.invalidateQueries({ queryKey: incidentesKeys.todos })
    }
  }, [incidentes.revision, queryClient])

  if (operacion.isPending) {
    return (
      <>
        <Encabezado />
        <Cargando texto="Cargando la operación…" />
      </>
    )
  }

  // Solo si nunca llegó nada. Si falla un refresco, se sigue mostrando lo último y el encabezado lo avisa: borrar
  // la pantalla entera por un corte de red dejaría al operador a ciegas justo cuando más necesita ver.
  if (operacion.isLoadingError) {
    return (
      <>
        <Encabezado />
        <ErrorAlCargar error={operacion.error} onReintentar={() => operacion.refetch()} />
      </>
    )
  }

  const unidades = cruzarConLaOperacion(
    operacion.data.unidades,
    posiciones.porAmbulancia,
    operacion.data.umbralSinSenalSeg,
    ahora,
  )
  const pendientesPorCaso = new Map<number, number>()
  for (const derivacion of derivaciones.data ?? []) {
    // El backend las manda de la más urgente a la menos: de cada caso queda la primera.
    if (derivacion.estado === 'ABIERTA' && !pendientesPorCaso.has(derivacion.incidenteId)) {
      pendientesPorCaso.set(derivacion.incidenteId, derivacion.id)
    }
  }
  const casos = ordenarCasos(abiertos.data?.contenido ?? [], pendientesPorCaso)
  const necesitan = casos.filter((caso) => pendientesPorCaso.has(caso.id)).length
  const sinCubrir = operacion.data.incidentesSinCubrir
  const masViejoSinCubrir = sinCubrir.length > 0 ? sinCubrir.reduce((a, b) => (a.desde < b.desde ? a : b)) : null
  const enTurno = unidades.filter((unidad) => unidad.unidad.estado === 'DISPONIBLE' || unidad.unidad.estado === 'EN_ATENCION')
  const libres = enTurno.filter((unidad) => unidad.unidad.estado === 'DISPONIBLE').length
  const sinSenal = unidades.filter((unidad) => unidad.sinSenal).length
  const traslados = operacion.data.trasladosSinCubrir
  const unidadElegida = unidades.find((unidad) => unidad.unidad.ambulanciaId === elegida) ?? null

  return (
    <ConPanelLateral
      panel={
        unidadElegida ? <PanelDeUnidad unidad={unidadElegida} ahora={ahora} onCerrar={() => setElegida(null)} /> : null
      }
    >
      <Encabezado>
        <EstadoDeActualizacion actualizadoEn={operacion.dataUpdatedAt} fallo={operacion.isRefetchError} ahora={ahora} />
      </Encabezado>

      <Rejilla anchoMinimo={180}>
        <Cifra
          etiqueta="Emergencias abiertas"
          valor={String(casos.length)}
          detalle={necesitan > 0 ? (necesitan === 1 ? '1 necesita tu decisión' : `${necesitan} necesitan tu decisión`) : 'Avanzan solas'}
          pideDecision={necesitan > 0}
        />
        <Cifra
          etiqueta="Sin ambulancia"
          valor={String(sinCubrir.length)}
          detalle={masViejoSinCubrir ? `La más vieja, hace ${tiempoTranscurrido(masViejoSinCubrir.desde, ahora)}` : 'Todas tienen una'}
        />
        <Cifra
          etiqueta="Ambulancias libres"
          valor={`${libres} de ${enTurno.length}`}
          detalle={enTurno.length === 0 ? 'Nadie está de turno' : libres === 0 ? 'Todas las de turno están ocupadas' : 'De turno y sin caso'}
        />
        <Cifra
          etiqueta="Traslados con problemas"
          valor={String(traslados.length)}
          detalle={traslados.length > 0 ? 'Revísalos en Traslados' : 'Ninguno'}
        />
      </Rejilla>

      {traslados.length > 0 ? (
        <Link to="/traslados" style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            {traslados.length === 1 ? 'Ver el traslado que necesita algo' : `Ver los ${traslados.length} traslados que necesitan algo`}
          </Text>
        </Link>
      ) : null}

      {posiciones.error || incidentes.error ? (
        <Aviso>
          No está llegando lo que viaja en vivo: las posiciones y los incidentes abiertos. La lista sigue mostrando el
          estado de cada ambulancia, que llega por el servidor.
        </Aviso>
      ) : null}

      <XStack gap={24} flexWrap="wrap" items="flex-start">
        <YStack render="section" aria-label="Emergencias en curso" flexGrow={3} flexShrink={1} flexBasis={440} minW={0} gap={12}>
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            Emergencias en curso
          </H2>
          {abiertos.isPending ? (
            <Cargando texto="Cargando las emergencias…" />
          ) : abiertos.isError ? (
            <ErrorAlCargar error={abiertos.error} onReintentar={() => abiertos.refetch()} />
          ) : casos.length === 0 ? (
            <YStack p={24} rounded={12} borderWidth={1} borderStyle="dashed" borderColor="$bordeFuerte" items="center">
              <Text fontSize={14} color="$textoSecundario">
                No hay emergencias abiertas.
              </Text>
            </YStack>
          ) : (
            casos.map((caso) => (
              <TarjetaDeCaso
                key={caso.id}
                caso={caso}
                derivacionPendiente={pendientesPorCaso.get(caso.id) ?? null}
                queContaron={incidentes.lista.find((abierto) => abierto.id === caso.id)?.descripciones[0] ?? null}
                unidades={unidades.filter((unidad) => unidad.unidad.atencion?.incidenteId === caso.id)}
                ahora={ahora}
              />
            ))
          )}
        </YStack>

        <YStack render="section" aria-label="Mapa y ambulancias" flexGrow={2} flexShrink={1} flexBasis={340} minW={0} gap={12}>
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            Mapa
          </H2>
          <YStack height={ALTO_MAPA}>
            <MapaDeFlota
              unidades={unidades}
              incidentes={incidentes.lista}
              enfocada={elegida}
              onElegirUnidad={setElegida}
              avisoEnPantallaCompleta={
                necesitan > 0 ? (
                  <AvisoFlotante>{necesitan === 1 ? '1 caso necesita tu decisión' : `${necesitan} casos necesitan tu decisión`}</AvisoFlotante>
                ) : sinSenal > 0 ? (
                  <AvisoFlotante>{sinSenal === 1 ? '1 ambulancia sin señal' : `${sinSenal} ambulancias sin señal`}</AvisoFlotante>
                ) : null
              }
            />
          </YStack>

          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600" mt={8}>
            Ambulancias
          </H2>
          <YStack rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" py={4}>
            {unidades.length === 0 ? (
              <Text px={16} py={12} fontSize={14} color="$textoSecundario">
                No hay ambulancias activas.
              </Text>
            ) : (
              [...unidades]
                .sort((a, b) => ORDEN_DE_UNIDAD[a.unidad.estado] - ORDEN_DE_UNIDAD[b.unidad.estado])
                .map((unidad) => (
                  <FilaDeUnidad
                    key={unidad.unidad.ambulanciaId}
                    unidad={unidad}
                    elegida={unidad.unidad.ambulanciaId === elegida}
                    onElegir={() => setElegida(unidad.unidad.ambulanciaId === elegida ? null : unidad.unidad.ambulanciaId)}
                  />
                ))
            )}
          </YStack>
        </YStack>
      </XStack>
    </ConPanelLateral>
  )
}

/** Primero las que esperan una decisión, después las más urgentes y, entre iguales, las más viejas. */
function ordenarCasos(casos: IncidenteResumen[], pendientes: Map<number, number>) {
  const urgencia = (prioridad: Prioridad | null) => (prioridad ? PRIORIDADES.indexOf(prioridad) : PRIORIDADES.length)
  return [...casos].sort(
    (a, b) =>
      Number(pendientes.has(b.id)) - Number(pendientes.has(a.id)) ||
      urgencia(a.prioridad) - urgencia(b.prioridad) ||
      a.fechaHoraCreacion.localeCompare(b.fechaHoraCreacion),
  )
}

type PropsCaso = {
  caso: IncidenteResumen
  /** La derivación que espera respuesta sobre este caso, o null. */
  derivacionPendiente: number | null
  /** Lo que escribió la primera persona que avisó, si escribió algo. */
  queContaron: string | null
  /** Las ambulancias que están trabajando en el caso. */
  unidades: UnidadMonitoreada[]
  ahora: number
}

/** Una emergencia en curso: qué pasó, qué tan urgente es, cómo avanza y, si hace falta, la decisión pendiente. */
function TarjetaDeCaso({ caso, derivacionPendiente, queContaron, unidades, ahora }: PropsCaso) {
  const { abrir } = usePanelDeDecisiones()
  const necesita = derivacionPendiente !== null
  const estados = unidades.flatMap((unidad) => (unidad.unidad.atencion ? [unidad.unidad.atencion.estado] : []))
  const personas =
    caso.cantidadAfectados === null ? 'Personas sin reportar' : caso.cantidadAfectados === 1 ? '1 persona' : `${caso.cantidadAfectados} personas`

  return (
    <YStack
      render="article"
      gap={14}
      px={20}
      py={16}
      rounded={12}
      borderWidth={1}
      borderColor={necesita ? '$primario' : '$borde'}
      bg="$superficie"
    >
      <XStack items="flex-start" justify="space-between" gap={12} flexWrap="wrap">
        <YStack flex={1} minW={220} gap={6}>
          <XStack gap={8} flexWrap="wrap" items="center">
            {caso.prioridad ? <InsigniaPrioridad prioridad={caso.prioridad} /> : null}
            {necesita ? <Insignia tono="rojo">Necesita tu decisión</Insignia> : null}
          </XStack>
          <Text fontSize={17} lineHeight={24} fontWeight="600" color="$texto" numberOfLines={2}>
            {queContaron ?? 'Emergencia sin describir'}
          </Text>
          <Text fontSize={13} lineHeight={18} color="$textoSecundario">
            {`${personas} · ${caso.cantidadAlertas === 1 ? '1 aviso' : `${caso.cantidadAlertas} avisos`}`}
          </Text>
        </YStack>
        <Text fontSize={13} color="$textoSecundario">
          Abierta hace{' '}
          <Text fontFamily="$mono" color="$texto">
            {tiempoTranscurrido(caso.fechaHoraCreacion, ahora)}
          </Text>
        </Text>
      </XStack>

      <Pasos pasos={pasosDelCaso(estados, false)} />

      <XStack items="center" justify="space-between" gap={12} flexWrap="wrap">
        <Paragraph flex={1} minW={200} fontSize={13} lineHeight={18} color="$fueraServicioTexto">
          {unidades.length === 0
            ? 'Sin ambulancia todavía: el sistema sigue buscando una libre.'
            : unidades
                .map((unidad) =>
                  unidad.unidad.atencion
                    ? `${nombreDeAmbulancia(unidad.unidad.placa)}: ${TEXTO_ESTADO_ATENCION[unidad.unidad.atencion.estado].toLowerCase()}`
                    : nombreDeAmbulancia(unidad.unidad.placa),
                )
                .join(' · ')}
        </Paragraph>
        <XStack gap={8} flexWrap="wrap">
          {necesita ? (
            <BotonPrimario size="$3" onPress={() => abrir(derivacionPendiente)}>
              <Button.Text color="$primarioTexto">Responder</Button.Text>
            </BotonPrimario>
          ) : null}
          <Link to="/incidentes/$incidenteId" params={{ incidenteId: caso.id }} style={{ textDecoration: 'none' }}>
            <XStack height={36} px={14} items="center" rounded={8} borderWidth={1} borderColor="$bordeFuerte" bg="$superficie" hoverStyle={{ bg: '$fondo' }}>
              <Text fontSize={14} fontWeight="500" color="$texto">
                Ver caso
              </Text>
            </XStack>
          </Link>
        </XStack>
      </XStack>
    </YStack>
  )
}

type PropsFila = {
  unidad: UnidadMonitoreada
  elegida: boolean
  onElegir: () => void
}

/** Una ambulancia: cuál es, en qué está y si se perdió su señal. Tocarla la centra en el mapa y abre su detalle. */
function FilaDeUnidad({ unidad, elegida, onElegir }: PropsFila) {
  const { placa, estado, atencion } = unidad.unidad
  const trabajo = atencion
    ? `${atencion.origen === 'TRASLADO' ? 'Traslado' : 'Emergencia'}${atencion.etiqueta ? ` · ${atencion.etiqueta}` : ''} · ${TEXTO_ESTADO_ATENCION[atencion.estado].toLowerCase()}`
    : estado === 'DISPONIBLE'
      ? 'Libre'
      : estado === 'SIN_TURNO'
        ? 'Sin tripulación'
        : 'Parada'

  return (
    <XStack
      render="button"
      aria-pressed={elegida}
      aria-label={`${nombreDeAmbulancia(placa)}: ver el detalle`}
      onPress={onElegir}
      cursor="pointer"
      items="center"
      gap={12}
      px={16}
      py={10}
      bg={elegida ? '$fondo' : 'transparent'}
      borderWidth={0}
      borderBottomWidth={1}
      borderColor="$borde"
      hoverStyle={{ bg: '$fondo' }}
      focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
    >
      <YStack flex={1} minW={0} items="flex-start">
        <Text fontSize={14} fontWeight="500" color="$texto">
          {nombreDeAmbulancia(placa)}
        </Text>
        <Text fontSize={13} lineHeight={18} color="$textoSecundario" numberOfLines={1}>
          {trabajo}
        </Text>
        {unidad.sinSenal ? (
          <XStack items="center" gap={4}>
            <IconoAviso size={13} color="var(--primarioTinteTexto)" />
            <Text fontSize={12} lineHeight={16} color="$primarioTinteTexto">
              Sin señal{unidad.segundosDesdeReporte === null ? '' : ` · hace ${tiempoDeSegundos(unidad.segundosDesdeReporte)}`}
            </Text>
          </XStack>
        ) : null}
      </YStack>
      <Insignia tono={ESTADO_DE_UNIDAD[estado].tono} conPunto>
        {ESTADO_DE_UNIDAD[estado].texto}
      </Insignia>
    </XStack>
  )
}

/** Corto: es la pantalla que se tiene abierta todo el turno, y lo que más pesa es lo de abajo, no el título. */
function Encabezado({ children }: { children?: ReactNode }) {
  return (
    <XStack render="header" items="flex-end" justify="space-between" gap={16} flexWrap="wrap">
      <YStack gap={2} flexShrink={1} minW={0}>
        <H1 color="$texto" fontSize={24} lineHeight={32} fontWeight="600">
          En vivo
        </H1>
        <Text fontSize={14} color="$textoSecundario">
          Primero lo que necesita a la central. Lo demás avanza solo.
        </Text>
      </YStack>
      {children}
    </XStack>
  )
}

type PropsActualizacion = {
  /** `dataUpdatedAt` de la consulta: cuándo llegó lo que se está mostrando. */
  actualizadoEn: number
  /** Falló el último refresco y lo que se ve es lo anterior. */
  fallo: boolean
  ahora: number
}

/** "Se actualiza sola" no alcanza: un visto bueno con datos viejos es peor que nada. Se dice cuándo y si falló. */
function EstadoDeActualizacion({ actualizadoEn, fallo, ahora }: PropsActualizacion) {
  const segundos = Math.max(0, Math.floor((ahora - actualizadoEn) / 1000))
  const hace = segundos < 2 ? 'recién' : `hace ${tiempoDeSegundos(segundos)}`

  if (fallo) {
    return <Aviso>No se pudo actualizar. Lo que ves es de {hace}.</Aviso>
  }
  return (
    <Text fontSize={13} lineHeight={18} color="$textoSecundario">
      Se actualiza solo · {hace}
    </Text>
  )
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <XStack items="center" gap={6}>
      <IconoAviso size={14} color="var(--primarioTinteTexto)" />
      <Text fontSize={13} lineHeight={18} color="$primarioTinteTexto">
        {children}
      </Text>
    </XStack>
  )
}

/** Lo que se ve sobre el mapa en pantalla completa, donde la lista queda tapada. */
function AvisoFlotante({ children }: { children: ReactNode }) {
  return (
    <XStack items="center" gap={8} height={36} px={12} rounded={8} bg="$primarioTinte" borderWidth={1} borderColor="$primario">
      <IconoAviso size={16} color="var(--primarioTinteTexto)" />
      <Text fontSize={14} lineHeight={20} fontWeight="600" color="$primarioTinteTexto">
        {children}
      </Text>
    </XStack>
  )
}
