import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Navigate } from '@tanstack/react-router'
import { Button, Spinner, Text, XStack, YStack } from 'tamagui'
import type { Pagina } from '../../shared/api/cliente'
import { fechaHoraCorta, tiempoTranscurrido } from '../../shared/formato/fechas'
import { useAhora } from '../../shared/reloj/useAhora'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { IconoActualizar, IconoAnterior, IconoSiguiente } from '../../shared/ui/iconos'
import { Segmentado } from '../../shared/ui/Segmentado'
import { FilaTabla, Tabla, TablaVacia, type ColumnaTabla } from '../../shared/ui/Tabla'
import { useResumenesPublicados } from '../resumen-ia/avisos'
import { MarcaResumenIa } from '../resumen-ia/MarcaResumenIa'
import { estaAbierto, type FiltroEstadoIncidente, type IncidenteResumen } from './api'
import { esFiltro, FILTROS, type BusquedaIncidentes } from './busqueda'
import { InsigniaPrioridad } from '../../shared/prioridad/InsigniaPrioridad'
import { InsigniaEstadoIncidente } from './InsigniasDeEstado'
import { incidentesQuery } from './queries'
import { TEXTO_FILTRO } from './textos'

// El id lleva el prefijo de la ruta protegida, que es de la que cuelgan todas las pantallas del panel.
const rutaApi = getRouteApi('/protegida/incidentes')

// Sin número: la central no nombra los casos por id. La prioridad va primero porque es lo que ordena la atención.
const COLUMNAS: ColumnaTabla[] = [
  { titulo: 'Prioridad', ancho: 150 },
  { titulo: 'Estado', ancho: 190 },
  // Debajo de 1280 px se esconde: "Transcurrido o cierre" ya dice cuánto lleva, y la hora exacta está en el detalle.
  { titulo: 'Empezó', ancho: 150, ocultarEnPantallaChica: true },
  { titulo: 'Transcurrido o cierre', ancho: 170 },
  { titulo: 'Afectados', ancho: 120 },
  { titulo: 'Avisos', ancho: 110 },
  // Con 88 px entra una placa; el resto se corta con "…". Más ancho, la tabla scrollearía de costado a 1280 px.
  { titulo: 'Ambulancias', anchoMinimo: 100 },
]

const SIN_INCIDENTES: Record<FiltroEstadoIncidente, string> = {
  ABIERTOS: 'No hay emergencias en curso.',
  CERRADOS: 'No hay emergencias cerradas.',
  TODOS: 'Aún no hay emergencias.',
}

/** Cada cuánto se recalcula el tiempo transcurrido de los incidentes abiertos. */
const INTERVALO_RELOJ_MS = 30_000

/**
 * Consulta de incidentes, solo lectura: los incidentes los crea el sistema a partir de las alertas, y lo que la central
 * hace con uno, mandarle una unidad o cerrarlo, se hace desde su detalle. El filtro y la página van en la URL, donde
 * la página se cuenta desde 1.
 */
export function IncidentesPage() {
  const busqueda = rutaApi.useSearch()
  const navigate = rutaApi.useNavigate()
  const filtro = busqueda.estado ?? 'ABIERTOS'
  const pagina = (busqueda.pagina ?? 1) - 1
  const ahora = useAhora(INTERVALO_RELOJ_MS)
  const incidentes = useQuery(incidentesQuery(filtro, pagina))
  // Qué incidentes tienen resumen de la IA sale de Firebase, no de la lista: la lista no lo trae.
  const resumenes = useResumenesPublicados()

  // Si la lista se achicó (por ejemplo, porque se cerraron incidentes) y la página ya no existe, se pasa a la última.
  const datos = incidentes.data
  const ultimaPagina =
    datos && !incidentes.isPlaceholderData && pagina > 0 && pagina >= datos.totalPaginas ? datos.totalPaginas : null

  function cambiarFiltro(valor: string) {
    if (esFiltro(valor) && valor !== filtro) {
      // Cambiar el filtro vuelve a la primera página.
      navigate({ search: { estado: valor } })
    }
  }

  function irAPagina(indice: number) {
    navigate({ search: { estado: busqueda.estado, pagina: indice > 0 ? indice + 1 : undefined } })
  }

  return (
    <>
      {ultimaPagina !== null ? (
        <Navigate
          to="/incidentes"
          search={{ estado: busqueda.estado, pagina: ultimaPagina > 1 ? ultimaPagina : undefined }}
          replace
        />
      ) : null}

      <EncabezadoPagina
        titulo="Emergencias"
        descripcion="Las que armó el sistema con los avisos, de la más reciente a la más antigua."
        accion={
          <Button
            size="$4"
            variant="outlined"
            icon={incidentes.isFetching ? <Spinner size="small" color="$textoSecundario" /> : <IconoActualizar size={16} />}
            disabled={incidentes.isFetching}
            onPress={() => incidentes.refetch()}
          >
            Actualizar
          </Button>
        }
      />

      <YStack gap={16}>
        <Segmentado
          etiqueta="Qué emergencias ver"
          valor={filtro}
          onCambiar={cambiarFiltro}
          opciones={FILTROS.map((opcion) => ({ valor: opcion, etiqueta: TEXTO_FILTRO[opcion] }))}
        />

        {incidentes.isPending ? (
          <Cargando texto="Cargando las emergencias…" />
        ) : incidentes.isError ? (
          <ErrorAlCargar error={incidentes.error} onReintentar={() => incidentes.refetch()} />
        ) : (
          <YStack gap={12} opacity={incidentes.isPlaceholderData ? 0.6 : 1}>
            <Tabla columnas={COLUMNAS}>
              {incidentes.data.contenido.length === 0 ? (
                <TablaVacia>{SIN_INCIDENTES[filtro]}</TablaVacia>
              ) : (
                incidentes.data.contenido.map((incidente) => (
                  <FilaIncidente
                    key={incidente.id}
                    incidente={incidente}
                    conResumen={resumenes.versiones.has(incidente.id)}
                    busqueda={busqueda}
                    ahora={ahora}
                  />
                ))
              )}
            </Tabla>
            {incidentes.data.totalElementos > 0 ? (
              <Paginacion datos={incidentes.data} bloqueada={incidentes.isPlaceholderData} onIrA={irAPagina} />
            ) : null}
          </YStack>
        )}
      </YStack>
    </>
  )
}

type PropsFila = {
  incidente: IncidenteResumen
  /** Tiene resumen de la IA. Se marca debajo de las alertas, que son de donde sale. */
  conResumen: boolean
  /** El filtro y la página de esta lista: el detalle los guarda para volver a ella tal como estaba. */
  busqueda: BusquedaIncidentes
  ahora: number
}

/** Toda la fila es un enlace al detalle del incidente. */
function FilaIncidente({ incidente, conResumen, busqueda, ahora }: PropsFila) {
  const abierto = estaAbierto(incidente.estado)
  return (
    <Link
      to="/incidentes/$incidenteId"
      params={{ incidenteId: incidente.id }}
      search={busqueda}
      style={{ textDecoration: 'none' }}
    >
      <FilaTabla columnas={COLUMNAS} alto={64} interactiva>
        {incidente.prioridad ? (
          <InsigniaPrioridad prioridad={incidente.prioridad} />
        ) : (
          <Text fontSize={14} color="$textoTenue">
            Sin prioridad
          </Text>
        )}
        <InsigniaEstadoIncidente estado={incidente.estado} />
        <Text fontSize={14} color="$texto">
          {fechaHoraCorta(incidente.fechaHoraCreacion)}
        </Text>
        <YStack>
          <Text fontSize={14} color="$texto">
            {abierto
              ? tiempoTranscurrido(incidente.fechaHoraCreacion, ahora)
              : incidente.fechaHoraCierre
                ? fechaHoraCorta(incidente.fechaHoraCierre)
                : '—'}
          </Text>
          <Text fontSize={12} lineHeight={16} color="$textoSecundario">
            {abierto ? 'abierta' : 'cerrada'}
          </Text>
        </YStack>
        {incidente.cantidadAfectados === null ? (
          <Text fontSize={14} color="$textoTenue">
            Sin reportar
          </Text>
        ) : (
          <Text fontSize={14} color="$texto">
            {incidente.cantidadAfectados}
          </Text>
        )}
        <YStack items="flex-start">
          <Text fontSize={14} color="$texto">
            {incidente.cantidadAlertas}
          </Text>
          {conResumen ? <MarcaResumenIa /> : null}
        </YStack>
        {incidente.unidades.length === 0 ? (
          <Text fontSize={14} color="$textoTenue">
            Ninguna
          </Text>
        ) : (
          <Text fontFamily="$mono" fontSize={13} fontWeight="500" color="$texto" numberOfLines={2}>
            {incidente.unidades.join(', ')}
          </Text>
        )}
      </FilaTabla>
    </Link>
  )
}

type PropsPaginacion = {
  datos: Pagina<IncidenteResumen>
  /** Mientras llega otra página no se puede seguir avanzando. */
  bloqueada: boolean
  onIrA: (pagina: number) => void
}

function Paginacion({ datos, bloqueada, onIrA }: PropsPaginacion) {
  const desde = datos.pagina * datos.tamano + 1
  const hasta = datos.pagina * datos.tamano + datos.contenido.length
  const total = `${datos.totalElementos} ${datos.totalElementos === 1 ? 'emergencia' : 'emergencias'}`
  const sinAnterior = bloqueada || datos.pagina === 0
  const sinSiguiente = bloqueada || datos.pagina + 1 >= datos.totalPaginas

  return (
    <XStack items="center" justify="space-between" gap={16} flexWrap="wrap">
      <Text fontSize={13} color="$textoSecundario">
        {datos.contenido.length > 0 ? `${desde}–${hasta} de ${total}` : total}
      </Text>
      <XStack items="center" gap={8}>
        <Text fontSize={13} color="$textoSecundario" mr={4}>
          Página {datos.pagina + 1} de {Math.max(datos.totalPaginas, 1)}
        </Text>
        <Button
          size="$3"
          variant="outlined"
          icon={<IconoAnterior size={15} />}
          disabled={sinAnterior}
          opacity={sinAnterior ? 0.5 : 1}
          onPress={() => onIrA(datos.pagina - 1)}
        >
          Anterior
        </Button>
        <Button
          size="$3"
          variant="outlined"
          iconAfter={<IconoSiguiente size={15} />}
          disabled={sinSiguiente}
          opacity={sinSiguiente ? 0.5 : 1}
          onPress={() => onIrA(datos.pagina + 1)}
        >
          Siguiente
        </Button>
      </XStack>
    </XStack>
  )
}
