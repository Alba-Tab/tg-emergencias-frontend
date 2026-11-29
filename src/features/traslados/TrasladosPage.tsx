import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, H2, Paragraph, Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { comoDia, hora } from '../../shared/formato/fechas'
import { useAhora } from '../../shared/reloj/useAhora'
import { BotonPrimario, BotonPrincipal } from '../../shared/ui/botones'
import { Cifra } from '../../shared/ui/Cifra'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { IconoAnterior, IconoSiguiente } from '../../shared/ui/iconos'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Pasos } from '../../shared/ui/Pasos'
import { Rejilla } from '../../shared/ui/Rejilla'
import type { ProblemaDeTraslado, TrasladoDelPanel } from './api'
import { AvisoDelProblema } from './AvisosDeTraslado'
import type { BusquedaTraslados } from './busqueda'
import { InsigniaEstadoTraslado } from './InsigniasDeTraslado'
import { PanelDelTraslado, type PanelDeTraslado } from './PanelesDeTraslado'
import { problemasQuery, trasladosDelDiaQuery } from './queries'
import { comoViaja, pasosDelTraslado, recorridoDe, ventanaDeRecogida } from './textos'

const rutaApi = getRouteApi('/protegida/traslados')

/** Cada cuánto se recalcula lo que le queda a cada traslado sin unidad. Se muestra en minutos: alcanza con esto. */
const INTERVALO_RELOJ_MS = 15_000

const TITULO_DEL_PROBLEMA: Record<ProblemaDeTraslado, string> = {
  UNIDAD_ATRASADA: 'La ambulancia no llegó a tiempo',
  SIN_UNIDAD: 'Sin ambulancia',
  NO_CUBIERTO: 'No se consiguió ambulancia',
}

const ACCION_DEL_PROBLEMA: Record<ProblemaDeTraslado, { texto: string; panel: PanelDeTraslado['tipo'] }> = {
  UNIDAD_ATRASADA: { texto: 'Devolver a la búsqueda', panel: 'devolver' },
  SIN_UNIDAD: { texto: 'Asignar ambulancia', panel: 'asignar' },
  NO_CUBIERTO: { texto: 'Ya avisé a la familia', panel: 'familia' },
}

/**
 * La agenda del día. Arriba, lo que necesita a la central (la misma bandeja que calcula el backend, en su orden:
 * atrasadas, sin ambulancia y no cubiertas); debajo, cada traslado por hora de salida.
 */
export function TrasladosPage() {
  const busqueda = rutaApi.useSearch()
  const navigate = rutaApi.useNavigate()
  const dia = busqueda.dia
  const ahora = useAhora(INTERVALO_RELOJ_MS)
  const [panel, setPanel] = useState<PanelDeTraslado | null>(null)

  const delDia = useQuery(trasladosDelDiaQuery(dia))
  const problemas = useQuery(problemasQuery())

  function moverDia(dias: number) {
    const base = dia ? new Date(`${dia}T12:00:00`) : new Date()
    base.setDate(base.getDate() + dias)
    const siguiente = comoDia(base)
    navigate({ search: { dia: siguiente === comoDia(new Date()) ? undefined : siguiente } })
  }

  return (
    <ConPanelLateral panel={panel ? <PanelDelTraslado panel={panel} onCerrar={() => setPanel(null)} /> : null}>
      <EncabezadoPagina
        titulo="Traslados"
        descripcion="La ambulancia se busca a la hora de salida y se reintenta hasta la última salida posible."
        accion={
          <Link to="/traslados/nuevo" style={{ textDecoration: 'none' }}>
            <BotonPrincipal size="$4" tabIndex={-1}>
              <Button.Text color="$accionSobre">Nuevo traslado por teléfono</Button.Text>
            </BotonPrincipal>
          </Link>
        }
      />

      <Bandeja
        consulta={problemas}
        ahora={ahora}
        onAccion={(fila, tipo) => setPanel({ tipo, fila })}
      />

      <YStack gap={16}>
        <XStack items="center" justify="space-between" gap={12} flexWrap="wrap">
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            Agenda
          </H2>
          <XStack items="center" gap={8}>
            <Button size="$3" variant="outlined" aria-label="Día anterior" icon={<IconoAnterior size={16} />} onPress={() => moverDia(-1)} />
            <Text fontSize={14} fontWeight="500" color="$texto" minW={150} text="center">
              {etiquetaDelDia(dia)}
            </Text>
            <Button size="$3" variant="outlined" aria-label="Día siguiente" icon={<IconoSiguiente size={16} />} onPress={() => moverDia(1)} />
            {dia ? (
              <Button size="$3" chromeless onPress={() => navigate({ search: {} })}>
                <Button.Text color="$texto" textDecorationLine="underline">
                  Hoy
                </Button.Text>
              </Button>
            ) : null}
          </XStack>
        </XStack>

        {delDia.isPending ? (
          <Cargando texto="Cargando la agenda…" />
        ) : delDia.isError ? (
          <ErrorAlCargar error={delDia.error} onReintentar={() => delDia.refetch()} />
        ) : (
          <>
            <Conteos filas={delDia.data} />
            {delDia.data.length === 0 ? (
              <Paragraph color="$textoSecundario" fontSize={14}>
                No hay traslados para este día.
              </Paragraph>
            ) : (
              <YStack render="ol" gap={10} m={0} p={0}>
                {delDia.data.map((fila) => (
                  <ItemDeAgenda key={fila.traslado.id} fila={fila} busqueda={busqueda} />
                ))}
              </YStack>
            )}
          </>
        )}
      </YStack>
    </ConPanelLateral>
  )
}

function etiquetaDelDia(dia: string | undefined) {
  if (!dia) {
    return 'Hoy'
  }
  return new Date(`${dia}T12:00:00`).toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })
}

function Conteos({ filas }: { filas: TrasladoDelPanel[] }) {
  const contar = (estados: string[]) => filas.filter((fila) => estados.includes(fila.traslado.estado)).length
  const conProblema = filas.filter((fila) => fila.problema).length
  return (
    <Rejilla anchoMinimo={180}>
      <Cifra etiqueta="Programados" valor={String(contar(['PROGRAMADO']))} />
      <Cifra etiqueta="En curso" valor={String(contar(['ASIGNADO', 'BUSCANDO_UNIDAD']))} />
      <Cifra etiqueta="Completados" valor={String(contar(['COMPLETADO']))} />
      <Cifra
        etiqueta="Con problema"
        valor={String(conProblema)}
        detalle={conProblema > 0 ? 'Están en la bandeja de arriba' : 'Ninguno'}
        pideDecision={conProblema > 0}
      />
    </Rejilla>
  )
}

type PropsBandeja = {
  consulta: ReturnType<typeof useQuery<TrasladoDelPanel[]>>
  ahora: number
  onAccion: (fila: TrasladoDelPanel, tipo: PanelDeTraslado['tipo']) => void
}

/** Lo que necesita a la central. Solo la primera lleva el botón rojo: es la más urgente según el backend. */
function Bandeja({ consulta, ahora, onAccion }: PropsBandeja) {
  if (consulta.isPending || consulta.isError || consulta.data.length === 0) {
    return consulta.isError ? <ErrorAlCargar error={consulta.error} onReintentar={() => consulta.refetch()} /> : null
  }
  return (
    <YStack render="section" aria-label="Necesitan algo de ti" gap={10}>
      <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
        Necesitan algo de ti
      </H2>
      {consulta.data.map((fila, indice) => {
        const problema = fila.problema!
        const accion = ACCION_DEL_PROBLEMA[problema]
        return (
          <XStack
            key={fila.traslado.id}
            items="center"
            gap={16}
            px={18}
            py={14}
            rounded={12}
            borderWidth={1}
            borderColor="$primario"
            bg="$superficie"
            flexWrap="wrap"
          >
            <YStack flex={1} minW={260} gap={4}>
              <Text fontSize={12} fontWeight="600" color="$primarioTinteTexto">
                {TITULO_DEL_PROBLEMA[problema]}
              </Text>
              <Link to="/traslados/$trasladoId" params={{ trasladoId: fila.traslado.id }} style={{ textDecoration: 'none' }}>
                <Text fontSize={16} fontWeight="600" color="$texto">
                  {`${fila.traslado.pasajero} · sale ${hora(fila.traslado.horaSalidaEstimada)}`}
                </Text>
              </Link>
              <Text fontSize={13} color="$textoSecundario">
                {recorridoDe(fila.traslado)}
              </Text>
              <AvisoDelProblema fila={fila} ahora={ahora} />
            </YStack>
            {indice === 0 ? (
              <BotonPrimario size="$4" onPress={() => onAccion(fila, accion.panel)}>
                <Button.Text color="$primarioTexto">{accion.texto}</Button.Text>
              </BotonPrimario>
            ) : (
              <Button size="$4" variant="outlined" onPress={() => onAccion(fila, accion.panel)}>
                <Button.Text color="$texto">{accion.texto}</Button.Text>
              </Button>
            )}
          </XStack>
        )
      })}
    </YStack>
  )
}

/** Un traslado de la agenda: la hora de salida a la izquierda y la tarjeta, que lleva al detalle. */
function ItemDeAgenda({ fila, busqueda }: { fila: TrasladoDelPanel; busqueda: BusquedaTraslados }) {
  const { traslado } = fila
  const ventana = ventanaDeRecogida(traslado)
  const pasos = pasosDelTraslado(fila)
  return (
    <XStack render="li" gap={16} items="stretch">
      <YStack width={64} shrink={0} pt={14} gap={2}>
        <Text fontFamily="$mono" fontSize={16} color="$texto">
          {hora(traslado.horaSalidaEstimada)}
        </Text>
        <Text fontSize={12} color="$textoSecundario">
          sale
        </Text>
      </YStack>
      <Link
        to="/traslados/$trasladoId"
        params={{ trasladoId: traslado.id }}
        search={busqueda}
        style={{ textDecoration: 'none', color: 'inherit', flex: 1, minWidth: 0 }}
      >
        <YStack
          gap={12}
          px={18}
          py={14}
          rounded={12}
          borderWidth={1}
          borderColor={fila.problema ? '$primario' : '$borde'}
          bg="$superficie"
          hoverStyle={{ borderColor: fila.problema ? '$primario' : '$bordeFuerte' }}
        >
          <XStack justify="space-between" items="flex-start" gap={12} flexWrap="wrap">
            <YStack flex={1} minW={220} gap={2}>
              <Text fontSize={15} fontWeight="600" color="$texto">
                {traslado.pasajero}
              </Text>
              <Text fontSize={13} color="$textoSecundario">
                {comoViaja(traslado)}
              </Text>
              <Text fontSize={13} color="$textoSecundario">
                {recorridoDe(traslado)}
              </Text>
            </YStack>
            <YStack items="flex-end" gap={6}>
              <InsigniaEstadoTraslado estado={traslado.estado} />
              <Text fontSize={13} color="$fueraServicioTexto">
                {fila.placa ? nombreDeAmbulancia(fila.placa) : 'Sin ambulancia todavía'}
              </Text>
            </YStack>
          </XStack>
          {ventana ? (
            <Text fontSize={13} color="$texto">
              {`Recogida prometida: ${ventana}`}
            </Text>
          ) : null}
          {pasos ? <Pasos pasos={pasos} /> : null}
        </YStack>
      </Link>
    </XStack>
  )
}
