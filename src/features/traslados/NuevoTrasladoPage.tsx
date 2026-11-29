import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { Button, H2, Input, Label, Paragraph, Spinner, Text, TextArea, XStack, YStack, useToastController } from 'tamagui'
import { z } from 'zod'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { fechaHora, hora } from '../../shared/formato/fechas'
import { BotonPrimario } from '../../shared/ui/botones'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { MensajeDeCampo } from '../../shared/ui/EstadosDeCarga'
import { IconoAnterior, IconoCheck } from '../../shared/ui/iconos'
import { OpcionElegible } from '../../shared/ui/OpcionElegible'
import { SelectorDePunto } from '../../shared/ui/SelectorDePunto'
import { centrosSaludQuery } from '../centros-salud/queries'
import { TEXTO_TIPO_UNIDAD } from '../flota/api'
import type { Movilidad, RegistrarTrasladoCentral, TrasladoDelPanel } from './api'
import { Aviso } from './PanelesDeTraslado'
import { registrarTrasladoCentralMutation } from './queries'
import {
  motivoDelTipo,
  TEXTO_ESTADO_TRASLADO,
  TEXTO_MOVILIDAD,
  tipoSugerido,
  TIPOS_DE_TRASLADO,
  ventanaDeRecogida,
  type TipoDeTraslado,
} from './textos'

const MOVILIDADES = ['CAMINA_CON_AYUDA', 'SILLA_DE_RUEDAS', 'CAMILLA'] as const

const punto = z.object({ lat: z.number(), lng: z.number() }).nullable()

// Las mismas reglas que el backend: destino del catálogo o un punto (DESTINO_REQUERIDO), y quien recibe va con su
// teléfono o no va (exigirContactoCompleto).
const esquema = z
  .object({
    pasajeroNombre: z.string().trim().min(1, 'Escribe quién viaja.').max(255, 'El nombre es demasiado largo.'),
    pasajeroTelefono: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 -]{6,28}$/, 'Escribe un teléfono válido para devolver la llamada.'),
    movilidad: z.enum(MOVILIDADES, { message: 'Elige cómo se moviliza.' }),
    oxigeno: z.boolean(),
    equipo: z.boolean(),
    aislamiento: z.boolean(),
    pesoAproximado: z.string().trim().regex(/^([1-9]\d{0,2})?$/, 'En kilos, solo números.'),
    acompanantes: z.number().int().min(0).max(20),
    observaciones: z.string().trim().max(2000, 'Las observaciones son demasiado largas.'),
    origen: punto,
    origenReferencia: z.string().trim().max(255, 'La referencia es demasiado larga.'),
    contactoNombre: z.string().trim().max(255, 'El nombre es demasiado largo.'),
    contactoTelefono: z.string().trim().max(30, 'El teléfono es demasiado largo.'),
    destinoModo: z.enum(['CENTRO', 'OTRO']),
    centroSaludDestinoId: z.number().nullable(),
    destinoPunto: punto,
    destinoDetalle: z.string().trim().max(255, 'El detalle es demasiado largo.'),
    conCita: z.boolean(),
    horaCita: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.origen === null) {
      ctx.addIssue({ code: 'custom', path: ['origen'], message: 'Marca en el mapa dónde se lo busca.' })
    }
    if (v.destinoModo === 'CENTRO' && v.centroSaludDestinoId === null) {
      ctx.addIssue({ code: 'custom', path: ['centroSaludDestinoId'], message: 'Elige el centro al que va.' })
    }
    if (v.destinoModo === 'OTRO' && v.destinoPunto === null) {
      ctx.addIssue({ code: 'custom', path: ['destinoPunto'], message: 'Marca en el mapa adónde va.' })
    }
    if (Boolean(v.contactoNombre.trim()) !== Boolean(v.contactoTelefono.trim())) {
      ctx.addIssue({
        code: 'custom',
        path: ['contactoTelefono'],
        message: 'Pon el nombre y el teléfono de quien lo recibe, o deja los dos vacíos.',
      })
    }
    if (v.conCita) {
      const cita = new Date(v.horaCita).getTime()
      if (!v.horaCita || Number.isNaN(cita)) {
        ctx.addIssue({ code: 'custom', path: ['horaCita'], message: 'Elige la fecha y la hora de la cita.' })
      } else if (cita <= Date.now()) {
        ctx.addIssue({ code: 'custom', path: ['horaCita'], message: 'Esa hora ya pasó.' })
      }
    }
  })

type Valores = Omit<z.input<typeof esquema>, 'movilidad'> & { movilidad: Movilidad | '' }
type Campo = keyof Valores

const VACIO: Valores = {
  pasajeroNombre: '',
  pasajeroTelefono: '',
  movilidad: '',
  oxigeno: false,
  equipo: false,
  aislamiento: false,
  pesoAproximado: '',
  acompanantes: 0,
  observaciones: '',
  origen: null,
  origenReferencia: '',
  contactoNombre: '',
  contactoTelefono: '',
  destinoModo: 'CENTRO',
  centroSaludDestinoId: null,
  destinoPunto: null,
  destinoDetalle: '',
  conCita: false,
  horaCita: '',
}

const PASOS: { titulo: string; campos: Campo[] }[] = [
  { titulo: 'Quién viaja', campos: ['pasajeroNombre', 'pasajeroTelefono'] },
  {
    titulo: 'Cómo viaja',
    campos: ['movilidad', 'oxigeno', 'equipo', 'aislamiento', 'acompanantes', 'pesoAproximado', 'observaciones'],
  },
  {
    titulo: 'Recorrido',
    campos: ['origen', 'origenReferencia', 'contactoNombre', 'contactoTelefono', 'centroSaludDestinoId', 'destinoPunto', 'destinoDetalle'],
  },
  { titulo: 'Cuándo', campos: ['conCita', 'horaCita'] },
  { titulo: 'Revisar', campos: [] },
]

type Errores = Partial<Record<Campo, string>>

/** Los errores de los campos pedidos, con el primer mensaje de cada uno. Vacío si están bien. */
function erroresDe(valores: Valores, campos: Campo[]): Errores {
  const resultado = esquema.safeParse(valores)
  if (resultado.success) {
    return {}
  }
  const errores: Errores = {}
  for (const problema of resultado.error.issues) {
    const campo = problema.path[0] as Campo
    if (campos.includes(campo) && !errores[campo]) {
      errores[campo] = problema.message
    }
  }
  return errores
}

/** El tipo que se manda: el elegido si alcanza; si no, el sugerido. Null deja que el backend use el sugerido. */
function tipoElegido(valores: Valores, elegido: TipoDeTraslado | null): TipoDeTraslado {
  const sugerido = tipoSugerido(valores.movilidad, valores.oxigeno, valores.equipo)
  return elegido && TIPOS_DE_TRASLADO.indexOf(elegido) >= TIPOS_DE_TRASLADO.indexOf(sugerido) ? elegido : sugerido
}

function comoPedido(v: Valores, tipo: TipoDeTraslado, confirmarDuplicado: boolean): RegistrarTrasladoCentral {
  const otroLugar = v.destinoModo === 'OTRO'
  const sugerido = tipoSugerido(v.movilidad, v.oxigeno, v.equipo)
  return {
    pasajeroNombre: v.pasajeroNombre.trim(),
    pasajeroTelefono: v.pasajeroTelefono.trim(),
    confirmarDuplicado,
    pedido: {
      movilidad: v.movilidad as Movilidad,
      oxigeno: v.oxigeno,
      equipo: v.equipo,
      aislamiento: v.aislamiento,
      pesoAproximado: v.pesoAproximado ? Number(v.pesoAproximado) : null,
      acompanantes: v.acompanantes,
      observaciones: v.observaciones.trim() || null,
      tipoUnidad: tipo === sugerido ? null : tipo,
      origenLatitud: v.origen!.lat,
      origenLongitud: v.origen!.lng,
      origenReferencia: v.origenReferencia.trim() || null,
      contactoNombre: v.contactoNombre.trim() || null,
      contactoTelefono: v.contactoTelefono.trim() || null,
      centroSaludDestinoId: otroLugar ? null : v.centroSaludDestinoId,
      destinoLatitud: otroLugar ? v.destinoPunto!.lat : null,
      destinoLongitud: otroLugar ? v.destinoPunto!.lng : null,
      destinoDetalle: v.destinoDetalle.trim() || null,
      horaCita: v.conCita ? new Date(v.horaCita).toISOString() : null,
    },
  }
}

/** Lo que respondió el backend al registrar, si no salió bien: decide qué se le muestra a la persona. */
type Rechazo = { tipo: 'duplicado' | 'hora' | 'otro'; mensaje: string }

/**
 * PB-26: un traslado pedido por teléfono, en cinco pasos cortos en vez de un formulario largo. Pide lo mismo que la
 * app más quién viaja. Los horarios (salida, ventana de recogida, última salida) los calcula el backend al registrar.
 */
export function NuevoTrasladoPage() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const registrar = useMutation(registrarTrasladoCentralMutation(queryClient))
  const centros = useQuery(centrosSaludQuery())
  const [valores, setValores] = useState<Valores>(VACIO)
  const [paso, setPaso] = useState(0)
  const [errores, setErrores] = useState<Errores>({})
  const [tipoPedido, setTipoPedido] = useState<TipoDeTraslado | null>(null)
  const [rechazo, setRechazo] = useState<Rechazo | null>(null)
  const [registrado, setRegistrado] = useState<TrasladoDelPanel | null>(null)

  function cambiar<C extends Campo>(campo: C, valor: Valores[C]) {
    setValores((actuales) => ({ ...actuales, [campo]: valor }))
    setErrores((actuales) => ({ ...actuales, [campo]: undefined }))
    // Cualquier cambio deja vieja la respuesta del backend: se vuelve a preguntar al registrar.
    setRechazo(null)
  }

  function seguir() {
    const delPaso = erroresDe(valores, PASOS[paso].campos)
    setErrores(delPaso)
    if (Object.keys(delPaso).length === 0) {
      setPaso(paso + 1)
    }
  }

  function irA(destino: number) {
    setErrores({})
    setPaso(destino)
  }

  function enviar(confirmarDuplicado: boolean) {
    const todos = erroresDe(valores, PASOS.flatMap((p) => p.campos))
    if (Object.keys(todos).length > 0) {
      setErrores(todos)
      setPaso(PASOS.findIndex((p) => p.campos.some((campo) => todos[campo])))
      return
    }
    setRechazo(null)
    registrar.mutate(comoPedido(valores, tipoElegido(valores, tipoPedido), confirmarDuplicado), {
      onSuccess: (fila) => {
        toast.show('Traslado registrado', { message: `Quedó ${TEXTO_ESTADO_TRASLADO[fila.traslado.estado].toLowerCase()} en la agenda.` })
        setRegistrado(fila)
      },
      onError: (error) => {
        const codigo = codigoDeError(error)
        const mensaje = mensajeDeError(error)
        if (codigo === 'DESTINO_REQUERIDO') {
          setErrores({ centroSaludDestinoId: mensaje })
          setPaso(2)
          return
        }
        setRechazo({
          tipo: codigo === 'TRASLADO_POSIBLE_DUPLICADO' ? 'duplicado' : codigo === 'HORA_INALCANZABLE' ? 'hora' : 'otro',
          mensaje,
        })
      },
    })
  }

  function cargarOtro() {
    setValores(VACIO)
    setTipoPedido(null)
    setRechazo(null)
    setRegistrado(null)
    setErrores({})
    setPaso(0)
  }

  if (registrado) {
    return <Registrado fila={registrado} onCargarOtro={cargarOtro} />
  }

  return (
    <>
      <Link to="/traslados" style={{ textDecoration: 'none', alignSelf: 'flex-start' }}>
        <XStack items="center" gap={6}>
          <IconoAnterior size={16} color="var(--textoSecundario)" />
          <Text fontSize={13} fontWeight="500" color="$textoSecundario">
            Traslados
          </Text>
        </XStack>
      </Link>
      <EncabezadoPagina
        titulo="Nuevo traslado por teléfono"
        descripcion="Entra a la misma agenda y a la misma búsqueda de ambulancia que los pedidos de la app. Queda registrado que lo cargaste tú."
      />

      <IndicadorDePasos actual={paso} onIr={irA} />

      <XStack gap={20} flexWrap="wrap" items="flex-start">
        <YStack flexGrow={999} flexShrink={1} flexBasis={480} minW={0} gap={20} p={24} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
          <H2 color="$texto" fontSize={18} lineHeight={24} fontWeight="600">
            {`${paso + 1}. ${PASOS[paso].titulo}`}
          </H2>

          {paso === 0 ? <PasoQuienViaja valores={valores} errores={errores} cambiar={cambiar} /> : null}
          {paso === 1 ? <PasoComoViaja valores={valores} errores={errores} cambiar={cambiar} /> : null}
          {paso === 2 ? (
            <PasoRecorrido valores={valores} errores={errores} cambiar={cambiar} centros={centros.data ?? null} cargandoCentros={centros.isPending} />
          ) : null}
          {paso === 3 ? <PasoCuando valores={valores} errores={errores} cambiar={cambiar} /> : null}
          {paso === 4 ? (
            <PasoRevisar
              valores={valores}
              nombreDelCentro={centros.data?.find((c) => c.id === valores.centroSaludDestinoId)?.nombre ?? null}
              tipo={tipoElegido(valores, tipoPedido)}
              onElegirTipo={setTipoPedido}
              onIr={irA}
            />
          ) : null}

          {rechazo ? (
            <YStack gap={10}>
              <Aviso tono="rojo">{rechazo.mensaje}</Aviso>
              {rechazo.tipo === 'duplicado' ? (
                <Paragraph fontSize={13} lineHeight={19} color="$textoSecundario">
                  Ese teléfono ya tiene un traslado vigente ese mismo día. Si de verdad es otro viaje, regístralo igual.
                </Paragraph>
              ) : null}
            </YStack>
          ) : null}

          <XStack gap={8} flexWrap="wrap" items="center">
            {paso === PASOS.length - 1 ? (
              rechazo?.tipo === 'duplicado' ? (
                <>
                  <BotonPrimario size="$4" disabled={registrar.isPending} onPress={() => enviar(true)}>
                    <Button.Text color="$primarioTexto">Es otro viaje, registrar igual</Button.Text>
                  </BotonPrimario>
                  <Link to="/traslados" style={{ textDecoration: 'none' }}>
                    <Button size="$4" variant="outlined" tabIndex={-1}>
                      <Button.Text color="$texto">Ver la agenda</Button.Text>
                    </Button>
                  </Link>
                </>
              ) : (
                <BotonPrimario
                  size="$4"
                  disabled={registrar.isPending}
                  icon={registrar.isPending ? <Spinner size="small" color="$primarioTexto" /> : undefined}
                  onPress={() => enviar(false)}
                >
                  <Button.Text color="$primarioTexto">Registrar traslado</Button.Text>
                </BotonPrimario>
              )
            ) : (
              <Button size="$4" bg="$texto" borderColor="$texto" hoverStyle={{ bg: '$fueraServicioTexto' }} onPress={seguir}>
                <Button.Text color="$superficie">Seguir</Button.Text>
              </Button>
            )}
            {rechazo?.tipo === 'hora' ? (
              <Button size="$4" variant="outlined" onPress={() => irA(3)}>
                <Button.Text color="$texto">Cambiar la hora</Button.Text>
              </Button>
            ) : null}
            {paso > 0 ? (
              <Button size="$4" variant="outlined" disabled={registrar.isPending} onPress={() => irA(paso - 1)}>
                <Button.Text color="$texto">Volver</Button.Text>
              </Button>
            ) : null}
          </XStack>
        </YStack>

        <Resumen valores={valores} nombreDelCentro={centros.data?.find((c) => c.id === valores.centroSaludDestinoId)?.nombre ?? null} />
      </XStack>
    </>
  )
}

function IndicadorDePasos({ actual, onIr }: { actual: number; onIr: (paso: number) => void }) {
  return (
    <XStack render="ol" aria-label="Pasos" gap={8} m={0} p={0} flexWrap="wrap">
      {PASOS.map((p, indice) => {
        const hecho = indice < actual
        const esActual = indice === actual
        return (
          <XStack
            key={p.titulo}
            render="li"
            flexGrow={1}
            flexBasis={140}
            aria-current={esActual ? 'step' : undefined}
            items="center"
            gap={8}
            px={12}
            py={10}
            rounded={10}
            borderWidth={1}
            borderColor={esActual ? '$texto' : '$borde'}
            bg="$superficie"
            cursor={hecho ? 'pointer' : 'default'}
            onPress={hecho ? () => onIr(indice) : undefined}
          >
            <XStack width={22} height={22} rounded={999} items="center" justify="center" bg={hecho || esActual ? '$texto' : '$fueraServicioTinte'}>
              {hecho ? (
                <IconoCheck size={13} color="var(--superficie)" />
              ) : (
                <Text fontSize={12} fontWeight="600" color={esActual ? '$superficie' : '$fueraServicioTexto'}>
                  {indice + 1}
                </Text>
              )}
            </XStack>
            <Text fontSize={13} fontWeight={esActual ? '600' : '500'} color={esActual ? '$texto' : '$fueraServicioTexto'}>
              {p.titulo}
            </Text>
          </XStack>
        )
      })}
    </XStack>
  )
}

type PropsPaso = {
  valores: Valores
  errores: Errores
  cambiar: <C extends Campo>(campo: C, valor: Valores[C]) => void
}

function PasoQuienViaja({ valores, errores, cambiar }: PropsPaso) {
  return (
    <XStack gap={16} flexWrap="wrap">
      <CampoDeTexto id="pasajero-nombre" etiqueta="Nombre del paciente" error={errores.pasajeroNombre}>
        <Input
          id="pasajero-nombre"
          size="$4"
          autoFocus
          value={valores.pasajeroNombre}
          onChange={(e) => cambiar('pasajeroNombre', e.currentTarget.value)}
          borderColor={errores.pasajeroNombre ? '$primario' : '$bordeFuerte'}
        />
      </CampoDeTexto>
      <CampoDeTexto
        id="pasajero-telefono"
        etiqueta="Teléfono para devolver la llamada"
        ayuda="Con este número se revisa que no sea un pedido repetido."
        error={errores.pasajeroTelefono}
      >
        <Input
          id="pasajero-telefono"
          size="$4"
          fontFamily="$mono"
          inputMode="tel"
          placeholder="Ej.: 71234567"
          value={valores.pasajeroTelefono}
          onChange={(e) => cambiar('pasajeroTelefono', e.currentTarget.value)}
          borderColor={errores.pasajeroTelefono ? '$primario' : '$bordeFuerte'}
        />
      </CampoDeTexto>
    </XStack>
  )
}

function PasoComoViaja({ valores, errores, cambiar }: PropsPaso) {
  return (
    <YStack gap={20}>
      <YStack gap={8}>
        <Etiqueta>Cómo se moviliza</Etiqueta>
        <XStack role="radiogroup" aria-label="Cómo se moviliza" gap={8} flexWrap="wrap">
          {MOVILIDADES.map((movilidad) => (
            <YStack key={movilidad} flexGrow={1} flexBasis={150}>
              <OpcionElegible
                titulo={TEXTO_MOVILIDAD[movilidad]}
                elegida={valores.movilidad === movilidad}
                onElegir={() => cambiar('movilidad', movilidad)}
              />
            </YStack>
          ))}
        </XStack>
        <MensajeDeCampo texto={errores.movilidad ?? null} />
      </YStack>

      <YStack gap={8}>
        <Etiqueta>Necesita</Etiqueta>
        <XStack gap={8} flexWrap="wrap">
          <Casilla texto="Oxígeno" marcada={valores.oxigeno} onCambiar={(v) => cambiar('oxigeno', v)} />
          <Casilla texto="Vía, sonda o monitoreo" marcada={valores.equipo} onCambiar={(v) => cambiar('equipo', v)} />
          <Casilla texto="Aislamiento" marcada={valores.aislamiento} onCambiar={(v) => cambiar('aislamiento', v)} />
        </XStack>
      </YStack>

      <YStack gap={8}>
        <Etiqueta>Acompañantes</Etiqueta>
        <XStack items="center" gap={12}>
          <Button
            size="$3"
            variant="outlined"
            aria-label="Uno menos"
            disabled={valores.acompanantes === 0}
            onPress={() => cambiar('acompanantes', Math.max(0, valores.acompanantes - 1))}
          >
            −
          </Button>
          <Text fontFamily="$mono" fontSize={16} minW={24} text="center" aria-live="polite">
            {valores.acompanantes}
          </Text>
          <Button
            size="$3"
            variant="outlined"
            aria-label="Uno más"
            disabled={valores.acompanantes >= 20}
            onPress={() => cambiar('acompanantes', valores.acompanantes + 1)}
          >
            +
          </Button>
        </XStack>
      </YStack>

      <XStack gap={16} flexWrap="wrap">
        <CampoDeTexto id="peso" etiqueta="Peso aproximado en kg" opcional error={errores.pesoAproximado}>
          <Input
            id="peso"
            size="$4"
            inputMode="numeric"
            value={valores.pesoAproximado}
            onChange={(e) => cambiar('pesoAproximado', e.currentTarget.value)}
            borderColor={errores.pesoAproximado ? '$primario' : '$bordeFuerte'}
          />
        </CampoDeTexto>
      </XStack>

      <CampoDeTexto id="observaciones" etiqueta="Observaciones" opcional error={errores.observaciones}>
        <TextArea
          id="observaciones"
          size="$4"
          rows={2}
          placeholder="Ej.: vive en un segundo piso sin ascensor"
          value={valores.observaciones}
          onChangeText={(texto: string) => cambiar('observaciones', texto)}
          borderColor={errores.observaciones ? '$primario' : '$bordeFuerte'}
        />
      </CampoDeTexto>
    </YStack>
  )
}

type PropsRecorrido = PropsPaso & {
  centros: { id: number; nombre: string; direccion: string | null }[] | null
  cargandoCentros: boolean
}

function PasoRecorrido({ valores, errores, cambiar, centros, cargandoCentros }: PropsRecorrido) {
  const [buscar, setBuscar] = useState('')
  const filtro = buscar.trim().toLowerCase()
  const visibles = (centros ?? []).filter((centro) => !filtro || centro.nombre.toLowerCase().includes(filtro))

  return (
    <YStack gap={24}>
      <YStack gap={12}>
        <Subtitulo>Dónde se lo busca</Subtitulo>
        <YStack gap={6}>
          <SelectorDePunto punto={valores.origen} onElegir={(p) => cambiar('origen', p)} titulo="Dónde se lo busca" />
          <Paragraph fontSize={12} lineHeight={16} color="$textoSecundario">
            Toca el mapa para marcar el punto. Es obligatorio.
          </Paragraph>
          <MensajeDeCampo texto={errores.origen ?? null} />
        </YStack>
        <CampoDeTexto id="referencia" etiqueta="Referencia" opcional error={errores.origenReferencia}>
          <Input
            id="referencia"
            size="$4"
            placeholder="Ej.: casa verde frente a la farmacia, timbre 2"
            value={valores.origenReferencia}
            onChange={(e) => cambiar('origenReferencia', e.currentTarget.value)}
          />
        </CampoDeTexto>
        <XStack gap={16} flexWrap="wrap">
          <CampoDeTexto id="contacto-nombre" etiqueta="Quién recibe a la ambulancia" opcional error={errores.contactoNombre}>
            <Input
              id="contacto-nombre"
              size="$4"
              value={valores.contactoNombre}
              onChange={(e) => cambiar('contactoNombre', e.currentTarget.value)}
            />
          </CampoDeTexto>
          <CampoDeTexto id="contacto-telefono" etiqueta="Su teléfono" opcional error={errores.contactoTelefono}>
            <Input
              id="contacto-telefono"
              size="$4"
              fontFamily="$mono"
              inputMode="tel"
              value={valores.contactoTelefono}
              onChange={(e) => cambiar('contactoTelefono', e.currentTarget.value)}
              borderColor={errores.contactoTelefono ? '$primario' : '$bordeFuerte'}
            />
          </CampoDeTexto>
        </XStack>
        <Paragraph fontSize={12} lineHeight={16} color="$textoSecundario">
          Los dos o ninguno. Si los dejas vacíos, la tripulación llama al teléfono del paso 1.
        </Paragraph>
      </YStack>

      <YStack gap={12}>
        <Subtitulo>Adónde va</Subtitulo>
        <XStack role="radiogroup" aria-label="Tipo de destino" gap={8} flexWrap="wrap">
          <YStack flexGrow={1} flexBasis={180}>
            <OpcionElegible
              titulo="Un centro de salud"
              detalle="De la lista de la central."
              elegida={valores.destinoModo === 'CENTRO'}
              onElegir={() => cambiar('destinoModo', 'CENTRO')}
            />
          </YStack>
          <YStack flexGrow={1} flexBasis={180}>
            <OpcionElegible
              titulo="Otro lugar"
              detalle="Se marca en el mapa."
              elegida={valores.destinoModo === 'OTRO'}
              onElegir={() => cambiar('destinoModo', 'OTRO')}
            />
          </YStack>
        </XStack>

        {valores.destinoModo === 'CENTRO' ? (
          <YStack gap={8}>
            <Label htmlFor="buscar-centro" color="$texto" fontSize={13} fontWeight="500">
              Buscar el centro
            </Label>
            <Input id="buscar-centro" size="$4" placeholder="Ej.: Clínicas" value={buscar} onChange={(e) => setBuscar(e.currentTarget.value)} />
            {cargandoCentros ? (
              <Paragraph fontSize={13} color="$textoSecundario">
                Cargando los centros de salud…
              </Paragraph>
            ) : (
              <YStack role="radiogroup" aria-label="Centro de destino" gap={6} maxH={260} overflow="scroll">
                {visibles.length === 0 ? (
                  <Paragraph fontSize={13} color="$textoSecundario">
                    Ningún centro coincide. Si no está en la lista, elige «Otro lugar».
                  </Paragraph>
                ) : (
                  visibles.map((centro) => (
                    <OpcionElegible
                      key={centro.id}
                      titulo={centro.nombre}
                      detalle={centro.direccion}
                      elegida={valores.centroSaludDestinoId === centro.id}
                      onElegir={() => cambiar('centroSaludDestinoId', centro.id)}
                    />
                  ))
                )}
              </YStack>
            )}
            <MensajeDeCampo texto={errores.centroSaludDestinoId ?? null} />
          </YStack>
        ) : (
          <YStack gap={6}>
            <SelectorDePunto punto={valores.destinoPunto} onElegir={(p) => cambiar('destinoPunto', p)} titulo="Adónde va" />
            <MensajeDeCampo texto={errores.destinoPunto ?? null} />
          </YStack>
        )}

        <CampoDeTexto id="destino-detalle" etiqueta="Área o servicio" opcional error={errores.destinoDetalle}>
          <Input
            id="destino-detalle"
            size="$4"
            placeholder="Ej.: Hemodiálisis, planta baja"
            value={valores.destinoDetalle}
            onChange={(e) => cambiar('destinoDetalle', e.currentTarget.value)}
          />
        </CampoDeTexto>
      </YStack>
    </YStack>
  )
}

function PasoCuando({ valores, errores, cambiar }: PropsPaso) {
  return (
    <YStack gap={16}>
      <XStack role="radiogroup" aria-label="Cuándo" gap={8} flexWrap="wrap">
        <YStack flexGrow={1} flexBasis={200}>
          <OpcionElegible
            titulo="Lo antes posible"
            detalle="La búsqueda de ambulancia empieza en cuanto lo registres."
            elegida={!valores.conCita}
            onElegir={() => cambiar('conCita', false)}
          />
        </YStack>
        <YStack flexGrow={1} flexBasis={200}>
          <OpcionElegible
            titulo="Tiene una cita"
            detalle="La ambulancia sale con tiempo para llegar a esa hora."
            elegida={valores.conCita}
            onElegir={() => cambiar('conCita', true)}
          />
        </YStack>
      </XStack>
      {valores.conCita ? (
        <CampoDeTexto id="hora-cita" etiqueta="Fecha y hora de la cita" error={errores.horaCita}>
          <input
            id="hora-cita"
            type="datetime-local"
            value={valores.horaCita}
            onChange={(e) => cambiar('horaCita', e.currentTarget.value)}
            style={{
              height: 44,
              padding: '0 12px',
              borderRadius: 8,
              border: `1px solid ${errores.horaCita ? 'var(--primario)' : 'var(--bordeFuerte)'}`,
              background: 'var(--superficie)',
              color: 'var(--texto)',
              font: 'inherit',
              fontSize: 14,
            }}
          />
        </CampoDeTexto>
      ) : null}
      <Paragraph fontSize={13} lineHeight={19} color="$textoSecundario">
        La hora de salida, la ventana de recogida que se le promete a la familia y la última salida posible las calcula
        el sistema con el recorrido. Las ves al registrar.
      </Paragraph>
    </YStack>
  )
}

type PropsRevisar = {
  valores: Valores
  nombreDelCentro: string | null
  tipo: TipoDeTraslado
  onElegirTipo: (tipo: TipoDeTraslado) => void
  onIr: (paso: number) => void
}

function PasoRevisar({ valores, nombreDelCentro, tipo, onElegirTipo, onIr }: PropsRevisar) {
  const sugerido = tipoSugerido(valores.movilidad, valores.oxigeno, valores.equipo)
  return (
    <YStack gap={16}>
      <Grupo titulo="Quién viaja" onCambiar={() => onIr(0)}>
        {`${valores.pasajeroNombre} · ${valores.pasajeroTelefono}`}
      </Grupo>
      <Grupo titulo="Cómo viaja" onCambiar={() => onIr(1)}>
        {textoComoViaja(valores)}
      </Grupo>
      <Grupo titulo="Recorrido" onCambiar={() => onIr(2)}>
        {`${valores.origenReferencia.trim() || 'Punto marcado en el mapa'} → ${
          valores.destinoModo === 'CENTRO' ? (nombreDelCentro ?? 'Centro elegido') : 'Punto marcado en el mapa'
        }${valores.destinoDetalle.trim() ? ` (${valores.destinoDetalle.trim()})` : ''}`}
      </Grupo>
      <Grupo titulo="Cuándo" onCambiar={() => onIr(3)}>
        {valores.conCita && valores.horaCita ? `Cita: ${fechaHora(new Date(valores.horaCita).toISOString())}` : 'Lo antes posible'}
      </Grupo>

      <YStack gap={10} p={16} rounded={12} bg="$fondo">
        <Text fontSize={14} fontWeight="600" color="$texto">
          Ambulancia que hace falta
        </Text>
        <Paragraph fontSize={13} lineHeight={19} color="$textoSecundario">
          {`${motivoDelTipo(valores.movilidad, valores.oxigeno, valores.equipo)} Se puede pedir una mejor, nunca una menor.`}
        </Paragraph>
        <YStack role="radiogroup" aria-label="Tipo de ambulancia" gap={6}>
          {TIPOS_DE_TRASLADO.map((opcion) =>
            TIPOS_DE_TRASLADO.indexOf(opcion) < TIPOS_DE_TRASLADO.indexOf(sugerido) ? (
              <XStack key={opcion} px={12} py={10} rounded={10} borderWidth={1} borderColor="$borde" opacity={0.7}>
                <Text fontSize={13} color="$fueraServicioTexto">
                  {`${TEXTO_TIPO_UNIDAD[opcion]} · no alcanza para lo que necesita`}
                </Text>
              </XStack>
            ) : (
              <OpcionElegible
                key={opcion}
                titulo={opcion === sugerido ? `${TEXTO_TIPO_UNIDAD[opcion]} (sugerida)` : TEXTO_TIPO_UNIDAD[opcion]}
                elegida={tipo === opcion}
                onElegir={() => onElegirTipo(opcion)}
              />
            ),
          )}
        </YStack>
      </YStack>
    </YStack>
  )
}

function textoComoViaja(valores: Valores) {
  return [
    valores.movilidad ? TEXTO_MOVILIDAD[valores.movilidad] : null,
    valores.oxigeno ? 'oxígeno' : null,
    valores.equipo ? 'vía, sonda o monitoreo' : null,
    valores.aislamiento ? 'aislamiento' : null,
    valores.acompanantes > 0 ? `${valores.acompanantes} ${valores.acompanantes === 1 ? 'acompañante' : 'acompañantes'}` : null,
    valores.pesoAproximado ? `${valores.pesoAproximado} kg` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Lo que se lleva cargado, al costado. Se actualiza mientras se escribe. */
function Resumen({ valores, nombreDelCentro }: { valores: Valores; nombreDelCentro: string | null }) {
  const filas: [string, string][] = [
    ['Paciente', valores.pasajeroNombre.trim() || '—'],
    ['Teléfono', valores.pasajeroTelefono.trim() || '—'],
    ['Cómo viaja', textoComoViaja(valores) || '—'],
    ['Origen', valores.origen ? valores.origenReferencia.trim() || 'Marcado en el mapa' : '—'],
    [
      'Destino',
      valores.destinoModo === 'CENTRO' ? (nombreDelCentro ?? '—') : valores.destinoPunto ? 'Marcado en el mapa' : '—',
    ],
    ['Cuándo', valores.conCita ? (valores.horaCita ? fechaHora(new Date(valores.horaCita).toISOString()) : '—') : 'Lo antes posible'],
  ]
  return (
    <YStack
      render="aside"
      aria-label="Resumen del pedido"
      flexGrow={1}
      flexShrink={1}
      flexBasis={280}
      minW={0}
      gap={10}
      p={20}
      rounded={12}
      borderWidth={1}
      borderColor="$borde"
      bg="$superficie"
    >
      <Text fontSize={14} fontWeight="600" color="$texto">
        Lo que llevas cargado
      </Text>
      {filas.map(([etiqueta, valor]) => (
        <YStack key={etiqueta} gap={2}>
          <Text fontSize={12} color="$textoSecundario">
            {etiqueta}
          </Text>
          <Text fontSize={14} color="$texto">
            {valor}
          </Text>
        </YStack>
      ))}
    </YStack>
  )
}

/** Lo que devolvió el backend al registrar: los horarios que calculó y en qué quedó. */
function Registrado({ fila, onCargarOtro }: { fila: TrasladoDelPanel; onCargarOtro: () => void }) {
  const { traslado } = fila
  const ventana = ventanaDeRecogida(traslado)
  return (
    <YStack gap={20} maxW={640}>
      <EncabezadoPagina titulo="Traslado registrado" descripcion={`${traslado.pasajero} quedó en la agenda.`} />
      <YStack gap={10} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
        <Dato etiqueta="Estado" valor={TEXTO_ESTADO_TRASLADO[traslado.estado]} />
        <Dato etiqueta="Ambulancia" valor={TEXTO_TIPO_UNIDAD[traslado.tipoUnidad]} />
        <Dato etiqueta="Salida estimada" valor={hora(traslado.horaSalidaEstimada)} />
        {ventana ? <Dato etiqueta="Recogida prometida" valor={ventana} /> : null}
        <Dato etiqueta="Última salida posible" valor={hora(traslado.horaLimiteSalida)} />
      </YStack>
      <Paragraph fontSize={14} lineHeight={20} color="$textoSecundario">
        {traslado.estado === 'BUSCANDO_UNIDAD'
          ? 'Ya pasó la hora de salida, así que la búsqueda de ambulancia empezó ahora.'
          : 'La búsqueda de ambulancia empieza a la hora de salida. Dile a la familia la ventana de recogida.'}
      </Paragraph>
      <XStack gap={8} flexWrap="wrap">
        <Link to="/traslados/$trasladoId" params={{ trasladoId: traslado.id }} style={{ textDecoration: 'none' }}>
          <Button size="$4" bg="$texto" borderColor="$texto" tabIndex={-1}>
            <Button.Text color="$superficie">Ver el traslado</Button.Text>
          </Button>
        </Link>
        <Button size="$4" variant="outlined" onPress={onCargarOtro}>
          <Button.Text color="$texto">Cargar otro</Button.Text>
        </Button>
      </XStack>
    </YStack>
  )
}

function Grupo({ titulo, onCambiar, children }: { titulo: string; onCambiar: () => void; children: ReactNode }) {
  return (
    <XStack justify="space-between" items="flex-start" gap={12} pb={12} borderBottomWidth={1} borderColor="$borde">
      <YStack flex={1} minW={0} gap={2}>
        <Text fontSize={12} color="$textoSecundario">
          {titulo}
        </Text>
        <Text fontSize={14} color="$texto">
          {children}
        </Text>
      </YStack>
      <Button size="$3" chromeless onPress={onCambiar}>
        <Button.Text color="$texto" textDecorationLine="underline">
          Cambiar
        </Button.Text>
      </Button>
    </XStack>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <XStack gap={12} flexWrap="wrap">
      <Text fontSize={13} color="$textoSecundario" width={170}>
        {etiqueta}
      </Text>
      <Text fontSize={14} color="$texto" flex={1} minW={160}>
        {valor}
      </Text>
    </XStack>
  )
}

function Subtitulo({ children }: { children: ReactNode }) {
  return (
    <Text fontSize={15} fontWeight="600" color="$texto">
      {children}
    </Text>
  )
}

function Etiqueta({ children }: { children: ReactNode }) {
  return (
    <Text color="$texto" fontSize={13} fontWeight="500">
      {children}
    </Text>
  )
}

type PropsCampo = { id: string; etiqueta: string; opcional?: boolean; ayuda?: string; error?: string; children: ReactNode }

/** Los campos opcionales lo dicen en la etiqueta, en gris: se ve de un vistazo qué hace falta y qué no. */
function CampoDeTexto({ id, etiqueta, opcional = false, ayuda, error, children }: PropsCampo) {
  return (
    <YStack gap={6} flexGrow={1} flexBasis={220} minW={0}>
      <Label htmlFor={id} color="$texto" fontSize={13} fontWeight="500">
        {etiqueta}
        {opcional ? (
          <Text color="$textoSecundario" fontWeight="400">
            {' (opcional)'}
          </Text>
        ) : null}
      </Label>
      {children}
      {ayuda ? (
        <Paragraph fontSize={12} lineHeight={16} color="$textoSecundario">
          {ayuda}
        </Paragraph>
      ) : null}
      <MensajeDeCampo texto={error ?? null} />
    </YStack>
  )
}

/** Una casilla que se marca y desmarca, con su rol de accesibilidad. */
function Casilla({ texto, marcada, onCambiar }: { texto: string; marcada: boolean; onCambiar: (marcada: boolean) => void }) {
  return (
    <XStack
      role="checkbox"
      aria-checked={marcada}
      tabIndex={0}
      items="center"
      gap={8}
      px={12}
      height={40}
      rounded={8}
      cursor="pointer"
      borderWidth={1}
      borderColor={marcada ? '$texto' : '$borde'}
      bg="$superficie"
      hoverStyle={{ borderColor: marcada ? '$texto' : '$bordeFuerte' }}
      onPress={() => onCambiar(!marcada)}
      onKeyDown={(evento: { key: string; preventDefault: () => void }) => {
        if (evento.key === ' ' || evento.key === 'Enter') {
          evento.preventDefault()
          onCambiar(!marcada)
        }
      }}
    >
      <YStack
        width={16}
        height={16}
        rounded={4}
        borderWidth={1.5}
        borderColor={marcada ? '$texto' : '$bordeFuerte'}
        bg={marcada ? '$texto' : 'transparent'}
        items="center"
        justify="center"
      >
        {marcada ? <IconoCheck size={12} color="var(--superficie)" /> : null}
      </YStack>
      <Text fontSize={13} fontWeight="500" color="$texto">
        {texto}
      </Text>
    </XStack>
  )
}
