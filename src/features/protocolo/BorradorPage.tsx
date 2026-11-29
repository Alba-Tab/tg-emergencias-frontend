import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useBlocker, useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, H2, Paragraph, Spinner, Text, XStack, YStack, useMedia, useToastController } from 'tamagui'
import { ErrorApi, mensajeDeError } from '../../shared/api/cliente'
import { BotonPrimario, BotonPrincipal, BotonSecundario } from '../../shared/ui/botones'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { ConPanelLateral, PanelLateral } from '../../shared/ui/PanelLateral'
import type { Condicion, Protocolo, TipoDeSuceso } from './api'
import { EditorDeCondicion } from './EditorDeCondicion'
import { EditorDeTipo } from './EditorDeTipo'
import { ComoLoVeElTestigo, Desplegable, ListaDeCambios, ListaDeTipos, TarjetaDeRegla, TextoBotonPrincipal, Volver, type MarcaDeCambio } from './piezas'
import { SinBorrador } from './ProtocoloPage'
import { borradorDeProtocoloQuery, descartarBorradorMutation, guardarBorradorMutation, protocoloVigenteQuery } from './queries'
import { cambiosEntre, codigoDesde, condicionNueva, erroresDelServidor, validarProtocolo } from './reglas'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

type Panel =
  | { clase: 'tipo'; codigo: string | null }
  | { clase: 'condicion'; tipo: string; condicion: Condicion; esNueva: boolean }
  | { clase: 'descartar' }
  | { clase: 'errores'; mensajes: string[] }

/** El borrador del protocolo: lo único que se edita. El vigente no cambia hasta que se publica. */
export function BorradorPage() {
  const vigente = useQuery(protocoloVigenteQuery())
  const borrador = useQuery(borradorDeProtocoloQuery())

  return (
    <>
      {borrador.data && !vigente.isPending && !vigente.isError ? null : <Volver a="/protocolo" texto="Protocolo vigente" />}
      {vigente.isPending || borrador.isPending ? (
        <Cargando texto="Cargando el borrador…" />
      ) : vigente.isError ? (
        <ErrorAlCargar error={vigente.error} onReintentar={() => vigente.refetch()} />
      ) : borrador.isError ? (
        <ErrorAlCargar error={borrador.error} onReintentar={() => borrador.refetch()} />
      ) : borrador.data ? (
        // Al guardar, el servidor devuelve el borrador y el editor sigue con lo que tiene en pantalla.
        <EditorDelBorrador key={borrador.data.id} borrador={borrador.data} vigente={vigente.data} />
      ) : (
        <>
          <EncabezadoPagina titulo="Borrador del protocolo" descripcion="Para cambiar el protocolo se abre un borrador: una copia del vigente que se edita sin tocar nada hasta publicarla." />
          <SinBorrador texto="Abrir uno copia el protocolo vigente. Mientras lo editas, sigue rigiendo el vigente." />
        </>
      )}
    </>
  )
}

function igual(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

function EditorDelBorrador({ borrador, vigente }: { borrador: Protocolo; vigente: Protocolo | null }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const navigate = useNavigate()
  const apilada = useMedia()['max-lg']
  const busqueda = useSearch({ from: '/protegida/protocolo/borrador' })
  const guardar = useMutation(guardarBorradorMutation(queryClient))
  const descartar = useMutation(descartarBorradorMutation(queryClient))

  const [tipos, setTipos] = useState<TipoDeSuceso[]>(borrador.tipos)
  const [guardados, setGuardados] = useState<TipoDeSuceso[]>(borrador.tipos)
  const [elegido, setElegido] = useState<string | null>(busqueda.tipo ?? borrador.tipos[0]?.codigo ?? null)
  const [panel, setPanel] = useState<Panel | null>(() => {
    // Una propuesta del analista llega con el tipo y la regla que hay que revisar.
    const tipo = borrador.tipos.find((uno) => uno.codigo === busqueda.tipo)
    const condicion = tipo?.condiciones.find((una) => una.codigo === busqueda.condicion)
    return tipo && condicion ? { clase: 'condicion', tipo: tipo.codigo, condicion, esNueva: false } : null
  })

  const sinGuardar = !igual(tipos, guardados)
  useBlocker({
    shouldBlockFn: () => sinGuardar && !window.confirm('Hay cambios sin guardar en el borrador. ¿Salir igual y perderlos?'),
    enableBeforeUnload: () => sinGuardar,
  })

  const tipo = tipos.find((uno) => uno.codigo === elegido) ?? tipos[0] ?? null
  const cambios = cambiosEntre(vigente?.tipos ?? null, tipos)
  const quitados = (vigente?.tipos ?? []).filter((previo) => !tipos.some((uno) => uno.codigo === previo.codigo))

  function marcaDelTipo(uno: TipoDeSuceso): MarcaDeCambio | null {
    const previo = vigente?.tipos.find((otro) => otro.codigo === uno.codigo)
    return !previo ? 'Nuevo' : igual(previo, uno) ? null : 'Cambiado'
  }

  function marcaDeCondicion(condicion: Condicion): MarcaDeCambio | null {
    const previo = vigente?.tipos.find((otro) => otro.codigo === tipo?.codigo)?.condiciones.find((una) => una.codigo === condicion.codigo)
    return !previo ? 'Nueva' : igual(previo, condicion) ? null : 'Cambiada'
  }

  function reemplazarTipo(codigo: string, nuevo: TipoDeSuceso) {
    setTipos((actuales) => actuales.map((uno) => (uno.codigo === codigo ? nuevo : uno)))
  }

  function mover<T>(lista: T[], desde: number, hacia: number) {
    const copia = [...lista]
    const [movido] = copia.splice(desde, 1)
    copia.splice(hacia, 0, movido)
    return copia
  }

  function guardarAhora() {
    const errores = validarProtocolo({ nota: borrador.nota, tipos })
    if (errores.length > 0) {
      setPanel({ clase: 'errores', mensajes: errores })
      return
    }
    guardar.mutate(
      { nota: borrador.nota, tipos },
      {
        onSuccess: (guardado) => {
          setGuardados(guardado.tipos)
          setTipos(guardado.tipos)
          toast.show('Borrador guardado', { message: 'El protocolo vigente sigue igual hasta que publiques.' })
        },
        onError: (error) => {
          if (error instanceof ErrorApi && error.status === 404) {
            setPanel({ clase: 'errores', mensajes: ['El borrador ya no existe: alguien lo publicó o lo descartó mientras lo editabas.'] })
            return
          }
          setPanel({
            clase: 'errores',
            mensajes: erroresDelServidor(error instanceof ErrorApi ? error.cuerpo.errores : undefined, mensajeDeError(error), tipos),
          })
        },
      },
    )
  }

  function descargar() {
    const archivo = new Blob([JSON.stringify({ nota: borrador.nota, tipos }, null, 2)], { type: 'application/json' })
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(archivo)
    enlace.download = `protocolo-borrador-v${borrador.version}.json`
    enlace.click()
    URL.revokeObjectURL(enlace.href)
  }

  const contenidoDelPanel = (() => {
    if (!panel) {
      return null
    }
    if (panel.clase === 'errores') {
      return (
        <VentanaEmergente titulo="Hay que corregir algo" descripcion="El borrador no se guardó." onCerrar={() => setPanel(null)}>
          <YStack render="ul" gap={8} m={0} pl={18}>
            {panel.mensajes.map((mensaje) => (
              <Text key={mensaje} render="li" fontSize={14} lineHeight={20} color="$texto">
                {mensaje}
              </Text>
            ))}
          </YStack>
        </VentanaEmergente>
      )
    }
    if (panel.clase === 'descartar') {
      return (
        <VentanaEmergente titulo="Descartar el borrador" onCerrar={() => setPanel(null)}>
          <Paragraph fontSize={14} lineHeight={20} color="$texto">
            Se borra el borrador con todos sus cambios. El protocolo vigente no se toca y nadie nota nada.
          </Paragraph>
          <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
            No se puede deshacer. Si quieres guardar una copia, descárgalo antes como archivo.
          </Paragraph>
          <XStack gap={8} flexWrap="wrap">
            <BotonPrimario
              size="$3"
              disabled={descartar.isPending}
              icon={descartar.isPending ? <Spinner color="$primarioTexto" /> : undefined}
              onPress={() =>
                descartar.mutate(undefined, {
                  onSuccess: () => {
                    // Ya no hay nada que perder: se sale sin preguntar.
                    setGuardados(tipos)
                    toast.show('Borrador descartado')
                    void navigate({ to: '/protocolo', ignoreBlocker: true })
                  },
                  onError: (error) => toast.show('No se pudo descartar', { message: mensajeDeError(error) }),
                })
              }
            >
              <Button.Text color="$primarioTexto">Descartar el borrador</Button.Text>
            </BotonPrimario>
            <Button size="$3" onPress={descargar}>
              <Button.Text color="$texto">Descargar antes</Button.Text>
            </Button>
          </XStack>
        </VentanaEmergente>
      )
    }
    if (panel.clase === 'tipo') {
      const editado = panel.codigo ? (tipos.find((uno) => uno.codigo === panel.codigo) ?? null) : null
      return (
        <PanelLateral titulo={editado ? 'Editar el tipo de suceso' : 'Nuevo tipo de suceso'} onCerrar={() => setPanel(null)}>
          <EditorDeTipo
            key={panel.codigo ?? 'nuevo'}
            tipo={editado}
            codigosOtros={tipos.filter((uno) => uno.codigo !== panel.codigo).map((uno) => uno.codigo)}
            estaVigente={Boolean(vigente?.tipos.some((uno) => uno.codigo === panel.codigo))}
            onAplicar={(nuevo) => {
              if (editado) {
                reemplazarTipo(editado.codigo, nuevo)
              } else {
                setTipos((actuales) => [...actuales, nuevo])
              }
              setElegido(nuevo.codigo)
              setPanel(null)
            }}
            onQuitar={() => {
              setTipos((actuales) => actuales.filter((uno) => uno.codigo !== panel.codigo))
              setElegido(null)
              setPanel(null)
            }}
            onCancelar={() => setPanel(null)}
          />
        </PanelLateral>
      )
    }
    return null
  })()

  // Una regla se edita en una pantalla propia: tiene cinco pasos y la vista previa, y en un panel quedaba apretada.
  // Es la misma ruta, así no se pierde lo que se lleva cambiado en el borrador.
  const duenio = panel?.clase === 'condicion' ? tipos.find((uno) => uno.codigo === panel.tipo) : undefined
  if (panel?.clase === 'condicion' && duenio) {
    const original = panel.condicion.codigo
    return (
      <PantallaDeRegla
        titulo={panel.esNueva ? 'Nueva regla' : 'Editar la regla'}
        descripcion={`${duenio.nombre}. Se aplica al borrador; nada cambia hasta guardar y publicar.`}
        onVolver={() => setPanel(null)}
      >
        <EditorDeCondicion
          key={`${panel.tipo}-${original}`}
          condicion={panel.condicion}
          esNueva={panel.esNueva}
          codigosHermanos={duenio.condiciones.filter((una) => una.codigo !== original).map((una) => una.codigo)}
          onAplicar={(condicion) => {
            reemplazarTipo(duenio.codigo, {
              ...duenio,
              condiciones: panel.esNueva
                ? [...duenio.condiciones, condicion]
                : duenio.condiciones.map((una) => (una.codigo === original ? condicion : una)),
            })
            setPanel(null)
          }}
          onQuitar={() => {
            reemplazarTipo(duenio.codigo, { ...duenio, condiciones: duenio.condiciones.filter((una) => una.codigo !== original) })
            setPanel(null)
          }}
          onCancelar={() => setPanel(null)}
        />
      </PantallaDeRegla>
    )
  }

  return (
    <>
      <Volver a="/protocolo" texto="Protocolo vigente" />
      <ConPanelLateral panel={contenidoDelPanel}>
        <EncabezadoPagina
          titulo={`Borrador de la versión ${borrador.version}`}
          descripcion="Lo que cambies aquí no afecta a nadie hasta que publiques. Hay un solo borrador a la vez."
          accion={
            // Guardar queda a mano mientras se edita más abajo: el encabezado se pega arriba al scrollear.
            <XStack gap={12} items="center" flexWrap="wrap" maxW="100%">
              <XStack gap={8} items="center" role="status">
                <XStack width={8} height={8} rounded={999} bg={sinGuardar ? '$enAtencion' : '$disponible'} />
                <Text fontSize={14} fontWeight={sinGuardar ? '600' : '400'} color="$texto">
                  {sinGuardar ? 'Hay cambios sin guardar' : 'Todo guardado'}
                </Text>
              </XStack>
              <BotonPrincipal size="$4" disabled={!sinGuardar || guardar.isPending} opacity={!sinGuardar ? 0.5 : 1} icon={guardar.isPending ? <Spinner color="$superficie" /> : undefined} onPress={guardarAhora}>
                <TextoBotonPrincipal>Guardar borrador</TextoBotonPrincipal>
              </BotonPrincipal>
              <BotonSecundario size="$4" disabled={sinGuardar} opacity={sinGuardar ? 0.5 : 1} onPress={() => void navigate({ to: '/protocolo/publicar' })}>
                <Button.Text color="$texto">Revisar y publicar</Button.Text>
              </BotonSecundario>
            </XStack>
          }
        />

        <YStack gap={12} p={16} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
          <Paragraph fontSize={12} lineHeight={17} color="$textoSecundario">
            {sinGuardar
              ? 'Guarda antes de publicar. Guardar reemplaza todo el borrador: si otra persona lo guardó mientras tanto, queda lo último que se guarda.'
              : 'Guardar reemplaza todo el borrador: si otra persona lo guardó mientras tanto, queda lo último que se guarda.'}
          </Paragraph>
          <XStack gap={8} flexWrap="wrap">
            <Button size="$3" onPress={() => void navigate({ to: '/protocolo/archivo' })}>
              <Button.Text color="$texto">Cargar desde archivo</Button.Text>
            </Button>
            <Button size="$3" onPress={descargar}>
              <Button.Text color="$texto">Descargar como archivo</Button.Text>
            </Button>
            <Button size="$3" onPress={() => setPanel({ clase: 'descartar' })}>
              <Button.Text color="$texto">Descartar borrador</Button.Text>
            </Button>
          </XStack>
        </YStack>

        <YStack gap={8} p={16} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
          <Text fontSize={14} fontWeight="600" color="$texto">
            {vigente
              ? cambios.length === 0
                ? 'Igual a la versión vigente'
                : `${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'} respecto de la versión ${vigente.version}`
              : 'Todavía no hay una versión publicada: todo es nuevo'}
          </Text>
          {cambios.length > 0 ? (
            <Desplegable titulo="Ver la lista">
              <ListaDeCambios cambios={cambios} />
            </Desplegable>
          ) : null}
        </YStack>

        <XStack gap={24} flexWrap="wrap" items="flex-start">
          {/* Los tipos y lo que ve el testigo juntos y fijos mientras se recorren las reglas de la derecha. */}
          <YStack
            flexGrow={1}
            flexBasis={270}
            flexShrink={1}
            minW={0}
            maxW={apilada ? '100%' : 360}
            gap={8}
            position={apilada ? 'relative' : 'sticky'}
            t={apilada ? undefined : 112}
            overflowY={apilada ? undefined : 'auto'}
            style={apilada ? undefined : { maxHeight: 'calc(100cqh - 144px)' }}
          >
            <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
              Tipos de suceso
            </H2>
            <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
              El orden es el de la app. Usa las flechas para moverlos.
            </Paragraph>
            <ListaDeTipos
              tipos={tipos}
              elegido={tipo?.codigo ?? null}
              onElegir={setElegido}
              marcaDe={marcaDelTipo}
              extra={(uno, indice) => (
                <XStack gap={2}>
                  <Button size="$3" width={36} px={0} aria-label={`Subir ${uno.nombre}`} disabled={indice === 0} onPress={() => setTipos((actuales) => mover(actuales, indice, indice - 1))}>
                    <Button.Text color="$texto">↑</Button.Text>
                  </Button>
                  <Button
                    size="$3"
                    width={36}
                    px={0}
                    aria-label={`Bajar ${uno.nombre}`}
                    disabled={indice === tipos.length - 1}
                    onPress={() => setTipos((actuales) => mover(actuales, indice, indice + 1))}
                  >
                    <Button.Text color="$texto">↓</Button.Text>
                  </Button>
                </XStack>
              )}
            />
            <BotonSecundario size="$3" self="flex-start" onPress={() => setPanel({ clase: 'tipo', codigo: null })}>
              <Button.Text color="$texto">Agregar tipo de suceso</Button.Text>
            </BotonSecundario>
            {quitados.length > 0 ? (
              <YStack gap={6} pt={12} mt={4} borderTopWidth={1} borderColor="$borde">
                <Text fontSize={12} fontWeight="500" color="$textoSecundario">
                  Quitados en este borrador
                </Text>
                {quitados.map((quitado) => (
                  <XStack key={quitado.codigo} gap={8} items="center" justify="space-between">
                    <Text flex={1} minW={0} fontSize={13} color="$fueraServicioTexto" textDecorationLine="line-through">
                      {quitado.nombre}
                    </Text>
                    <Button size="$2" onPress={() => setTipos((actuales) => [...actuales, quitado])}>
                      <Button.Text color="$texto">Deshacer</Button.Text>
                    </Button>
                  </XStack>
                ))}
              </YStack>
            ) : null}
            {tipo ? (
              <YStack pt={8}>
                <ComoLoVeElTestigo tipo={tipo} />
              </YStack>
            ) : null}
          </YStack>

          <YStack flexGrow={3} flexShrink={1} flexBasis={380} minW={0} gap={12}>
            {tipo ? (
              <>
                <XStack gap={8} items="center" flexWrap="wrap">
                  <YStack flex={1} minW={200}>
                    <H2 color="$texto" fontSize={18} lineHeight={26} fontWeight="600">
                      {tipo.nombre}
                    </H2>
                    <Text fontSize={13} color="$textoSecundario">
                      {`${tipo.condiciones.length} ${tipo.condiciones.length === 1 ? 'regla' : 'reglas'} · ${tipo.condiciones.filter((una) => una.pregunta).length} preguntas a quien avisa`}
                    </Text>
                  </YStack>
                  <BotonSecundario size="$3" onPress={() => setPanel({ clase: 'tipo', codigo: tipo.codigo })}>
                    <Button.Text color="$texto">Editar tipo</Button.Text>
                  </BotonSecundario>
                  <BotonSecundario
                    size="$3"
                    onPress={() =>
                      setPanel({
                        clase: 'condicion',
                        tipo: tipo.codigo,
                        condicion: condicionNueva(codigoDesde('regla', tipo.condiciones.map((una) => una.codigo))),
                        esNueva: true,
                      })
                    }
                  >
                    <Button.Text color="$texto">Agregar regla</Button.Text>
                  </BotonSecundario>
                </XStack>
                {tipo.condiciones.length === 0 ? (
                  <Paragraph fontSize={14} color="$textoSecundario">
                    Sin reglas: a este tipo siempre va una ambulancia y no se le pregunta nada a quien avisa.
                  </Paragraph>
                ) : (
                  tipo.condiciones.map((condicion, indice) => (
                    <TarjetaDeRegla
                      key={condicion.codigo}
                      condicion={condicion}
                      marca={marcaDeCondicion(condicion)}
                      acciones={
                        <>
                          <Button size="$3" onPress={() => setPanel({ clase: 'condicion', tipo: tipo.codigo, condicion, esNueva: false })}>
                            <Button.Text color="$texto">Editar</Button.Text>
                          </Button>
                          <Button
                            size="$3"
                            width={36}
                            px={0}
                            aria-label="Subir la regla"
                            disabled={indice === 0}
                            onPress={() => reemplazarTipo(tipo.codigo, { ...tipo, condiciones: mover(tipo.condiciones, indice, indice - 1) })}
                          >
                            <Button.Text color="$texto">↑</Button.Text>
                          </Button>
                          <Button
                            size="$3"
                            width={36}
                            px={0}
                            aria-label="Bajar la regla"
                            disabled={indice === tipo.condiciones.length - 1}
                            onPress={() => reemplazarTipo(tipo.codigo, { ...tipo, condiciones: mover(tipo.condiciones, indice, indice + 1) })}
                          >
                            <Button.Text color="$texto">↓</Button.Text>
                          </Button>
                        </>
                      }
                    />
                  ))
                )}
              </>
            ) : (
              <Paragraph fontSize={14} color="$textoSecundario">
                El borrador no tiene tipos de suceso. Agrega al menos uno para poder publicarlo.
              </Paragraph>
            )}
          </YStack>
        </XStack>
      </ConPanelLateral>
    </>
  )
}

/** Una pantalla dentro del borrador, con su vuelta atrás y el encabezado de siempre. Arranca arriba de todo. */
function PantallaDeRegla({ titulo, descripcion, onVolver, children }: { titulo: string; descripcion: string; onVolver: () => void; children: ReactNode }) {
  const arriba = useRef<HTMLElement | null>(null)
  useEffect(() => {
    arriba.current?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <>
      <XStack ref={(nodo: unknown) => void (arriba.current = nodo as HTMLElement | null)}>
        <Button size="$3" chromeless px={0} onPress={onVolver}>
          <Button.Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            ← Volver al borrador
          </Button.Text>
        </Button>
      </XStack>
      <EncabezadoPagina titulo={titulo} descripcion={descripcion} />
      {children}
    </>
  )
}
