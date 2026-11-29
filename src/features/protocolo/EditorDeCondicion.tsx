import { useId, useState, type ReactNode } from 'react'
import { Button, H3, Label, Paragraph, Text, XStack, YStack } from 'tamagui'
import { PRIORIDADES } from '../../shared/prioridad/prioridad'
import { BotonPrimario, BotonPrincipal } from '../../shared/ui/botones'
import { OpcionElegible } from '../../shared/ui/OpcionElegible'
import type { Condicion, TipoUnidad } from './api'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'
import { Campo, Desplegable, TextoBotonPrincipal } from './piezas'
import {
  codigoDesde,
  comoSeDecide,
  fraseDeLaRegla,
  LIMITES,
  porcentaje,
  TEXTO_PRIORIDAD,
  TEXTO_TIPO,
  TIPOS_DE_UNIDAD,
  validarCondicion,
  type ErroresDeCondicion,
} from './reglas'

type Modo = 'pregunta' | 'cantidad' | 'evidencia'

const MODOS: { modo: Modo; titulo: string; detalle: string }[] = [
  { modo: 'pregunta', titulo: 'Preguntándole a quien avisa', detalle: 'Su respuesta manda. Si no contesta o no sabe, decide el análisis de lo que mandó.' },
  { modo: 'cantidad', titulo: 'Por la cantidad de afectados', detalle: 'Una regla fija con el número que declara quien avisa. La IA nunca cuenta.' },
  { modo: 'evidencia', titulo: 'Solo con lo que mandan', detalle: 'Se deduce del relato, las fotos y los audios, sin preguntar.' },
]

const DETALLE_TIPO: Record<TipoUnidad, string> = {
  IA: 'Paciente estable que camina o va en silla de ruedas.',
  II: 'Camilla, oxígeno y dos paramédicos.',
  III: 'Monitor, medicación y vía, para pacientes inestables.',
}

function modoDe(condicion: Condicion): Modo {
  return condicion.afectadosDesde != null ? 'cantidad' : condicion.pregunta ? 'pregunta' : 'evidencia'
}

type Props = {
  /** La condición a editar, o una nueva ya armada con su código provisorio. */
  condicion: Condicion
  esNueva: boolean
  codigosHermanos: string[]
  onAplicar: (condicion: Condicion) => void
  onQuitar: () => void
  onCancelar: () => void
}

/**
 * Crear o editar una regla del protocolo, en una pantalla propia: los cinco pasos a la izquierda y, fijo a la derecha,
 * cómo se va a aplicar y cómo lo ve el testigo. Las reglas
 * son las mismas que valida el backend, dichas sobre cada campo.
 */
export function EditorDeCondicion({ condicion: inicial, esNueva, codigosHermanos, onAplicar, onQuitar, onCancelar }: Props) {
  const [condicion, setCondicion] = useState<Condicion>(inicial)
  const [modo, setModo] = useState<Modo>(() => modoDe(inicial))
  const [afectados, setAfectados] = useState(inicial.afectadosDesde == null ? '' : String(inicial.afectadosDesde))
  const [codigoTocado, setCodigoTocado] = useState(!esNueva)
  const [errores, setErrores] = useState<ErroresDeCondicion & { modo?: string }>({})
  const [quitando, setQuitando] = useState(false)

  // Lo que se guardaría tal como está ahora en pantalla.
  const armada: Condicion = {
    ...condicion,
    codigo: codigoTocado ? condicion.codigo : codigoDesde(condicion.enunciado, codigosHermanos),
    enunciado: condicion.enunciado.trim(),
    pregunta: modo === 'evidencia' ? null : condicion.pregunta?.trim() || null,
    afectadosDesde: modo === 'cantidad' ? (afectados.trim() === '' ? Number.NaN : Number(afectados)) : null,
    cita: condicion.cita?.trim() || null,
  }

  function cambiar(cambios: Partial<Condicion>) {
    setCondicion((actual) => ({ ...actual, ...cambios }))
  }

  function aplicar() {
    const encontrados: ErroresDeCondicion & { modo?: string } = validarCondicion(armada, codigosHermanos)
    if (modo === 'pregunta' && !armada.pregunta) {
      encontrados.pregunta = 'Escribe la pregunta, o elige otra forma de decidirla.'
    }
    if (modo === 'cantidad' && afectados.trim() === '') {
      encontrados.afectadosDesde = 'Escribe desde cuántos afectados se cumple.'
    }
    setErrores(encontrados)
    if (Object.keys(encontrados).length === 0) {
      onAplicar(armada)
    }
  }


  const valida = Number.isFinite(armada.afectadosDesde ?? 0)

  return (
    <XStack gap={32} flexWrap="wrap" items="flex-start">
      <YStack flexGrow={3} flexShrink={1} flexBasis={440} minW={0} gap={20}>
        <Seccion numero={1} titulo="Qué se evalúa">
          <Campo
            etiqueta="Lo que puede ser cierto o no"
            valor={condicion.enunciado}
            onCambiar={(enunciado) => cambiar({ enunciado })}
            error={errores.enunciado}
            multilinea
            maximo={LIMITES.enunciado}
            placeholder="Ej. Hay alguien atrapado en el vehículo"
            ayuda="Una afirmación, no una pregunta. Así la va a leer el agente."
          />
        </Seccion>

        <Seccion numero={2} titulo="Cómo se decide">
          <YStack role="radiogroup" aria-label="Cómo se decide" gap={8}>
            {MODOS.map((opcion) => (
              <OpcionElegible key={opcion.modo} titulo={opcion.titulo} detalle={opcion.detalle} elegida={modo === opcion.modo} onElegir={() => setModo(opcion.modo)} />
            ))}
          </YStack>
          {modo === 'cantidad' ? (
            <Campo
              etiqueta="Se cumple desde esta cantidad de afectados"
              valor={afectados}
              onCambiar={(valor) => setAfectados(valor.replace(/[^0-9]/g, ''))}
              error={errores.afectadosDesde}
              placeholder="Ej. 3"
            />
          ) : null}
          {modo !== 'evidencia' ? (
            <Campo
              etiqueta="La pregunta a quien avisa"
              valor={condicion.pregunta ?? ''}
              onCambiar={(pregunta) => cambiar({ pregunta })}
              error={errores.pregunta}
              maximo={LIMITES.pregunta}
              opcional={modo === 'cantidad'}
              placeholder="Ej. ¿Hay alguien atrapado en el auto?"
              ayuda="La contesta con Sí, No o No sé."
            />
          ) : null}
        </Seccion>

        <Seccion numero={3} titulo="Qué se manda si se cumple">
          <Contador
            etiqueta="Ambulancias de más"
            valor={condicion.unidadesAdicionales}
            onCambiar={(unidadesAdicionales) => cambiar({ unidadesAdicionales })}
            error={errores.unidadesAdicionales}
          />
          <YStack role="radiogroup" aria-label="Tipo mínimo de ambulancia" gap={8}>
            <Text fontSize={13} fontWeight="500" color="$texto">
              Tipo mínimo de ambulancia
            </Text>
            <OpcionElegible titulo="No exige un tipo" elegida={condicion.tipoMinimo === null} onElegir={() => cambiar({ tipoMinimo: null })} />
            {TIPOS_DE_UNIDAD.map((tipo) => (
              <OpcionElegible
                key={tipo}
                titulo={`Tipo ${TEXTO_TIPO[tipo].replace('tipo ', '')}`}
                detalle={DETALLE_TIPO[tipo]}
                elegida={condicion.tipoMinimo === tipo}
                onElegir={() => cambiar({ tipoMinimo: tipo })}
              />
            ))}
            <Text fontSize={12} lineHeight={16} color="$textoSecundario">
              El rescate (tipo IB) no se pide desde aquí: no traslada, y pedir apoyo de otra institución lo decide una persona.
            </Text>
          </YStack>
          <YStack role="radiogroup" aria-label="Prioridad que toma el caso" gap={8}>
            <Text fontSize={13} fontWeight="500" color="$texto">
              Prioridad que toma el caso, como mínimo
            </Text>
            <OpcionElegible titulo="No la cambia" elegida={condicion.prioridad === null} onElegir={() => cambiar({ prioridad: null })} />
            {PRIORIDADES.map((prioridad) => (
              <OpcionElegible
                key={prioridad}
                titulo={TEXTO_PRIORIDAD[prioridad].charAt(0).toUpperCase() + TEXTO_PRIORIDAD[prioridad].slice(1)}
                elegida={condicion.prioridad === prioridad}
                onElegir={() => cambiar({ prioridad })}
              />
            ))}
          </YStack>
          <Paragraph fontSize={12} lineHeight={17} color="$textoSecundario">
            Si se cumplen varias reglas no se suman: vale la que manda más ambulancias, el tipo más alto y la prioridad más urgente.
          </Paragraph>
        </Seccion>

        <Seccion numero={4} titulo="Quién lo ve">
          <YStack role="radiogroup" aria-label="Quién lo ve" gap={8}>
            <OpcionElegible
              titulo="El sistema lo aplica solo"
              detalle="Manda lo del paso 3 sin esperar a nadie."
              elegida={!condicion.derivaAPersona}
              onElegir={() => cambiar({ derivaAPersona: false })}
            />
            <OpcionElegible
              titulo="Además lo tiene que ver una persona"
              detalle="Cuando se cumple, llega a Decisiones del operador."
              elegida={condicion.derivaAPersona}
              onElegir={() => cambiar({ derivaAPersona: true })}
            />
          </YStack>
        </Seccion>

        <Seccion numero={5} titulo="De dónde sale">
          <Campo
            etiqueta="Parte de la norma o criterio de la empresa"
            valor={condicion.cita ?? ''}
            onCambiar={(cita) => cambiar({ cita })}
            error={errores.cita}
            multilinea
            opcional
            maximo={LIMITES.cita}
            ayuda="Lo leen quien revisa el protocolo y el analista."
          />
        </Seccion>

        <Desplegable titulo="Avanzado: qué tan seguro tiene que estar el análisis" abiertoAlInicio={Boolean(errores.umbrales || errores.codigo)}>
          {modo === 'cantidad' ? (
            <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
              Esta regla se decide por la cantidad: el análisis no la decide, así que estos valores no se usan.
            </Paragraph>
          ) : null}
          <UmbralesDeCerteza
            actuar={condicion.umbralActuar}
            preguntar={condicion.umbralPreguntar}
            conPregunta={Boolean(armada.pregunta)}
            onCambiar={(umbrales) => cambiar(umbrales)}
          />
          {errores.umbrales ? (
            <Text fontSize={12} color="$primarioTinteTexto">
              {errores.umbrales}
            </Text>
          ) : null}
          <Campo
            etiqueta="Código"
            valor={armada.codigo}
            onCambiar={(codigo) => {
              setCodigoTocado(true)
              cambiar({ codigo: codigo.toUpperCase() })
            }}
            error={errores.codigo}
            mono
            maximo={60}
            ayuda={esNueva ? 'Sale de lo que se evalúa. Con él la nombran los casos y las mediciones.' : 'Cambiarlo hace que deje de ser la misma regla para las mediciones: hazlo solo si sabes por qué.'}
          />
        </Desplegable>
      </YStack>

      {/* A la derecha y fijo: cómo queda la regla y los botones, siempre a la vista mientras se llena la izquierda. */}
      <YStack
        flexGrow={2}
        flexShrink={1}
        flexBasis={300}
        maxW={440}
        minW={0}
        gap={16}
        position="sticky"
        t={96}
        overflowY="auto"
        style={{ maxHeight: 'calc(100cqh - 128px)' }}
      >
        <YStack gap={8} p={14} rounded={12} borderWidth={1} borderColor="$texto" bg="$superficie" aria-live="polite">
          <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
            Así se va a aplicar
          </Text>
          <Text fontSize={15} lineHeight={22} fontWeight="600" color="$texto">
            {fraseDeLaRegla(armada)}
          </Text>
          {valida ? (
            <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
              {comoSeDecide(armada)}
            </Paragraph>
          ) : null}
        </YStack>

        {armada.pregunta ? (
          <YStack gap={8} p={14} rounded={14} borderWidth={1} borderColor="$bordeFuerte" bg="$fondo">
            <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
              Así lo ve el testigo en la app
            </Text>
            <Text fontSize={14} lineHeight={20} color="$texto">
              {armada.pregunta}
            </Text>
            <XStack gap={6} flexWrap="wrap">
              {['Sí', 'No', 'No sé'].map((respuesta) => (
                <XStack key={respuesta} px={14} py={8} rounded={8} borderWidth={1} borderColor="$borde" bg="$superficie">
                  <Text fontSize={13} color="$texto">
                    {respuesta}
                  </Text>
                </XStack>
              ))}
            </XStack>
          </YStack>
        ) : null}

        <XStack gap={8} flexWrap="wrap">
          <BotonPrincipal size="$4" onPress={aplicar}>
            <TextoBotonPrincipal>{esNueva ? 'Agregar al borrador' : 'Aplicar al borrador'}</TextoBotonPrincipal>
          </BotonPrincipal>
          <Button size="$4" variant="outlined" onPress={onCancelar}>
            <Button.Text color="$texto">Cancelar</Button.Text>
          </Button>
          {esNueva ? null : (
            <Button size="$4" variant="outlined" onPress={() => setQuitando(true)}>
              <Button.Text color="$primarioTinteTexto">Quitar esta regla</Button.Text>
            </Button>
          )}
        </XStack>
      </YStack>
      {quitando ? (
        <VentanaEmergente titulo="¿Quitar esta regla?" onCerrar={() => setQuitando(false)}>
            <Paragraph fontSize={14} lineHeight={20} color="$texto">
              {fraseDeLaRegla(inicial)}
            </Paragraph>
            <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
              Cuando publiques, deja de evaluarse en las emergencias nuevas{inicial.pregunta ? ' y la app deja de hacer su pregunta' : ''}. Los casos
              abiertos siguen con su versión. Hasta que guardes el borrador, lo puedes deshacer.
            </Paragraph>
            <XStack gap={8} flexWrap="wrap">
              <Button size="$4" variant="outlined" onPress={() => setQuitando(false)}>
                <Button.Text color="$texto">No, volver</Button.Text>
              </Button>
              <BotonPrimario size="$4" onPress={onQuitar}>
                <Button.Text color="$primarioTexto">Quitar la regla</Button.Text>
              </BotonPrimario>
          </XStack>
        </VentanaEmergente>
      ) : null}
    </XStack>
  )
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <YStack render="section" gap={10}>
      <XStack gap={8} items="center">
        <XStack width={22} height={22} rounded={999} bg="$texto" items="center" justify="center">
          <Text fontSize={12} fontWeight="600" color="$superficie">
            {numero}
          </Text>
        </XStack>
        <H3 color="$texto" fontSize={15} lineHeight={22} fontWeight="600">
          {titulo}
        </H3>
      </XStack>
      {children}
    </YStack>
  )
}

function Contador({ etiqueta, valor, onCambiar, error }: { etiqueta: string; valor: number; onCambiar: (valor: number) => void; error?: string }) {
  return (
    <YStack gap={6}>
      <Text fontSize={13} fontWeight="500" color="$texto">
        {etiqueta}
      </Text>
      <XStack gap={8} items="center">
        <Button size="$3" aria-label={`Una menos: ${etiqueta}`} disabled={valor <= 0} onPress={() => onCambiar(Math.max(0, valor - 1))}>
          <Button.Text color="$texto">−</Button.Text>
        </Button>
        <Text fontFamily="$mono" fontSize={16} minW={28} text="center" color="$texto" aria-live="polite">
          {valor}
        </Text>
        <Button size="$3" aria-label={`Una más: ${etiqueta}`} onPress={() => onCambiar(valor + 1)}>
          <Button.Text color="$texto">+</Button.Text>
        </Button>
        <Text fontSize={13} color="$textoSecundario">
          {valor === 0 ? 'Va solo la ambulancia de siempre.' : `Van ${valor + 1} en total, como mínimo.`}
        </Text>
      </XStack>
      {error ? (
        <Text fontSize={12} color="$primarioTinteTexto">
          {error}
        </Text>
      ) : null}
    </YStack>
  )
}

/** Las tres maneras de partir: casi nadie necesita mover los números a mano. */
const PERFILES = [
  { nombre: 'Prudente', detalle: 'Actúa sola solo si está muy segura; pregunta más.', actuar: 0.9, preguntar: 0.3 },
  { nombre: 'Equilibrado', detalle: 'El de fábrica.', actuar: 0.8, preguntar: 0.4 },
  { nombre: 'Ágil', detalle: 'Actúa antes y pregunta menos.', actuar: 0.65, preguntar: 0.5 },
] as const

type Umbrales = { umbralActuar: number; umbralPreguntar: number }

/**
 * Qué tan seguro tiene que estar el análisis, como una barra de tres tramos: no hace nada, duda (pregunta o pide
 * ayuda) y actúa sola. Los dos cortes no se pueden cruzar: al arrastrar uno contra el otro se detiene, así que nunca
 * queda el de preguntar por encima del de actuar, que el backend rechaza. Van de 1 % a 100 %.
 */
function UmbralesDeCerteza({
  actuar,
  preguntar,
  conPregunta,
  onCambiar,
}: {
  actuar: number
  preguntar: number
  conPregunta: boolean
  onCambiar: (umbrales: Umbrales) => void
}) {
  const perfil = PERFILES.find((uno) => uno.actuar === actuar && uno.preguntar === preguntar)
  const [aMano, setAMano] = useState(!perfil)
  const a = Math.round(actuar * 100)
  const p = Math.round(preguntar * 100)
  const tramos = [
    { desde: 0, hasta: p, color: '$fueraServicio', texto: 'No cambia nada' },
    { desde: p, hasta: a, color: '$enAtencion', texto: conPregunta ? 'Pregunta a quien avisa' : 'Lo revisa el agente o una persona' },
    { desde: a, hasta: 100, color: '$disponible', texto: 'La da por cumplida sola' },
  ] as const

  return (
    <YStack gap={12}>
      <YStack gap={8} role="radiogroup" aria-label="Qué tan seguro tiene que estar">
        {PERFILES.map((uno) => (
          <OpcionElegible
            key={uno.nombre}
            titulo={uno.nombre}
            detalle={`${uno.detalle} Actúa desde ${porcentaje(uno.actuar)}, pregunta desde ${porcentaje(uno.preguntar)}.`}
            elegida={!aMano && perfil?.nombre === uno.nombre}
            onElegir={() => {
              setAMano(false)
              onCambiar({ umbralActuar: uno.actuar, umbralPreguntar: uno.preguntar })
            }}
          />
        ))}
        <OpcionElegible titulo="A mano" detalle="Mover los dos cortes uno por uno." elegida={aMano} onElegir={() => setAMano(true)} />
      </YStack>

      <YStack gap={6} aria-label="Qué hace según qué tan seguro esté">
        <XStack height={14} rounded={999} overflow="hidden" gap={2}>
          {tramos.map((tramo) =>
            tramo.hasta > tramo.desde ? <XStack key={tramo.texto} bg={tramo.color} flexGrow={tramo.hasta - tramo.desde} flexBasis={0} /> : null,
          )}
        </XStack>
        {tramos.map((tramo) => (
          <XStack key={tramo.texto} items="center" gap={8}>
            <XStack width={8} height={8} rounded={999} bg={tramo.color} />
            <Text fontSize={13} color="$texto" flex={1}>
              {tramo.texto}
            </Text>
            <Text fontFamily="$mono" fontSize={12} color="$textoSecundario">
              {tramo.hasta > tramo.desde ? `${tramo.desde === 0 ? 0 : tramo.desde} – ${tramo.hasta} %` : 'nunca'}
            </Text>
          </XStack>
        ))}
      </YStack>

      {aMano ? (
        <YStack gap={10}>
          <Deslizador
            etiqueta="Actúa sola desde"
            valor={a}
            minimo={p}
            onCambiar={(valor) => onCambiar({ umbralActuar: valor / 100, umbralPreguntar: preguntar })}
          />
          <Deslizador
            etiqueta={conPregunta ? 'Pregunta desde' : 'Pide ayuda desde'}
            valor={p}
            maximo={a}
            onCambiar={(valor) => onCambiar({ umbralActuar: actuar, umbralPreguntar: valor / 100 })}
          />
        </YStack>
      ) : null}
    </YStack>
  )
}

/**
 * Un corte de 1 a 100. La barra va siempre de 1 a 100 para que los dos se lean en la misma escala, pero el valor se
 * frena en `minimo` o `maximo`: el otro corte.
 */
function Deslizador({
  etiqueta,
  valor,
  minimo = 1,
  maximo = 100,
  onCambiar,
}: {
  etiqueta: string
  valor: number
  minimo?: number
  maximo?: number
  onCambiar: (valor: number) => void
}) {
  const id = useId()
  return (
    <YStack gap={4}>
      <XStack justify="space-between" items="center">
        <Label htmlFor={id} color="$texto" fontSize={13} fontWeight="500">
          {etiqueta}
        </Label>
        <Text fontFamily="$mono" fontSize={13} color="$texto">
          {`${valor} %`}
        </Text>
      </XStack>
      <input
        id={id}
        type="range"
        min={1}
        max={100}
        step={1}
        value={valor}
        aria-valuetext={`${valor} %`}
        onChange={(evento) => onCambiar(Math.min(maximo, Math.max(minimo, Number(evento.currentTarget.value))))}
        style={{ width: '100%', accentColor: 'var(--accion)' }}
      />
    </YStack>
  )
}
