import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { Button, H2, Paragraph, Text, XStack, YStack } from 'tamagui'
import { ErrorApi } from '../../shared/api/cliente'
import { TEXTO_MOTIVO_SIN_TRASLADO } from '../../shared/atencion/textos'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { fechaHora, fechaHoraCorta, hora } from '../../shared/formato/fechas'
import { useAhora } from '../../shared/reloj/useAhora'
import { BotonPrimario } from '../../shared/ui/botones'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { IconoAnterior } from '../../shared/ui/iconos'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Pasos } from '../../shared/ui/Pasos'
import { CobroDelServicio } from '../cobros/CobroDelServicio'
import { DETALLE_TIPO_UNIDAD, TEXTO_TIPO_UNIDAD } from '../flota/api'
import { atencionResuelta } from '../incidentes/api'
import { TEXTO_HITO } from '../monitoreo/textos'
import { minutosParaLaUltimaSalida, tipoCorregido, type TrasladoDelPanel } from './api'
import { AvisoDelProblema } from './AvisosDeTraslado'
import { InsigniaEstadoTraslado } from './InsigniasDeTraslado'
import { Aviso, PanelDelTraslado, type PanelDeTraslado } from './PanelesDeTraslado'
import { trasladoQuery } from './queries'
import { comoViaja, EXPLICACION_ESTADO, pasosDelTraslado, textoTiempoRestante, ventanaDeRecogida } from './textos'

const rutaApi = getRouteApi('/protegida/traslados/$trasladoId')

/** Cada cuánto se recalcula lo que le queda si está sin unidad. Se muestra en minutos: alcanza con esto. */
const INTERVALO_RELOJ_MS = 15_000

/** Un traslado de cerca: dónde está, lo que pidió la familia, los horarios y, si hace falta, qué hacer. */
export function DetalleTrasladoPage() {
  const { trasladoId } = rutaApi.useParams()
  // El día de la agenda desde la que se abrió. Vacío si se entró directo: se vuelve a la de hoy.
  const busquedaDeLaLista = rutaApi.useSearch()
  const idValido = Number.isInteger(trasladoId) && trasladoId > 0
  const consulta = useQuery({ ...trasladoQuery(trasladoId), enabled: idValido })
  const noExiste = !idValido || (consulta.error instanceof ErrorApi && consulta.error.status === 404)
  const [panel, setPanel] = useState<PanelDeTraslado | null>(null)

  return (
    <ConPanelLateral panel={panel ? <PanelDelTraslado panel={panel} onCerrar={() => setPanel(null)} /> : null}>
      <Link to="/traslados" search={busquedaDeLaLista} style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
        <XStack items="center" gap={6}>
          <IconoAnterior size={16} color="var(--textoSecundario)" />
          <Text fontSize={13} fontWeight="500" color="$textoSecundario">
            Traslados
          </Text>
        </XStack>
      </Link>

      {noExiste ? (
        <EncabezadoPagina titulo="Traslado no encontrado" descripcion="Puede que el enlace esté mal." />
      ) : consulta.isPending ? (
        <Cargando texto="Cargando el traslado…" />
      ) : consulta.isError ? (
        <ErrorAlCargar error={consulta.error} onReintentar={() => consulta.refetch()} />
      ) : (
        <Contenido fila={consulta.data} onAbrir={(tipo) => setPanel({ tipo, fila: consulta.data })} />
      )}
    </ConPanelLateral>
  )
}

function Contenido({ fila, onAbrir }: { fila: TrasladoDelPanel; onAbrir: (tipo: PanelDeTraslado['tipo']) => void }) {
  const { traslado } = fila
  const ahora = useAhora(INTERVALO_RELOJ_MS)
  const pasos = pasosDelTraslado(fila)
  const ventana = ventanaDeRecogida(traslado)
  // Asignar a mano solo se puede mientras busca unidad; devolver, solo con la unidad en camino (backend).
  const puedeDevolver = traslado.estado === 'ASIGNADO' && fila.estadoAtencion === 'EN_CAMINO'

  return (
    <>
      <YStack gap={16} p={20} rounded={12} borderWidth={1} borderColor={fila.problema ? '$primario' : '$borde'} bg="$superficie">
        <XStack justify="space-between" items="flex-start" gap={16} flexWrap="wrap">
          <YStack flex={1} minW={260} gap={6}>
            <InsigniaEstadoTraslado estado={traslado.estado} />
            <H2 color="$texto" fontSize={24} lineHeight={32} fontWeight="600">
              {`Traslado de ${traslado.pasajero}`}
            </H2>
            <Text fontSize={14} color="$textoSecundario">
              {traslado.estado === 'BUSCANDO_UNIDAD'
                ? `${textoTiempoRestante(minutosParaLaUltimaSalida(traslado, ahora))} para la última salida posible (${hora(traslado.horaLimiteSalida)}).`
                : `Sale a las ${hora(traslado.horaSalidaEstimada)}${ventana ? ` · recogida prometida ${ventana}` : ''}.`}
            </Text>
          </YStack>
          <AccionPrincipal fila={fila} puedeDevolver={puedeDevolver} onAbrir={onAbrir} />
        </XStack>
        {pasos ? <Pasos pasos={pasos} grande /> : null}
        {fila.problema && fila.problema !== 'SIN_UNIDAD' ? <AvisoDelProblema fila={fila} ahora={ahora} /> : null}
      </YStack>

      {fila.horaFamiliaAvisada ? (
        <Aviso tono="neutro">{`Familia avisada a las ${hora(fila.horaFamiliaAvisada)}.`}</Aviso>
      ) : null}
      {fila.horaDevolucion ? (
        <Aviso tono="neutro">
          {traslado.estado === 'BUSCANDO_UNIDAD'
            ? `Volvió a la búsqueda a las ${hora(fila.horaDevolucion)}: va primero en la fila.`
            : `Volvió a la búsqueda a las ${hora(fila.horaDevolucion)}.`}
        </Aviso>
      ) : null}
      {explicacionDe(fila) ? <Aviso tono="neutro">{explicacionDe(fila)}</Aviso> : null}

      <XStack gap={16} flexWrap="wrap" items="flex-start">
        <YStack flexGrow={1} flexBasis={360} minW={0} gap={16}>
          <Seccion titulo="Quién viaja y cómo">
            <Dato etiqueta="Paciente" valor={traslado.pasajero} />
            <Dato etiqueta="Cómo viaja" valor={comoViaja(traslado)} />
            <Dato etiqueta="Peso aproximado" valor={traslado.pesoAproximado ? `${traslado.pesoAproximado} kg` : null} />
            <Dato etiqueta="Observaciones" valor={traslado.observaciones} />
          </Seccion>
          <Seccion titulo="Recorrido">
            <Dato etiqueta="Se lo busca en" valor={traslado.origenReferencia ?? 'El punto marcado en el mapa'} />
            <Dato
              etiqueta="Recibe a la ambulancia"
              valor={
                traslado.contactoNombre
                  ? `${traslado.contactoNombre} · ${traslado.contactoTelefono}`
                  : 'Quien pidió el traslado'
              }
            />
            <Dato etiqueta="Va a" valor={traslado.centroSaludDestino ?? 'El punto marcado en el mapa'} />
            <Dato etiqueta="Área o servicio" valor={traslado.destinoDetalle} />
          </Seccion>
          <Seccion titulo="Horario">
            <Dato
              etiqueta="Tiene que estar"
              valor={traslado.horaCita ? fechaHora(traslado.horaCita) : 'Pedido para lo antes posible'}
            />
            <Dato etiqueta="Salida estimada" valor={fechaHora(traslado.horaSalidaEstimada)} />
            <Dato etiqueta="Recogida prometida" valor={ventana} />
            <Dato etiqueta="Última salida posible" valor={fechaHora(traslado.horaLimiteSalida)} />
          </Seccion>
        </YStack>

        <YStack flexGrow={1} flexBasis={300} minW={0} gap={16}>
          <Seccion titulo="Ambulancia">
            <Dato etiqueta="Hace falta" valor={TEXTO_TIPO_UNIDAD[traslado.tipoUnidad]} />
            <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
              {DETALLE_TIPO_UNIDAD[traslado.tipoUnidad]}
            </Paragraph>
            {/* Solo cambia cuando la tripulación marca que la unidad no corresponde: el traslado vuelve a la fila. */}
            {tipoCorregido(traslado) ? (
              <Aviso tono="neutro">
                {`Se pidió ${TEXTO_TIPO_UNIDAD[traslado.tipoUnidadPedido]}, pero la tripulación vio que el paciente necesita más.`}
              </Aviso>
            ) : null}
            <Dato etiqueta="Asignada" valor={fila.placa ? nombreDeAmbulancia(fila.placa) : 'Todavía ninguna'} />
            <Dato etiqueta="Paramédico" valor={fila.paramedico} />
          </Seccion>
          <Seccion titulo="Pedido">
            <Dato
              etiqueta="Cómo llegó"
              valor={fila.registradoPorLaCentral ? `Por teléfono, lo cargó ${fila.registradoPorLaCentral}` : 'Por la app'}
            />
            <Dato etiqueta="Teléfono para devolver la llamada" valor={fila.telefonoSolicitante} />
            <Dato etiqueta="Pedido el" valor={fechaHoraCorta(traslado.fechaHoraCreacion)} />
          </Seccion>
          {fila.hitos.length > 0 ? (
            <Seccion titulo="Lo que hizo la ambulancia">
              {fila.hitos.map((hito) => (
                <Dato key={hito.clave} etiqueta={TEXTO_HITO[hito.clave]} valor={hora(hito.hora)} />
              ))}
            </Seccion>
          ) : null}
          {/* PB-29: el viaje terminado se cobra. */}
          {fila.atencionId && fila.estadoAtencion && atencionResuelta(fila.estadoAtencion) ? (
            <Seccion titulo="Cobro">
              <CobroDelServicio atencionId={fila.atencionId} />
            </Seccion>
          ) : null}
        </YStack>
      </XStack>
    </>
  )
}

type PropsAccion = {
  fila: TrasladoDelPanel
  puedeDevolver: boolean
  onAbrir: (tipo: PanelDeTraslado['tipo']) => void
}

/** Una sola acción principal: la que resuelve el problema. Rojo solo si es una decisión de la central. */
function AccionPrincipal({ fila, puedeDevolver, onAbrir }: PropsAccion) {
  if (fila.traslado.estado === 'BUSCANDO_UNIDAD') {
    return (
      <BotonPrimario size="$4" onPress={() => onAbrir('asignar')}>
        <Button.Text color="$primarioTexto">Asignar ambulancia</Button.Text>
      </BotonPrimario>
    )
  }
  if (fila.problema === 'NO_CUBIERTO') {
    return (
      <BotonPrimario size="$4" onPress={() => onAbrir('familia')}>
        <Button.Text color="$primarioTexto">Ya avisé a la familia</Button.Text>
      </BotonPrimario>
    )
  }
  if (puedeDevolver) {
    return fila.problema === 'UNIDAD_ATRASADA' ? (
      <BotonPrimario size="$4" onPress={() => onAbrir('devolver')}>
        <Button.Text color="$primarioTexto">Devolver a la búsqueda</Button.Text>
      </BotonPrimario>
    ) : (
      <Button size="$4" variant="outlined" onPress={() => onAbrir('devolver')}>
        <Button.Text color="$texto">Devolver a la búsqueda</Button.Text>
      </Button>
    )
  }
  return null
}

/** Por qué está como está. Si fue una unidad y nadie viajó, el motivo que dio la tripulación completa la frase. */
function explicacionDe(fila: TrasladoDelPanel): string | null {
  const explicacion = EXPLICACION_ESTADO[fila.traslado.estado] ?? null
  if (explicacion && fila.traslado.estado === 'NO_REALIZADO' && fila.motivoSinTraslado) {
    return `${explicacion} ${TEXTO_MOTIVO_SIN_TRASLADO[fila.motivoSinTraslado]}.`
  }
  return explicacion
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <YStack gap={12} bg="$superficie" borderWidth={1} borderColor="$borde" rounded={12} p={20}>
      <H2 color="$texto" fontSize={16} lineHeight={22} fontWeight="600">
        {titulo}
      </H2>
      <YStack gap={10}>{children}</YStack>
    </YStack>
  )
}

/** Sin valor, el dato no se muestra: una lista llena de guiones no dice nada. */
function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  if (!valor) {
    return null
  }
  return (
    <YStack gap={2}>
      <Text fontSize={12} color="$textoSecundario">
        {etiqueta}
      </Text>
      <Text fontSize={14} color="$texto">
        {valor}
      </Text>
    </YStack>
  )
}
