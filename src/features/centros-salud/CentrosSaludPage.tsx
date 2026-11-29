import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { mensajeDeError } from '../../shared/api/cliente'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { BotonPrincipal } from '../../shared/ui/botones'
import { VolverAAjustes } from '../ajustes/VolverAAjustes'
import type { CentroSalud } from './api'
import { GuardarCentroPanel } from './GuardarCentroPanel'
import { activarCentroSaludMutation, centrosSaludTodosQuery, desactivarCentroSaludMutation } from './queries'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

/** Qué muestra el panel lateral: el formulario (null es agregar uno nuevo) o la confirmación de una baja o un alta. */
type Panel = { tipo: 'guardar'; centro: CentroSalud | null } | { tipo: 'baja' | 'alta'; centro: CentroSalud }

function enElMapa(centro: CentroSalud) {
  return `https://www.google.com/maps/search/?api=1&query=${centro.latitud},${centro.longitud}`
}

/** PB-24: los destinos a los que se puede llevar a un paciente. No se borran: el historial sigue apuntándolos. */
export function CentrosSaludPage() {
  const centros = useQuery(centrosSaludTodosQuery())
  const [panel, setPanel] = useState<Panel | null>(null)
  const activos = centros.data?.filter((centro) => centro.activo) ?? []
  const paginado = usePaginaLocal(activos, 15)
  const deBaja = centros.data?.filter((centro) => !centro.activo) ?? []

  return (
    <>
      <VolverAAjustes />
      <EncabezadoPagina
        titulo="Centros de salud"
        descripcion="Hospitales, clínicas y postas que el paramédico y el ciudadano eligen como destino."
        accion={
          <BotonPrincipal size="$4" onPress={() => setPanel({ tipo: 'guardar', centro: null })}>
            <Button.Text color="$accionSobre">Agregar centro</Button.Text>
          </BotonPrincipal>
        }
      />

      <ConPanelLateral
        panel={
          panel === null ? null : panel.tipo === 'guardar' ? (
            // La clave rearma el formulario al pasar de un centro a otro.
            <GuardarCentroPanel key={panel.centro?.id ?? 'nuevo'} centro={panel.centro} onCerrar={() => setPanel(null)} />
          ) : (
            <ConfirmarCambio tipo={panel.tipo} centro={panel.centro} onCerrar={() => setPanel(null)} />
          )
        }
      >
        {centros.isPending ? (
          <Cargando texto="Cargando los centros de salud…" />
        ) : centros.isError ? (
          <ErrorAlCargar error={centros.error} onReintentar={() => centros.refetch()} />
        ) : (
          <YStack gap={16}>
            <YStack rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
              {activos.length === 0 ? (
                <Paragraph p={20} fontSize={14} color="$textoSecundario">
                  Todavía no hay centros activos. Agrega el primero para ofrecerlo como destino.
                </Paragraph>
              ) : (
                paginado.visibles.map((centro, indice) => (
                  <XStack
                    key={centro.id}
                    items="center"
                    gap={12}
                    px={20}
                    py={14}
                    flexWrap="wrap"
                    borderTopWidth={indice === 0 ? 0 : 1}
                    borderColor="$borde"
                  >
                    <YStack flexGrow={1} flexBasis={220} minW={0} gap={2}>
                      <Text fontSize={15} fontWeight="600" color="$texto">
                        {centro.nombre}
                      </Text>
                      <Text fontSize={13} lineHeight={18} color="$textoSecundario">
                        {centro.direccion ?? 'Sin dirección cargada'}
                      </Text>
                      <a href={enElMapa(centro)} target="_blank" rel="noreferrer" style={{ color: 'var(--texto)', fontSize: 13 }}>
                        Ver en el mapa
                      </a>
                    </YStack>
                    <XStack gap={8} flexWrap="wrap">
                      <Button size="$3" onPress={() => setPanel({ tipo: 'guardar', centro })}>
                        <Button.Text color="$texto">Corregir</Button.Text>
                      </Button>
                      <Button size="$3" onPress={() => setPanel({ tipo: 'baja', centro })}>
                        <Button.Text color="$texto">Dar de baja</Button.Text>
                      </Button>
                    </XStack>
                  </XStack>
                ))
              )}
            </YStack>
            <Paginacion
              pagina={paginado.pagina}
              totalPaginas={paginado.totalPaginas}
              totalElementos={paginado.totalElementos}
              enEstaPagina={paginado.visibles.length}
              desde={paginado.desde}
              nombre={['centro activo', 'centros activos']}
              onIrA={paginado.irA}
            />

            {deBaja.length > 0 ? (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 500, color: 'var(--texto)' }}>
                  {`Dados de baja (${deBaja.length})`}
                </summary>
                <YStack mt={10} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
                  {deBaja.map((centro, indice) => (
                    <XStack
                      key={centro.id}
                      items="center"
                      gap={12}
                      px={20}
                      py={12}
                      flexWrap="wrap"
                      borderTopWidth={indice === 0 ? 0 : 1}
                      borderColor="$borde"
                    >
                      <YStack flexGrow={1} flexBasis={220} minW={0}>
                        <Text fontSize={14} color="$fueraServicioTexto">
                          {centro.nombre}
                        </Text>
                        <Text fontSize={13} color="$textoSecundario">
                          No se ofrece como destino.
                        </Text>
                      </YStack>
                      <Button size="$3" onPress={() => setPanel({ tipo: 'alta', centro })}>
                        <Button.Text color="$texto">Volver a activar</Button.Text>
                      </Button>
                    </XStack>
                  ))}
                </YStack>
              </details>
            ) : null}
          </YStack>
        )}
      </ConPanelLateral>
    </>
  )
}

function ConfirmarCambio({ tipo, centro, onCerrar }: { tipo: 'baja' | 'alta'; centro: CentroSalud; onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const desactivar = useMutation(desactivarCentroSaludMutation(queryClient))
  const activar = useMutation(activarCentroSaludMutation(queryClient))
  const accion = tipo === 'baja' ? desactivar : activar
  const baja = tipo === 'baja'

  function confirmar() {
    accion.mutate(centro.id, {
      onSuccess: () => {
        toast.show(baja ? 'Centro dado de baja' : 'Centro activado', {
          message: baja ? `${centro.nombre} ya no se ofrece como destino.` : `${centro.nombre} vuelve a ofrecerse como destino.`,
        })
        onCerrar()
      },
      onError: (error) => toast.show('No se pudo completar', { message: mensajeDeError(error) }),
    })
  }

  return (
    <VentanaEmergente titulo={baja ? `Dar de baja ${centro.nombre}` : `Volver a activar ${centro.nombre}`} onCerrar={onCerrar}>
      <YStack gap={4} p={12} rounded={10} bg="$fondo">
        <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
          Qué pasa después
        </Text>
        <Paragraph fontSize={14} lineHeight={21} color="$texto">
          {baja
            ? 'Deja de ofrecerse como destino al paramédico y al ciudadano. Lo que ya se entregó ahí lo sigue mostrando.'
            : 'Vuelve a aparecer como destino para el paramédico y el ciudadano.'}
        </Paragraph>
        {baja ? (
          <Paragraph fontSize={14} lineHeight={21} color="$texto">
            Los traslados ya pedidos hacia este centro no se cambian solos: revisa los de hoy en Traslados.
          </Paragraph>
        ) : null}
      </YStack>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal size="$4" disabled={accion.isPending} icon={accion.isPending ? <Spinner color="$accionSobre" /> : undefined} onPress={confirmar}>
          <Button.Text color="$accionSobre">{baja ? 'Dar de baja' : 'Volver a activar'}</Button.Text>
        </BotonPrincipal>
        <Button size="$4" variant="outlined" disabled={accion.isPending} onPress={onCerrar}>
          <Button.Text color="$texto">Cancelar</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  )
}
