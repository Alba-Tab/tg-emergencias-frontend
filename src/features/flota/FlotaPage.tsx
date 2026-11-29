import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Button, Text, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Rejilla } from '../../shared/ui/Rejilla'
import { Segmentado } from '../../shared/ui/Segmentado'
import type { Paramedico } from '../personal/api'
import { paramedicosQuery } from '../personal/queries'
import { TEXTO_TIPO_UNIDAD, type Ambulancia } from './api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { DetalleDeAmbulancia, type AccionDeAmbulancia } from './DetalleDeAmbulancia'
import { EstadoAmbulancia } from './EstadoAmbulancia'
import { FormularioAmbulancia } from './FormularioAmbulancia'
import { PanelConfirmacion } from './PanelConfirmacion'
import { PestanasDeRecursos } from './PestanasDeRecursos'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'
import {
  activarAmbulanciaMutation,
  ambulanciasQuery,
  desactivarAmbulanciaMutation,
  marcarFueraDeServicioMutation,
  reactivarAmbulanciaMutation,
} from './queries'

type Filtro = 'todas' | 'disponibles' | 'atendiendo' | 'paradas' | 'sinTurno' | 'baja'

const FILTROS: { valor: Filtro; etiqueta: string; cumple: (a: Ambulancia) => boolean }[] = [
  { valor: 'todas', etiqueta: 'Todas', cumple: () => true },
  { valor: 'disponibles', etiqueta: 'Disponibles', cumple: (a) => a.activa && a.estado === 'DISPONIBLE' },
  { valor: 'atendiendo', etiqueta: 'En atención', cumple: (a) => a.activa && a.estado === 'EN_ATENCION' },
  { valor: 'sinTurno', etiqueta: 'Sin turno', cumple: (a) => a.activa && a.estado === 'SIN_TURNO' },
  { valor: 'paradas', etiqueta: 'Fuera de servicio', cumple: (a) => a.activa && a.estado === 'FUERA_DE_SERVICIO' },
  { valor: 'baja', etiqueta: 'Dadas de baja', cumple: (a) => !a.activa },
]

type Panel =
  | { tipo: 'agregar' }
  | { tipo: 'ver'; id: number }
  | { tipo: 'editar'; id: number }
  | { tipo: 'confirmar'; id: number; accion: AccionDeAmbulancia }

/** Lo que dice cada confirmación: qué se hace y qué pasa después, antes de hacerlo. */
function textosDe(accion: AccionDeAmbulancia, nombre: string) {
  switch (accion) {
    case 'fuera':
      return {
        titulo: `¿Marcar fuera de servicio la ${nombre}?`,
        descripcion: 'Deja de recibir emergencias y traslados hasta que vuelva a servicio.',
        despues: ['La puedes volver a servicio desde aquí, o su tripulación desde la app.'],
        confirmar: 'Marcar fuera de servicio',
        exito: 'Ambulancia fuera de servicio',
        peligro: false,
      }
    case 'servicio':
      return {
        titulo: `¿Volver a servicio la ${nombre}?`,
        descripcion: 'Vuelve a la operación.',
        despues: ['Queda disponible si hay alguien de turno adentro; si no, queda sin turno hasta que alguien lo abra.'],
        confirmar: 'Volver a servicio',
        exito: 'Ambulancia de vuelta en servicio',
        peligro: false,
      }
    case 'baja':
      return {
        titulo: `¿Dar de baja la ${nombre}?`,
        descripcion: 'Deja de ofrecerse para la operación. Sus asignaciones y atenciones se conservan.',
        despues: ['La placa queda reservada: no se puede usar para otra ambulancia.', 'Se puede volver a activar más adelante.'],
        confirmar: 'Dar de baja',
        exito: 'Ambulancia dada de baja',
        peligro: true,
      }
    case 'alta':
      return {
        titulo: `¿Volver a activar la ${nombre}?`,
        descripcion: 'Vuelve a ofrecerse para la operación.',
        despues: ['Vuelve con el mismo estado que tenía cuando se la dio de baja.'],
        confirmar: 'Volver a activar',
        exito: 'Ambulancia activada',
        peligro: false,
      }
  }
}

/** PB-01: las ambulancias de la central en tarjetas, con su detalle y sus acciones al costado. Sin borrado: baja lógica. */
export function FlotaPage() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const ambulancias = useQuery(ambulanciasQuery())
  const paramedicos = useQuery(paramedicosQuery())
  const mutaciones = {
    fuera: useMutation(marcarFueraDeServicioMutation(queryClient)),
    servicio: useMutation(reactivarAmbulanciaMutation(queryClient)),
    baja: useMutation(desactivarAmbulanciaMutation(queryClient)),
    alta: useMutation(activarAmbulanciaMutation(queryClient)),
  }
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [panel, setPanel] = useState<Panel | null>(null)

  const lista = ambulancias.data ?? []
  const elegida = panel && panel.tipo !== 'agregar' ? lista.find((a) => a.id === panel.id) : undefined
  const tripulacionDe = (id: number): Paramedico[] =>
    (paramedicos.data ?? []).filter((p) => p.activo && p.asignacionVigente?.ambulanciaId === id)

  function contenidoDelPanel(): ReactNode {
    if (!panel) {
      return null
    }
    if (panel.tipo === 'agregar') {
      return <FormularioAmbulancia onListo={(nueva) => setPanel({ tipo: 'ver', id: nueva.id })} onCerrar={() => setPanel(null)} />
    }
    if (!elegida) {
      return null
    }
    const volver = () => setPanel({ tipo: 'ver', id: elegida.id })
    // La confirmación es una ventana emergente: el detalle de la ambulancia queda atrás.
    const detalle = (
      <DetalleDeAmbulancia
        ambulancia={elegida}
        tripulacion={tripulacionDe(elegida.id)}
        onEditar={() => setPanel({ tipo: 'editar', id: elegida.id })}
        onAccion={(accion) => setPanel({ tipo: 'confirmar', id: elegida.id, accion })}
        onCerrar={() => setPanel(null)}
      />
    )
    if (panel.tipo === 'editar') {
      return <FormularioAmbulancia key={elegida.id} ambulancia={elegida} onListo={volver} onCerrar={volver} />
    }
    if (panel.tipo === 'confirmar') {
      const textos = textosDe(panel.accion, nombreDeAmbulancia(elegida.placa))
      const mutacion = mutaciones[panel.accion]
      return (
        <>
          {detalle}
          <PanelConfirmacion
            titulo={textos.titulo}
            descripcion={textos.descripcion}
            despues={textos.despues}
            textoConfirmar={textos.confirmar}
            peligro={textos.peligro}
            pendiente={mutacion.isPending}
            onVolver={volver}
            onConfirmar={() =>
              mutacion.mutate(elegida.id, {
                onSuccess: () => {
                  toast.show(textos.exito, { message: nombreDeAmbulancia(elegida.placa) })
                  volver()
                },
                onError: (error) => toast.show('No se pudo completar', { message: mensajeDeError(error) }),
              })
            }
          />
        </>
      )
    }
    return detalle
  }

  const visibles = lista.filter(FILTROS.find((f) => f.valor === filtro)!.cumple)
  const paginado = usePaginaLocal(visibles, 12, filtro)

  return (
    <ConPanelLateral panel={contenidoDelPanel()}>
      <EncabezadoPagina
        titulo="Ambulancias y personal"
        descripcion="Qué ambulancias pueden salir y quién va en cada una."
        accion={
          <BotonPrincipal size="$4" onPress={() => setPanel({ tipo: 'agregar' })}>
            <Button.Text color="$accionSobre">Agregar ambulancia</Button.Text>
          </BotonPrincipal>
        }
      />
      <PestanasDeRecursos actual="/flota" />

      {ambulancias.isPending ? (
        <Cargando texto="Cargando las ambulancias…" />
      ) : ambulancias.isError ? (
        <ErrorAlCargar error={ambulancias.error} onReintentar={() => ambulancias.refetch()} />
      ) : (
        <YStack gap={16}>
          <Segmentado
            etiqueta="Filtrar ambulancias"
            valor={filtro}
            onCambiar={setFiltro}
            opciones={FILTROS.map((f) => ({ valor: f.valor, etiqueta: `${f.etiqueta} (${lista.filter(f.cumple).length})` }))}
          />
          {visibles.length === 0 ? (
            <Text fontSize={14} color="$textoSecundario">
              {lista.length === 0 ? 'Todavía no hay ambulancias registradas.' : 'Ninguna ambulancia en este grupo.'}
            </Text>
          ) : (
            <Rejilla>
              {paginado.visibles.map((ambulancia) => (
                <TarjetaDeAmbulancia
                  key={ambulancia.id}
                  ambulancia={ambulancia}
                  tripulacion={tripulacionDe(ambulancia.id)}
                  elegida={panel !== null && panel.tipo !== 'agregar' && panel.id === ambulancia.id}
                  onAbrir={() => setPanel({ tipo: 'ver', id: ambulancia.id })}
                />
              ))}
            </Rejilla>
          )}
          <Paginacion
            pagina={paginado.pagina}
            totalPaginas={paginado.totalPaginas}
            totalElementos={paginado.totalElementos}
            enEstaPagina={paginado.visibles.length}
            desde={paginado.desde}
            nombre={['ambulancia', 'ambulancias']}
            onIrA={paginado.irA}
          />
        </YStack>
      )}
    </ConPanelLateral>
  )
}

function TarjetaDeAmbulancia({
  ambulancia,
  tripulacion,
  elegida,
  onAbrir,
}: {
  ambulancia: Ambulancia
  tripulacion: Paramedico[]
  elegida: boolean
  onAbrir: () => void
}) {
  const deTurno = tripulacion.filter((p) => p.enTurno)
  return (
    <YStack
      render="button"
      aria-label={`Ver ${nombreDeAmbulancia(ambulancia.placa)}`}
      aria-pressed={elegida}
      onPress={onAbrir}
      cursor="pointer"
      minW={0}
      gap={12}
      px={18}
      py={16}
      rounded={12}
      borderWidth={1}
      borderColor={elegida ? '$accion' : '$borde'}
      bg={ambulancia.activa ? '$superficie' : '$fondo'}
      opacity={ambulancia.activa ? 1 : 0.7}
      hoverStyle={{ borderColor: elegida ? '$accion' : '$bordeFuerte' }}
      focusVisibleStyle={{ outlineWidth: 2, outlineStyle: 'solid', outlineColor: '$texto' }}
      style={{ textAlign: 'left', font: 'inherit' }}
    >
      <YStack gap={2}>
        <Text fontSize={15} fontWeight="600" color="$texto">
          Ambulancia{' '}
          <Text fontFamily="$mono" fontSize={15} fontWeight="500" color="$texto">
            {ambulancia.placa}
          </Text>
        </Text>
        <Text fontSize={13} lineHeight={18} color="$textoSecundario">
          {TEXTO_TIPO_UNIDAD[ambulancia.tipoUnidad]}
        </Text>
      </YStack>
      <XStack gap={8} flexWrap="wrap">
        <EstadoAmbulancia estado={ambulancia.estado} />
        {ambulancia.activa ? null : <Insignia tono="contorno">Dada de baja</Insignia>}
      </XStack>
      <YStack gap={2} pt={10} borderTopWidth={1} borderColor="$borde">
        <Text fontSize={13} lineHeight={18} color="$texto">
          {deTurno.length > 0 ? deTurno.map((p) => p.nombreCompleto).join(' y ') : 'Nadie de turno'}
        </Text>
        <Text fontSize={12} lineHeight={16} color="$textoSecundario">
          {tripulacion.length === 0
            ? 'Sin tripulación asignada'
            : `${tripulacion.length} ${tripulacion.length === 1 ? 'asignado' : 'asignados'} · ${deTurno.length} de turno`}
        </Text>
      </YStack>
    </YStack>
  )
}
