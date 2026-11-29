import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Button, Text, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { Segmentado } from '../../shared/ui/Segmentado'
import { FilaTabla, Tabla, TablaVacia, type ColumnaTabla } from '../../shared/ui/Tabla'
import { AsignarAmbulancia } from '../asignaciones/AsignarAmbulancia'
import { quitarDeLaUnidadMutation } from '../asignaciones/queries'
import { BotonPrincipal, BotonSecundario } from '../../shared/ui/botones'
import { Insignia } from '../../shared/ui/Insignia'
import { PanelConfirmacion } from '../flota/PanelConfirmacion'
import { PestanasDeRecursos } from '../flota/PestanasDeRecursos'
import { ambulanciasQuery } from '../flota/queries'
import type { Paramedico } from './api'
import { CodigoDeActivacion } from './CodigoDeActivacion'
import { DetalleDeParamedico, type AccionDeParamedico } from './DetalleDeParamedico'
import { EstadoDeLaApp } from './EstadoDeLaApp'
import { FormularioParamedico } from './FormularioParamedico'
import { activarParamedicoMutation, cerrarTurnoMutation, desactivarParamedicoMutation, paramedicosQuery } from './queries'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'

type Filtro = 'todos' | 'deTurno' | 'sinAmbulancia' | 'sinApp' | 'baja'

const FILTROS: { valor: Filtro; etiqueta: string; cumple: (p: Paramedico) => boolean }[] = [
  { valor: 'todos', etiqueta: 'Todos', cumple: () => true },
  { valor: 'deTurno', etiqueta: 'De turno', cumple: (p) => p.activo && p.enTurno },
  { valor: 'sinAmbulancia', etiqueta: 'Sin ambulancia', cumple: (p) => p.activo && !p.asignacionVigente },
  { valor: 'sinApp', etiqueta: 'No pueden entrar a su app', cumple: (p) => p.activo && (!p.activado || p.bloqueado) },
  { valor: 'baja', etiqueta: 'Dados de baja', cumple: (p) => !p.activo },
]

const COLUMNAS: ColumnaTabla[] = [
  { titulo: 'Nombre', anchoMinimo: 180 },
  { titulo: 'Celular', ancho: 130 },
  { titulo: 'Ambulancia', anchoMinimo: 170 },
  { titulo: 'Turno', ancho: 150 },
  { titulo: 'App', ancho: 130 },
  { titulo: '', ancho: 72, alinearDerecha: true },
]

type Confirmable = 'cerrarTurno' | 'quitar' | 'baja' | 'alta'

type Panel =
  | { tipo: 'agregar' }
  | { tipo: 'ver'; id: number }
  | { tipo: 'accion'; id: number; accion: AccionDeParamedico }

function textosDe(accion: Confirmable, p: Paramedico) {
  const ambulancia = p.asignacionVigente ? nombreDeAmbulancia(p.asignacionVigente.placa) : 'su ambulancia'
  switch (accion) {
    case 'cerrarTurno':
      return {
        titulo: `¿Cerrarle el turno a ${p.nombreCompleto}?`,
        descripcion: 'Para quien se fue sin cerrarlo desde su app: si no, su ambulancia sigue figurando con él adentro.',
        despues: [
          'Deja de recibir avisos.',
          `Si era el único de turno, la ${ambulancia} queda sin turno.`,
          'Para volver a trabajar, abre turno otra vez desde su app.',
        ],
        confirmar: 'Cerrar el turno',
        exito: 'Turno cerrado',
        peligro: false,
      }
    case 'quitar':
      return {
        titulo: `¿Quitar a ${p.nombreCompleto} de la ${ambulancia}?`,
        descripcion: 'Se queda sin ambulancia.',
        despues: ['Sin ambulancia no puede abrir turno ni recibir avisos hasta que se le asigne otra.'],
        confirmar: 'Quitar de la ambulancia',
        exito: 'Paramédico sin ambulancia',
        peligro: false,
      }
    case 'baja':
      return {
        titulo: `¿Dar de baja a ${p.nombreCompleto}?`,
        descripcion: 'No puede entrar a su app ni abrir turno.',
        despues: ['Su ambulancia asignada y su historial se conservan.', 'Se lo puede volver a dar de alta más adelante.'],
        confirmar: 'Dar de baja',
        exito: 'Paramédico dado de baja',
        peligro: true,
      }
    case 'alta':
      return {
        titulo: `¿Volver a dar de alta a ${p.nombreCompleto}?`,
        descripcion: 'Vuelve a poder entrar a su app y a abrir turno.',
        despues: ['Si otro paramédico activo tomó su celular mientras estuvo de baja, no se va a poder: corrige el número primero.'],
        confirmar: 'Dar de alta',
        exito: 'Paramédico dado de alta',
        peligro: false,
      }
  }
}

/** PB-01: el personal, la ambulancia de cada uno y si puede entrar a su app. Sin borrado: baja lógica. */
export function PersonalPage() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const paramedicos = useQuery(paramedicosQuery())
  const ambulancias = useQuery(ambulanciasQuery())
  const mutaciones = {
    cerrarTurno: useMutation(cerrarTurnoMutation(queryClient)),
    quitar: useMutation(quitarDeLaUnidadMutation(queryClient)),
    baja: useMutation(desactivarParamedicoMutation(queryClient)),
    alta: useMutation(activarParamedicoMutation(queryClient)),
  }
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [panel, setPanel] = useState<Panel | null>(null)

  const lista = paramedicos.data ?? []
  const elegido = panel && panel.tipo !== 'agregar' ? lista.find((p) => p.id === panel.id) : undefined

  function contenidoDelPanel(): ReactNode {
    if (!panel) {
      return null
    }
    if (panel.tipo === 'agregar') {
      return <FormularioParamedico onListo={(nuevo) => setPanel({ tipo: 'ver', id: nuevo.id })} onCerrar={() => setPanel(null)} />
    }
    if (!elegido) {
      return null
    }
    const volver = () => setPanel({ tipo: 'ver', id: elegido.id })
    // Las confirmaciones y el código son ventanas emergentes: el detalle del paramédico queda atrás.
    const ambulancia = ambulancias.data?.find((a) => a.id === elegido.asignacionVigente?.ambulanciaId)
    const detalle = (
      <DetalleDeParamedico
        paramedico={elegido}
        ambulanciaAtendiendo={ambulancia?.estado === 'EN_ATENCION'}
        onAccion={(accion) => setPanel({ tipo: 'accion', id: elegido.id, accion })}
        onCerrar={() => setPanel(null)}
      />
    )
    if (panel.tipo === 'ver') {
      return detalle
    }
    switch (panel.accion) {
      case 'editar':
        return <FormularioParamedico key={elegido.id} paramedico={elegido} onListo={volver} onCerrar={volver} />
      case 'asignar':
        return <AsignarAmbulancia paramedico={elegido} onListo={volver} onCerrar={volver} />
      case 'codigo':
        return (
          <>
            {detalle}
            <CodigoDeActivacion paramedico={elegido} onCerrar={volver} />
          </>
        )
      default: {
        const accion = panel.accion
        const textos = textosDe(accion, elegido)
        const mutacion = mutaciones[accion]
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
                mutacion.mutate(elegido.id, {
                  onSuccess: () => {
                    toast.show(textos.exito, { message: elegido.nombreCompleto })
                    volver()
                  },
                  onError: (error) => toast.show('No se pudo completar', { message: mensajeDeError(error) }),
                })
              }
            />
          </>
        )
      }
    }
  }

  const visibles = lista.filter(FILTROS.find((f) => f.valor === filtro)!.cumple)
  const paginado = usePaginaLocal(visibles, 10, filtro)

  return (
    <ConPanelLateral panel={contenidoDelPanel()}>
      <EncabezadoPagina
        titulo="Ambulancias y personal"
        descripcion="Quién está de turno, en qué ambulancia y si puede entrar a su app."
        accion={
          <BotonPrincipal size="$4" onPress={() => setPanel({ tipo: 'agregar' })}>
            <Button.Text color="$accionSobre">Agregar paramédico</Button.Text>
          </BotonPrincipal>
        }
      />
      <PestanasDeRecursos actual="/personal" />

      {paramedicos.isPending ? (
        <Cargando texto="Cargando el personal…" />
      ) : paramedicos.isError ? (
        <ErrorAlCargar error={paramedicos.error} onReintentar={() => paramedicos.refetch()} />
      ) : (
        <>
          <Segmentado
            etiqueta="Filtrar personal"
            valor={filtro}
            onCambiar={setFiltro}
            opciones={FILTROS.map((f) => ({ valor: f.valor, etiqueta: `${f.etiqueta} (${lista.filter(f.cumple).length})` }))}
          />
          <Tabla columnas={COLUMNAS}>
            {visibles.length === 0 ? (
              <TablaVacia>{lista.length === 0 ? 'Todavía no hay paramédicos registrados.' : 'Nadie en este grupo.'}</TablaVacia>
            ) : (
              paginado.visibles.map((p) => (
                <FilaTabla key={p.id} columnas={COLUMNAS} atenuada={!p.activo}>
                  <Text fontSize={14} fontWeight="500" color={p.activo ? '$texto' : '$textoSecundario'}>
                    {p.nombreCompleto}
                  </Text>
                  <Text fontFamily="$mono" fontSize={13} color="$texto">
                    {p.telefono}
                  </Text>
                  <Text fontSize={14} color={p.asignacionVigente ? '$texto' : '$textoSecundario'}>
                    {p.asignacionVigente ? nombreDeAmbulancia(p.asignacionVigente.placa) : 'Sin ambulancia'}
                  </Text>
                  <Insignia tono={p.enTurno ? 'verde' : 'gris'} conPunto>
                    {p.enTurno ? 'De turno' : 'Fuera de turno'}
                  </Insignia>
                  <EstadoDeLaApp paramedico={p} />
                  <BotonSecundario size="$3" aria-label={`Ver a ${p.nombreCompleto}`} onPress={() => setPanel({ tipo: 'ver', id: p.id })}>
                    <Button.Text color="$accionTexto">Ver</Button.Text>
                  </BotonSecundario>
                </FilaTabla>
              ))
            )}
          </Tabla>
          <Paginacion
            pagina={paginado.pagina}
            totalPaginas={paginado.totalPaginas}
            totalElementos={paginado.totalElementos}
            enEstaPagina={paginado.visibles.length}
            desde={paginado.desde}
            nombre={['paramédico', 'paramédicos']}
            onIrA={paginado.irA}
          />
        </>
      )}
    </ConPanelLateral>
  )
}
