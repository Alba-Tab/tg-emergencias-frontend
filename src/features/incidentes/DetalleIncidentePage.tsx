import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { Anchor, Button, H1, Paragraph, Spinner, Text, XStack, YStack } from 'tamagui'
import { ErrorApi } from '../../shared/api/cliente'
import { InsigniaEstadoAtencion } from '../../shared/atencion/InsigniaEstadoAtencion'
import { TEXTO_MOTIVO_CANCELACION_ATENCION, TEXTO_MOTIVO_SIN_TRASLADO } from '../../shared/atencion/textos'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { fechaHoraCorta, hora, tiempoTranscurrido } from '../../shared/formato/fechas'
import { InsigniaPrioridad } from '../../shared/prioridad/InsigniaPrioridad'
import { useAhora } from '../../shared/reloj/useAhora'
import { BotonPrimario } from '../../shared/ui/botones'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { IconoActualizar, IconoAnterior } from '../../shared/ui/iconos'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Pasos } from '../../shared/ui/Pasos'
import { Pestanas } from '../../shared/ui/Segmentado'
import { BitacoraDelIncidente } from '../bitacora/BitacoraDelIncidente'
import { CobroDelServicio } from '../cobros/CobroDelServicio'
import { derivacionesPorAtenderQuery } from '../coordinacion/queries'
import { usePanelDeDecisiones } from '../decisiones/contexto'
import { cierreSegunEstado, type CierreDesdeLaCentral } from '../monitoreo/api'
import { PanelCerrarAtencion } from '../monitoreo/PanelCerrarAtencion'
import { resumenIaKeys } from '../resumen-ia/queries'
import { FotosYAudiosDelIncidente, LoQueSeSabeDelIncidente } from '../resumen-ia/ResumenIaDelIncidente'
import {
  atencionResuelta,
  estaAbierto,
  ocupaLaUnidad,
  type AlertaDeIncidente,
  type AtencionDeIncidente,
  type IncidenteDetalle,
} from './api'
import { pasosDelCaso } from './avance'
import { InsigniaEstadoIncidente } from './InsigniasDeEstado'
import { EnlaceMapa, MapaDelLugar } from './MapaDelLugar'
import { PanelCerrarIncidente } from './PanelCerrarIncidente'
import { PanelEnviarUnidad } from './PanelEnviarUnidad'
import { Dato, Nota, Valor } from './PiezasDelDetalle'
import { incidenteQuery, incidentesKeys } from './queries'
import {
  TEXTO_ESTADO_ALERTA,
  TEXTO_MOTIVO_CANCELACION_ALERTA,
  TEXTO_MOTIVO_CIERRE,
  TEXTO_ORIGEN_UBICACION,
  textoEmisorEsPaciente,
} from './textos'
import { UsarParaMejorar } from './UsarParaMejorar'

// El id lleva el prefijo de la ruta protegida, que es de la que cuelgan todas las pantallas del panel.
const rutaApi = getRouteApi('/protegida/incidentes/$incidenteId')

/** Cada cuánto se recalcula el tiempo que lleva abierto el caso, sin volver a consultar. */
const INTERVALO_RELOJ_MS = 30_000

type Pestana = 'sabe' | 'avisos' | 'fotos' | 'historia'

/** Lo que se abre al costado. La salida se toma al abrir el panel: si avanza mientras tanto, el servidor rechaza lo viejo. */
type Panel =
  | { tipo: 'enviar' }
  | { tipo: 'cerrar' }
  | { tipo: 'salida'; atencion: AtencionDeIncidente; cierre: CierreDesdeLaCentral }
  | null

/**
 * El caso: cómo va, qué se sabe, quiénes avisaron y qué hace cada ambulancia. Arriba el avance y la única acción que
 * importa ahora; lo demás en pestañas. Lo que cambia la operación (enviar, resolver una salida, cerrar) se abre en un
 * panel al costado que dice qué pasa después.
 */
export function DetalleIncidentePage() {
  const { incidenteId } = rutaApi.useParams()
  const queryClient = useQueryClient()
  // El filtro y la página de la lista desde la que se abrió. Vacía si se entró directo: se vuelve a la de siempre.
  const busquedaDeLaLista = rutaApi.useSearch()
  const idValido = Number.isInteger(incidenteId) && incidenteId > 0
  const incidente = useQuery({ ...incidenteQuery(incidenteId), enabled: idValido })
  const noExiste = !idValido || (incidente.error instanceof ErrorApi && incidente.error.status === 404)
  const [panel, setPanel] = useState<Panel>(null)
  const [pestana, setPestana] = useState<Pestana>('sabe')
  const cerrarPanel = () => setPanel(null)

  const volver = (
    <Link to="/incidentes" search={busquedaDeLaLista} style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
      <XStack items="center" gap={4} height={28} hoverStyle={{ opacity: 0.75 }}>
        <IconoAnterior size={16} color="var(--textoSecundario)" />
        <Text fontSize={13} fontWeight="500" color="$textoSecundario">
          Emergencias
        </Text>
      </XStack>
    </Link>
  )

  if (noExiste) {
    return (
      <>
        {volver}
        <Paragraph color="$texto" fontSize={15} fontWeight="500" text="center" py={24}>
          Este caso no existe.
        </Paragraph>
      </>
    )
  }
  if (incidente.isPending) {
    return (
      <>
        {volver}
        <Cargando texto="Cargando el caso…" />
      </>
    )
  }
  if (incidente.isError) {
    return (
      <>
        {volver}
        <ErrorAlCargar error={incidente.error} onReintentar={() => incidente.refetch()} />
      </>
    )
  }

  const datos = incidente.data
  const abierto = estaAbierto(datos.estado)

  const panelAbierto =
    panel?.tipo === 'enviar' ? (
      <PanelEnviarUnidad incidenteId={datos.id} trabajando={datos.unidadesAcudiendo} onCerrar={cerrarPanel} />
    ) : panel?.tipo === 'cerrar' ? (
      <PanelCerrarIncidente incidenteId={datos.id} onCerrar={cerrarPanel} />
    ) : panel?.tipo === 'salida' ? (
      <PanelCerrarAtencion
        atencion={{ id: panel.atencion.id, origen: 'INCIDENTE', estado: panel.atencion.estado }}
        cierre={panel.cierre}
        placa={panel.atencion.placa}
        onCerrar={cerrarPanel}
      />
    ) : null

  return (
    <ConPanelLateral panel={abierto ? panelAbierto : null}>
      <XStack items="center" justify="space-between" gap={12} flexWrap="wrap">
        {volver}
        <Button
          size="$3"
          variant="outlined"
          icon={incidente.isFetching ? <Spinner size="small" color="$textoSecundario" /> : <IconoActualizar size={16} />}
          disabled={incidente.isFetching}
          onPress={() => {
            // Invalida el detalle y lo que cuelga de su clave, que es la bitácora.
            void queryClient.invalidateQueries({ queryKey: incidentesKeys.detalle(incidenteId) })
            // El resumen de la IA se actualiza solo con el aviso de Firebase, pero sin Firebase este es el camino.
            void queryClient.invalidateQueries({ queryKey: resumenIaKeys.delIncidente(incidenteId) })
          }}
        >
          Actualizar
        </Button>
      </XStack>

      <Cabecera
        incidente={datos}
        onEnviar={() => setPanel({ tipo: 'enviar' })}
        onCerrar={() => setPanel({ tipo: 'cerrar' })}
      />

      <XStack gap={20} flexWrap="wrap" items="flex-start">
        <YStack
          flexGrow={3}
          flexShrink={1}
          flexBasis={440}
          minW={0}
          rounded={12}
          borderWidth={1}
          borderColor="$borde"
          bg="$superficie"
        >
          <Pestanas
            etiqueta="Información del caso"
            valor={pestana}
            onCambiar={setPestana}
            opciones={[
              { valor: 'sabe', etiqueta: 'Lo que se sabe' },
              { valor: 'avisos', etiqueta: `Quiénes avisaron (${datos.alertas.length})` },
              { valor: 'fotos', etiqueta: 'Fotos y audios' },
              { valor: 'historia', etiqueta: 'Historia del caso' },
            ]}
          />
          <YStack px={24} py={20}>
            {pestana === 'sabe' ? (
              <LoQueSeSabeDelIncidente incidenteId={datos.id} alertas={datos.alertas} />
            ) : pestana === 'avisos' ? (
              <QuienesAvisaron alertas={datos.alertas} />
            ) : pestana === 'fotos' ? (
              <FotosYAudiosDelIncidente incidenteId={datos.id} alertas={datos.alertas} />
            ) : (
              <BitacoraDelIncidente incidenteId={datos.id} />
            )}
          </YStack>
        </YStack>

        <YStack flexGrow={2} flexShrink={1} flexBasis={300} minW={0} gap={16}>
          <Tarjeta titulo="Ambulancias en el caso">
            {datos.atenciones.length === 0 ? (
              <Paragraph fontSize={14} lineHeight={20} color="$textoSecundario">
                {abierto
                  ? 'Todavía no va ninguna. El sistema sigue buscando una libre.'
                  : 'Ninguna ambulancia tomó este caso.'}
              </Paragraph>
            ) : (
              datos.atenciones.map((atencion) => (
                <SalidaDeAmbulancia
                  key={atencion.id}
                  atencion={atencion}
                  casoAbierto={abierto}
                  onResolver={(cierre) => setPanel({ tipo: 'salida', atencion, cierre })}
                />
              ))
            )}
          </Tarjeta>
          <Tarjeta titulo="Dónde">
            <MapaDelLugar ubicacion={datos} />
          </Tarjeta>
          {abierto ? null : <Cierre incidente={datos} />}
        </YStack>
      </XStack>

      {abierto ? null : <UsarParaMejorar incidenteId={datos.id} />}
    </ConPanelLateral>
  )
}

type PropsCabecera = {
  incidente: IncidenteDetalle
  onEnviar: () => void
  onCerrar: () => void
}

/**
 * Lo primero que se lee: si necesita a la central, qué tan urgente es, qué pasó y cómo avanza. Lleva una sola acción
 * roja, y solo cuando el agente espera una respuesta sobre este caso.
 */
function Cabecera({ incidente, onEnviar, onCerrar }: PropsCabecera) {
  const ahora = useAhora(INTERVALO_RELOJ_MS)
  const { abrir } = usePanelDeDecisiones()
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const abierto = estaAbierto(incidente.estado)
  const pendientes = (derivaciones.data ?? []).filter(
    (derivacion) => derivacion.incidenteId === incidente.id && derivacion.estado === 'ABIERTA',
  )
  const trabajando = incidente.unidadesAcudiendo > 0
  const primeraAlerta = incidente.alertas[0]
  const queContaron = incidente.alertas.map((alerta) => alerta.descripcion).find(Boolean)
  const personas =
    incidente.cantidadAfectados === null
      ? 'Personas sin reportar'
      : incidente.cantidadAfectados === 1
        ? '1 persona afectada'
        : `${incidente.cantidadAfectados} personas afectadas`
  const tiempo = abierto
    ? `abierto hace ${tiempoTranscurrido(incidente.fechaHoraCreacion, ahora)}`
    : `cerrado ${incidente.fechaHoraCierre ? fechaHoraCorta(incidente.fechaHoraCierre) : ''}`

  return (
    <YStack
      gap={18}
      px={24}
      py={20}
      rounded={12}
      borderWidth={1}
      borderColor={pendientes.length > 0 ? '$primario' : '$borde'}
      bg="$superficie"
    >
      {/* Fijo arriba al scrollear: responder y enviar ambulancia quedan a mano mientras se lee el caso. */}
      <XStack render="header" position="sticky" t={0} z={5} py={12} my={-12} bg="$fondo" items="flex-start" justify="space-between" gap={16} flexWrap="wrap">
        <YStack flex={1} minW={260} gap={8}>
          <XStack gap={8} flexWrap="wrap" items="center">
            {incidente.prioridad ? <InsigniaPrioridad prioridad={incidente.prioridad} /> : null}
            <InsigniaEstadoIncidente estado={incidente.estado} />
            {pendientes.length > 0 ? (
              <XStack items="center" height={24} px={10} rounded={999} bg="$primarioTinte">
                <Text fontSize={12} fontWeight="600" color="$primarioTinteTexto">
                  {pendientes.length === 1 ? 'Necesita tu decisión' : `${pendientes.length} decisiones te esperan`}
                </Text>
              </XStack>
            ) : null}
          </XStack>
          <H1 color="$texto" fontSize={24} lineHeight={32} fontWeight="600" numberOfLines={2}>
            {queContaron ?? 'Emergencia sin describir'}
          </H1>
          <Text fontSize={14} lineHeight={20} color="$textoSecundario">
            {`${personas} · ${tiempo} · ${incidente.alertas.length === 1 ? '1 aviso' : `${incidente.alertas.length} avisos`}`}
          </Text>
        </YStack>

        <XStack gap={8} flexWrap="wrap">
          {pendientes.length > 0 ? (
            <BotonPrimario size="$4" onPress={() => abrir(pendientes[0].id)}>
              <Button.Text color="$primarioTexto">
                {pendientes.length === 1 ? 'Responder decisión' : `Responder decisiones (${pendientes.length})`}
              </Button.Text>
            </BotonPrimario>
          ) : null}
          {abierto ? (
            <Button size="$4" variant="outlined" onPress={onEnviar}>
              Enviar otra ambulancia
            </Button>
          ) : null}
          {primeraAlerta ? (
            <Anchor href={`tel:${primeraAlerta.emisor.telefono}`} textDecorationLine="none">
              <XStack height={44} px={16} items="center" rounded={8} borderWidth={1} borderColor="$bordeFuerte" bg="$superficie" hoverStyle={{ bg: '$fondo' }}>
                <Text fontSize={14} fontWeight="500" color="$texto">
                  Llamar a quien avisó
                </Text>
              </XStack>
            </Anchor>
          ) : null}
        </XStack>
      </XStack>

      <Pasos pasos={pasosDelCaso(incidente.atenciones.map((atencion) => atencion.estado), !abierto)} grande />

      {abierto ? (
        <XStack items="center" gap={12} flexWrap="wrap" pt={4}>
          <Button
            size="$3"
            variant="outlined"
            disabled={trabajando}
            opacity={trabajando ? 0.5 : 1}
            onPress={onCerrar}
          >
            Cerrar el caso
          </Button>
          <Text flex={1} minW={220} fontSize={12} lineHeight={16} color="$textoSecundario">
            {trabajando
              ? 'Se cierra solo cuando las ambulancias terminan. Si una quedó trabada, resuélvela desde su tarjeta.'
              : 'Solo si no se va a atender: falsa alarma, lo atendió otra institución o no hay cómo cubrirlo.'}
          </Text>
        </XStack>
      ) : null}
    </YStack>
  )
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <YStack gap={12} px={20} py={16} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      <Text fontSize={16} lineHeight={24} fontWeight="600" color="$texto">
        {titulo}
      </Text>
      {children}
    </YStack>
  )
}

/** Las personas que avisaron: con qué contaron, desde dónde y cómo llamarlas. */
function QuienesAvisaron({ alertas }: { alertas: AlertaDeIncidente[] }) {
  if (alertas.length === 0) {
    return (
      <Paragraph fontSize={14} color="$textoSecundario">
        Este caso no tiene avisos.
      </Paragraph>
    )
  }
  return (
    <YStack render="ul" gap={0} m={0} p={0}>
      {alertas.map((alerta, indice) => (
        <YStack key={alerta.id} render="li" gap={8} py={14} borderTopWidth={indice === 0 ? 0 : 1} borderColor="$borde">
          <XStack items="center" justify="space-between" gap={12} flexWrap="wrap">
            <YStack minW={0}>
              <Text fontSize={15} fontWeight="600" color="$texto">
                {alerta.emisor.nombreCompleto}
              </Text>
              <Anchor href={`tel:${alerta.emisor.telefono}`} fontFamily="$mono" fontSize={13} color="$texto" textDecorationLine="underline">
                {alerta.emisor.telefono}
              </Anchor>
            </YStack>
            <Text fontFamily="$mono" fontSize={13} color="$textoSecundario">
              {hora(alerta.fechaHora)}
            </Text>
          </XStack>
          {alerta.descripcion ? (
            <Paragraph fontSize={14} lineHeight={21} color="$texto">
              {`“${alerta.descripcion}”`}
            </Paragraph>
          ) : (
            <Text fontSize={13} color="$textoSecundario">
              No escribió nada.
            </Text>
          )}
          <XStack gap={16} flexWrap="wrap" items="center">
            <Nota>
              {alerta.cantidadAfectados === null
                ? 'No dijo cuántas personas'
                : `Dijo ${alerta.cantidadAfectados === 1 ? '1 persona' : `${alerta.cantidadAfectados} personas`}`}
            </Nota>
            <Nota>{`Ubicación ${TEXTO_ORIGEN_UBICACION[alerta.origenUbicacion].toLowerCase()}`}</Nota>
            <EnlaceMapa ubicacion={alerta} texto="Ver en el mapa" />
            {alerta.estado === 'CANCELADA' ? (
              <Nota>
                {[
                  `${TEXTO_ESTADO_ALERTA[alerta.estado]}${alerta.horaCancelacion ? ` a las ${hora(alerta.horaCancelacion)}` : ''}`,
                  alerta.motivoCancelacion ? TEXTO_MOTIVO_CANCELACION_ALERTA[alerta.motivoCancelacion] : null,
                  alerta.emisorEsPaciente === null ? null : textoEmisorEsPaciente(alerta.emisorEsPaciente),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Nota>
            ) : null}
          </XStack>
        </YStack>
      ))}
    </YStack>
  )
}

type PropsSalida = {
  atencion: AtencionDeIncidente
  casoAbierto: boolean
  onResolver: (cierre: CierreDesdeLaCentral) => void
}

/**
 * Una ambulancia en el caso: en qué está, quién responde por ella y la hora de cada paso. Si la tripulación no puede
 * cerrar su salida, la central la resuelve desde acá. Terminada, se cobra.
 */
function SalidaDeAmbulancia({ atencion, casoAbierto, onResolver }: PropsSalida) {
  const cierre = ocupaLaUnidad(atencion) ? cierreSegunEstado(atencion.estado) : null
  const pasos: { nombre: string; hora: string | null }[] = [
    { nombre: 'Salió', hora: atencion.horaToma },
    { nombre: 'Llegó', hora: atencion.horaLlegada },
    { nombre: 'Paciente a bordo', hora: atencion.horaRecogida },
    { nombre: 'En el destino', hora: atencion.horaLlegadaHospital },
    { nombre: 'Entregó', hora: atencion.horaEntrega },
  ]
  if (atencionResuelta(atencion.estado)) {
    pasos.push({ nombre: 'Quedó libre', hora: atencion.horaLiberacion })
  }
  const destino = [atencion.centroSalud?.nombre, atencion.destinoDescripcion].filter(Boolean).join(' · ')
  const paciente = [atencion.nombrePaciente, atencion.documentoPaciente].filter(Boolean).join(' · ')

  return (
    <YStack gap={10} pt={12} borderTopWidth={1} borderColor="$borde">
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
        <Text fontSize={14} fontWeight="600" color="$texto">
          {nombreDeAmbulancia(atencion.placa)}
        </Text>
        <InsigniaEstadoAtencion estado={atencion.estado} conPunto={ocupaLaUnidad(atencion)} />
      </XStack>

      {atencion.paramedicoResponsable ? (
        <XStack items="center" gap={8} flexWrap="wrap">
          <Text fontSize={13} color="$texto">
            {atencion.paramedicoResponsable.nombreCompleto}
          </Text>
          <Anchor href={`tel:${atencion.paramedicoResponsable.telefono}`} fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
            Llamar
          </Anchor>
        </XStack>
      ) : null}

      <XStack flexWrap="wrap" rowGap={8} columnGap={16}>
        {pasos.map((paso) => (
          <YStack key={paso.nombre} minW={84}>
            <Text fontSize={12} color="$textoSecundario">
              {paso.nombre}
            </Text>
            <Text fontFamily="$mono" fontSize={13} color={paso.hora ? '$texto' : '$textoTenue'}>
              {paso.hora ? hora(paso.hora) : '—'}
            </Text>
          </YStack>
        ))}
      </XStack>

      {atencion.estado === 'SIN_TRASLADO' && atencion.motivoSinTraslado ? (
        <Nota>{`Sin traslado: ${TEXTO_MOTIVO_SIN_TRASLADO[atencion.motivoSinTraslado]}`}</Nota>
      ) : null}
      {atencion.estado === 'CANCELADA' && atencion.motivoCancelacion ? (
        <Nota>{`Cancelada: ${TEXTO_MOTIVO_CANCELACION_ATENCION[atencion.motivoCancelacion]}`}</Nota>
      ) : null}
      {paciente ? <Nota>{`Paciente: ${paciente}`}</Nota> : null}
      {destino ? <Nota>{`Destino: ${destino}`}</Nota> : null}
      {/* El último paso lo marcó la central y no la tripulación: su hora es la del cierre, no la real. */}
      {atencion.cerradaPor ? <Nota>{`La cerró la central (${atencion.cerradaPor})`}</Nota> : null}

      {casoAbierto && cierre ? (
        <Button size="$3" self="flex-start" chromeless px={0} onPress={() => onResolver(cierre)}>
          <Button.Text fontSize={13} fontWeight="500" color="$texto" textDecorationLine="underline">
            Resolver salida trabada
          </Button.Text>
        </Button>
      ) : null}

      {/* PB-29: una salida terminada se cobra; cada ambulancia tiene su propio cobro. */}
      {atencionResuelta(atencion.estado) ? (
        <YStack gap={6} pt={10} borderTopWidth={1} borderColor="$borde" borderStyle="dashed">
          <Text fontSize={12} fontWeight="500" color="$textoSecundario">
            Cobro de esta salida
          </Text>
          <CobroDelServicio atencionId={atencion.id} />
        </YStack>
      ) : null}
    </YStack>
  )
}

/** Cómo y cuándo terminó el caso, y en cuánto llegó la primera ambulancia. */
function Cierre({ incidente }: { incidente: IncidenteDetalle }) {
  const llegadas = incidente.atenciones.flatMap((atencion) =>
    atencion.horaLlegada ? [new Date(atencion.horaLlegada).getTime()] : [],
  )
  const primeraLlegada = llegadas.length > 0 ? Math.min(...llegadas) : null

  return (
    <Tarjeta titulo="Cómo terminó">
      <XStack flexWrap="wrap" rowGap={14} columnGap={24}>
        <Dato etiqueta="Se cerró">
          <Valor>{incidente.fechaHoraCierre ? fechaHoraCorta(incidente.fechaHoraCierre) : '—'}</Valor>
          {incidente.motivoCierre ? <Nota>{TEXTO_MOTIVO_CIERRE[incidente.motivoCierre]}</Nota> : null}
          {/* Solo si lo cerró la central: los que se cierran solos no tienen a quién nombrar. */}
          <Nota>{incidente.cerradoPor ? `Lo cerró ${incidente.cerradoPor}` : 'Se cerró solo, con lo que hicieron las ambulancias'}</Nota>
          {incidente.detalleCierre ? <Nota>{incidente.detalleCierre}</Nota> : null}
        </Dato>
        <Dato etiqueta="Tiempo de respuesta">
          {primeraLlegada === null ? (
            <Valor tenue>Ninguna llegó</Valor>
          ) : (
            <Valor>{tiempoTranscurrido(incidente.fechaHoraCreacion, primeraLlegada)}</Valor>
          )}
          <Nota>De la primera alerta a la primera ambulancia en el lugar</Nota>
        </Dato>
      </XStack>
    </Tarjeta>
  )
}
