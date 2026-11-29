import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Button, H2, Input, Label, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { ElegibleCompacto } from '../../shared/ui/ElegibleCompacto'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { ConPanelLateral } from '../../shared/ui/PanelLateral'
import { FilaTabla, Tabla, type ColumnaTabla } from '../../shared/ui/Tabla'
import { BotonPrincipal, BotonSecundario } from '../../shared/ui/botones'
import { VolverAAjustes } from '../ajustes/VolverAAjustes'
import type { ConUmbrales, Medicion, OrigenDeLosCasos, ResultadoDeCondicion } from './api'
import {
  borrarGeneradosMutation,
  generarCasosMutation,
  indexarLaNormaMutation,
  medicionesQuery,
  medirMutation,
  memoriaDeCasosQuery,
  normaQuery,
  resumenDelBancoQuery,
  sigueCorriendo,
} from './queries'
import { enPalabras, resumenDe, veredictoDe, type Veredicto } from './veredicto'
import { VentanaEmergente } from '../../shared/ui/VentanaEmergente'

const ORIGENES: { valor: OrigenDeLosCasos | null; texto: string }[] = [
  { valor: null, texto: 'Todos' },
  { valor: 'GENERADO', texto: 'Solo simulados' },
  { valor: 'REAL', texto: 'Solo reales' },
]

/** Las metas que se ofrecen, dentro del rango que acepta el backend (de 0,5 a 1). */
const METAS_DE_ACIERTO = [0.8, 0.9, 0.95, 0.99]
const METAS_DE_COBERTURA = [0.9, 0.95, 0.99]

function textoDelOrigen(origen: OrigenDeLosCasos | null) {
  return origen === 'GENERADO' ? 'Solo simulados' : origen === 'REAL' ? 'Solo reales' : 'Todos'
}

function porcentaje(valor: number | null) {
  return valor === null ? '—' : `${Math.round(valor * 100)} %`
}

function numero(valor: number | null, decimales = 2) {
  return valor === null ? '—' : valor.toFixed(decimales)
}

/**
 * PB-41: el agente se prueba con casos cuya respuesta ya se conoce. Probar no cambia el protocolo: los umbrales que
 * convienen se cambian a mano en el borrador.
 */
export function MedicionesPage() {
  const mediciones = useQuery(medicionesQuery())
  const [elegidaId, setElegidaId] = useState<number | null>(null)
  const [borrando, setBorrando] = useState(false)
  const elegida = mediciones.data?.find((medicion) => medicion.id === elegidaId) ?? mediciones.data?.[0]

  return (
    <>
      <VolverAAjustes />
      <EncabezadoPagina
        titulo="Qué tan bien decide el agente"
        descripcion="Pruebas del agente con casos cuya respuesta ya se conoce. Probar no cambia el protocolo."
      />
      <ConPanelLateral panel={borrando ? <BorrarSimulados onCerrar={() => setBorrando(false)} /> : null}>
        <XStack gap={16} flexWrap="wrap" items="stretch">
          <BancoDeCasos onBorrar={() => setBorrando(true)} />
          <ProbarAhora onPedida={setElegidaId} />
        </XStack>

        {mediciones.isPending ? (
          <Cargando texto="Cargando las pruebas…" />
        ) : mediciones.isError ? (
          <ErrorAlCargar error={mediciones.error} onReintentar={() => mediciones.refetch()} />
        ) : mediciones.data.length === 0 ? (
          <Tarjeta>
            <Paragraph color="$textoSecundario" fontSize={14} lineHeight={20}>
              Todavía no se probó nada. Con casos en el banco, pide la primera prueba.
            </Paragraph>
          </Tarjeta>
        ) : (
          <>
            {elegida ? <ResultadoDeLaPrueba medicion={elegida} /> : null}
            <PruebasAnteriores mediciones={mediciones.data} elegidaId={elegida?.id ?? null} onElegir={setElegidaId} />
          </>
        )}

        <LoQueConsultaElAgente />
      </ConPanelLateral>
    </>
  )
}

function Tarjeta({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <YStack flexGrow={1} flexBasis={300} minW={0} gap={14} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      {titulo ? (
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          {titulo}
        </H2>
      ) : null}
      {children}
    </YStack>
  )
}

function Cifra({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <YStack gap={2} minW={120}>
      <Text fontSize={12} color="$textoSecundario">
        {etiqueta}
      </Text>
      <Text fontSize={22} lineHeight={28} fontWeight="600" color="$texto">
        {valor}
      </Text>
      {nota ? (
        <Text fontSize={12} lineHeight={16} color="$textoSecundario">
          {nota}
        </Text>
      ) : null}
    </YStack>
  )
}

function Nota({ children }: { children: ReactNode }) {
  return (
    <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
      {children}
    </Paragraph>
  )
}

function BancoDeCasos({ onBorrar }: { onBorrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const resumen = useQuery(resumenDelBancoQuery())
  const generar = useMutation(generarCasosMutation(queryClient))
  const [cantidad, setCantidad] = useState('50')
  const cuantos = Number(cantidad)
  const cantidadValida = Number.isInteger(cuantos) && cuantos >= 1 && cuantos <= 500

  return (
    <Tarjeta titulo="Banco de casos">
      <XStack gap={24} flexWrap="wrap">
        <Cifra etiqueta="Simulados" valor={resumen.data ? String(resumen.data.GENERADO) : '—'} />
        <Cifra etiqueta="Reales" valor={resumen.data ? String(resumen.data.REAL) : '—'} />
      </XStack>
      <Nota>
        Los simulados los arma el sistema con el protocolo publicado: prueban el mecanismo, no cómo le va al agente en la
        calle. Los reales salen de emergencias cerradas: se suman desde el caso cerrado, marcando qué era cierto.
      </Nota>
      <XStack gap={12} items="flex-end" flexWrap="wrap">
        <YStack gap={4} width={140}>
          <Label htmlFor="cantidad-de-casos" color="$texto" fontSize={12} fontWeight="500" lineHeight={16}>
            Cuántos simulados
          </Label>
          <Input
            id="cantidad-de-casos"
            size="$3"
            inputMode="numeric"
            value={cantidad}
            onChange={(evento) => setCantidad(evento.currentTarget.value)}
            borderColor={cantidadValida ? '$bordeFuerte' : '$primario'}
          />
        </YStack>
        <BotonSecundario
          size="$3"
          disabled={!cantidadValida || generar.isPending}
          icon={generar.isPending ? <Spinner size="small" /> : undefined}
          onPress={() =>
            generar.mutate(cuantos, {
              onSuccess: (hecho) => toast.show('Simulados generados', { message: `Se sumaron ${hecho.generados} casos.` }),
              onError: (error) => toast.show('No se pudieron generar', { message: mensajeDeError(error) }),
            })
          }
        >
          <Button.Text color="$accionTexto">Generar simulados</Button.Text>
        </BotonSecundario>
        <Button size="$3" variant="outlined" onPress={onBorrar}>
          <Button.Text color="$texto">Borrar simulados sin usar</Button.Text>
        </Button>
      </XStack>
      <Nota>De 1 a 500 por vez. Hace falta un protocolo publicado con condiciones.</Nota>
    </Tarjeta>
  )
}

function BorrarSimulados({ onCerrar }: { onCerrar: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const borrar = useMutation(borrarGeneradosMutation(queryClient))

  return (
    <VentanaEmergente titulo="Borrar simulados sin usar" onCerrar={onCerrar}>
      <YStack gap={4} p={12} rounded={10} bg="$fondo">
        <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
          Qué pasa después
        </Text>
        <Paragraph fontSize={14} lineHeight={21} color="$texto">
          Se borran los casos simulados que ninguna prueba usó. Los usados se quedan, para que las pruebas anteriores se
          puedan seguir leyendo. Los reales no se tocan. No se puede deshacer.
        </Paragraph>
      </YStack>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal
          size="$4"
          disabled={borrar.isPending}
          icon={borrar.isPending ? <Spinner color="$accionSobre" /> : undefined}
          onPress={() =>
            borrar.mutate(undefined, {
              onSuccess: (hecho) => {
                toast.show('Simulados borrados', { message: `Se borraron ${hecho.borrados}.` })
                onCerrar()
              },
              onError: (error) => toast.show('No se pudieron borrar', { message: mensajeDeError(error) }),
            })
          }
        >
          <Button.Text color="$accionSobre">Borrar</Button.Text>
        </BotonPrincipal>
        <Button size="$4" variant="outlined" disabled={borrar.isPending} onPress={onCerrar}>
          <Button.Text color="$texto">Cancelar</Button.Text>
        </Button>
      </XStack>
    </VentanaEmergente>
  )
}

function ProbarAhora({ onPedida }: { onPedida: (id: number) => void }) {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const medir = useMutation(medirMutation(queryClient))
  const [origen, setOrigen] = useState<OrigenDeLosCasos | null>(null)
  const [acierto, setAcierto] = useState(0.9)
  const [cobertura, setCobertura] = useState(0.95)

  return (
    <Tarjeta titulo="Probar ahora">
      <Opciones etiqueta="Con qué casos">
        {ORIGENES.map((opcion) => (
          <ElegibleCompacto
            key={opcion.valor ?? 'todos'}
            texto={opcion.texto}
            elegida={origen === opcion.valor}
            onElegir={() => setOrigen(opcion.valor)}
          />
        ))}
      </Opciones>
      <Opciones etiqueta="Cuando actúa sola, que acierte al menos">
        {METAS_DE_ACIERTO.map((meta) => (
          <ElegibleCompacto key={meta} texto={enPalabras(meta)} elegida={acierto === meta} onElegir={() => setAcierto(meta)} />
        ))}
      </Opciones>
      <Opciones etiqueta="De los casos que eran ciertos, que no deje pasar">
        {METAS_DE_COBERTURA.map((meta) => (
          <ElegibleCompacto
            key={meta}
            texto={`más de ${enPalabras(Math.round((1 - meta) * 100) / 100)}`}
            elegida={cobertura === meta}
            onElegir={() => setCobertura(meta)}
          />
        ))}
      </Opciones>
      <XStack gap={12} items="center" flexWrap="wrap">
        <BotonPrincipal
          size="$4"
          disabled={medir.isPending}
          icon={medir.isPending ? <Spinner color="$accionSobre" /> : undefined}
          onPress={() =>
            medir.mutate(
              { origen, objetivoDePrecision: acierto, objetivoDeCobertura: cobertura },
              {
                onSuccess: (medicion) => {
                  onPedida(medicion.id)
                  toast.show('Prueba pedida', { message: `Corre en segundo plano con ${medicion.casos} casos.` })
                },
                onError: (error) =>
                  toast.show('No se pudo probar', {
                    message: codigoDeError(error) === 'SIN_CASOS_DE_PRUEBA' ? 'El banco está vacío: genera o suma casos primero.' : mensajeDeError(error),
                  }),
              },
            )
          }
        >
          <Button.Text color="$accionSobre">Probar ahora</Button.Text>
        </BotonPrincipal>
        <Nota>Corre en segundo plano; puedes seguir trabajando.</Nota>
      </XStack>
    </Tarjeta>
  )
}

function Opciones({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <YStack gap={6}>
      <Text fontSize={13} fontWeight="500" color="$texto">
        {etiqueta}
      </Text>
      <XStack gap={8} flexWrap="wrap" role="radiogroup" aria-label={etiqueta}>
        {children}
      </XStack>
    </YStack>
  )
}

// Sin colores de estado: verde, ámbar y gris son vocabulario de la flota (DESIGN.md).
const VEREDICTOS = {
  cumple: { texto: 'Cumple', fondo: '$texto', color: '$superficie' },
  'no-cumple': { texto: 'No cumple', fondo: '$superficie', color: '$texto' },
  'pocos-casos': { texto: 'Pocos casos', fondo: '$fueraServicioTinte', color: '$fueraServicioTexto' },
} as const satisfies Record<Veredicto, { texto: string; fondo: string; color: string }>

function ResultadoDeLaPrueba({ medicion }: { medicion: Medicion }) {
  const resumen = resumenDe(medicion)
  return (
    <Tarjeta titulo={`Prueba del ${fechaHoraCorta(medicion.creadaEn)}`}>
      {sigueCorriendo(medicion) ? (
        <XStack items="center" gap={10}>
          <Spinner size="small" color="$textoSecundario" />
          <Text fontSize={14} color="$texto">
            {medicion.estado === 'PENDIENTE'
              ? 'En cola: empieza en un momento.'
              : `Probando · caso ${medicion.casosMedidos} de ${medicion.casos}`}
          </Text>
        </XStack>
      ) : medicion.estado === 'FALLIDA' ? (
        <YStack gap={4} p={12} rounded={10} bg="$fondo">
          <Text fontSize={14} fontWeight="600" color="$texto">
            La prueba se cortó
          </Text>
          <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
            {`Se probaron ${medicion.casosMedidos} de ${medicion.casos} casos. ${medicion.error ?? ''}`}
          </Paragraph>
        </YStack>
      ) : (
        <Text fontSize={15} fontWeight="600" color="$texto">
          {resumen}
        </Text>
      )}
      <Nota>
        {`${textoDelOrigen(medicion.origenDeLosCasos)} · metas: acertar ${enPalabras(medicion.objetivoDePrecision)} al actuar sola y no dejar pasar más de ${enPalabras(Math.round((1 - medicion.objetivoDeCobertura) * 100) / 100)} de los ciertos.`}
      </Nota>

      {(medicion.resultados ?? []).map((resultado) => (
        <ResultadoDeLaCondicion key={`${resultado.tipoDeSuceso}-${resultado.condicion}`} resultado={resultado} medicion={medicion} />
      ))}
      {(medicion.resultados?.length ?? 0) > 0 ? (
        <Nota>«Pocos casos»: con menos de 30 casos medidos, o menos de 5 en que la condición era cierta, el resultado no alcanza para fiarse.</Nota>
      ) : null}

      <DetalleTecnico medicion={medicion} />
    </Tarjeta>
  )
}

function ResultadoDeLaCondicion({ resultado, medicion }: { resultado: ResultadoDeCondicion; medicion: Medicion }) {
  const { medido } = resultado
  const veredicto = VEREDICTOS[veredictoDe(resultado, medicion)]
  const actuales = medido.actuales
  const sugerencia =
    medido.actuarSugerido === null
      ? 'Ningún nivel de seguridad llega a las metas con estos casos.'
      : actuales && Math.abs(medido.actuarSugerido - actuales.umbralActuar) >= 0.005
        ? `Conviene que actúe sola desde ${porcentaje(medido.actuarSugerido)} de seguridad (hoy ${porcentaje(actuales.umbralActuar)}). Se cambia en el borrador del protocolo.`
        : null

  return (
    <YStack gap={6} pt={14} borderTopWidth={1} borderColor="$borde">
      <XStack items="flex-start" justify="space-between" gap={12} flexWrap="wrap">
        <Text flex={1} minW={200} fontSize={15} fontWeight="600" color="$texto">
          {resultado.enunciado}
        </Text>
        <XStack px={10} height={24} items="center" rounded={999} borderWidth={1} borderColor="$bordeFuerte" bg={veredicto.fondo}>
          <Text fontSize={12} fontWeight="600" color={veredicto.color}>
            {veredicto.texto}
          </Text>
        </XStack>
      </XStack>
      {actuales ? (
        <Text fontSize={14} lineHeight={21} color="$fueraServicioTexto">
          {[
            `Actuó sola ${actuales.actuan} ${actuales.actuan === 1 ? 'vez' : 'veces'} · acertó ${actuales.aciertosAlActuar}`,
            `Preguntó en ${actuales.enDuda}`,
            `Se le escaparon ${actuales.positivosDescartados} de ${medido.positivos} ciertos`,
          ].join(' · ')}
        </Text>
      ) : null}
      {medido.advertencia ? <Nota>{medido.advertencia}</Nota> : null}
      {sugerencia ? (
        <Text fontSize={14} lineHeight={21} color="$texto">
          {sugerencia}
        </Text>
      ) : null}
    </YStack>
  )
}

const COLUMNAS_UMBRALES: ColumnaTabla[] = [
  { titulo: 'Umbrales', anchoMinimo: 200 },
  { titulo: 'Actúa en', ancho: 90, alinearDerecha: true },
  { titulo: 'Acierta', ancho: 120, alinearDerecha: true },
  { titulo: 'En duda', ancho: 90, alinearDerecha: true },
  { titulo: 'Descarta', ancho: 90, alinearDerecha: true },
  { titulo: 'Ciertos descartados', ancho: 150, alinearDerecha: true },
  { titulo: 'Cobertura', ancho: 100, alinearDerecha: true },
]

const COLUMNAS_CURVA: ColumnaTabla[] = [
  { titulo: 'Probabilidad que dio el modelo', anchoMinimo: 200 },
  { titulo: 'Casos', ancho: 80, alinearDerecha: true },
  { titulo: 'Probabilidad media', ancho: 150, alinearDerecha: true },
  { titulo: 'Eran ciertos', ancho: 120, alinearDerecha: true },
]

/** Lo técnico de la prueba queda cerrado: modelo, costo, error de Brier, umbrales en decimales y calibración. */
function DetalleTecnico({ medicion }: { medicion: Medicion }) {
  return (
    <details>
      <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 500, color: 'var(--texto)' }}>Detalle técnico</summary>
      <YStack gap={14} mt={12}>
        <Nota>
          {`Modelo: ${medicion.modelo ?? '—'}${medicion.proveedor ? ` (${medicion.proveedor})` : ''} · costo: ${
            medicion.costo === null ? '—' : `US$ ${medicion.costo.toFixed(4)}`
          }${medicion.tokensDeEntrada !== null ? ` · ${medicion.tokensDeEntrada} tokens de entrada` : ''} · casos con error: ${medicion.casosConError}`}
        </Nota>
        {(medicion.resultados ?? []).map((resultado) => {
          const filas: { nombre: string; umbrales: ConUmbrales }[] = []
          if (resultado.medido.actuales) {
            filas.push({ nombre: 'Los del protocolo', umbrales: resultado.medido.actuales })
          }
          if (resultado.medido.conLosSugeridos) {
            filas.push({ nombre: 'Los sugeridos', umbrales: resultado.medido.conLosSugeridos })
          }
          return (
            <YStack key={`${resultado.tipoDeSuceso}-${resultado.condicion}`} gap={8}>
              <Text fontFamily="$mono" fontSize={12} color="$textoSecundario">
                {`${resultado.tipoDeSuceso} · ${resultado.condicion} · Brier ${numero(resultado.medido.brier, 3)} (0 es perfecto; 0,25 es contestar siempre 0,5)`}
              </Text>
              {filas.length > 0 ? (
                <Tabla columnas={COLUMNAS_UMBRALES}>
                  {filas.map(({ nombre, umbrales }) => (
                    <FilaTabla key={nombre} columnas={COLUMNAS_UMBRALES} alto={52}>
                      <YStack flex={1} minW={0}>
                        <Text fontSize={13} color="$texto">
                          {nombre}
                        </Text>
                        <Text fontSize={12} color="$textoSecundario">
                          {`Actuar desde ${numero(umbrales.umbralActuar)} · preguntar desde ${numero(umbrales.umbralPreguntar)}`}
                        </Text>
                      </YStack>
                      <Text fontSize={13} color="$texto">{umbrales.actuan}</Text>
                      <Text fontSize={13} color="$texto">{`${umbrales.aciertosAlActuar} (${porcentaje(umbrales.precisionAlActuar)})`}</Text>
                      <Text fontSize={13} color="$texto">{umbrales.enDuda}</Text>
                      <Text fontSize={13} color="$texto">{umbrales.descartadas}</Text>
                      <Text fontSize={13} color="$texto">{umbrales.positivosDescartados}</Text>
                      <Text fontSize={13} color="$texto">{porcentaje(umbrales.cobertura)}</Text>
                    </FilaTabla>
                  ))}
                </Tabla>
              ) : null}
              {resultado.medido.curva.length > 0 ? (
                <Tabla columnas={COLUMNAS_CURVA}>
                  {resultado.medido.curva.map((tramo) => (
                    <FilaTabla key={tramo.desde} columnas={COLUMNAS_CURVA} alto={40}>
                      <Text fontSize={13} color="$texto">{`De ${numero(tramo.desde, 1)} a ${numero(tramo.hasta, 1)}`}</Text>
                      <Text fontSize={13} color="$texto">{tramo.casos}</Text>
                      <Text fontSize={13} color="$texto">{numero(tramo.probabilidadMedia)}</Text>
                      <Text fontSize={13} color="$texto">{porcentaje(tramo.frecuenciaReal)}</Text>
                    </FilaTabla>
                  ))}
                </Tabla>
              ) : null}
            </YStack>
          )
        })}
      </YStack>
    </details>
  )
}

function PruebasAnteriores({
  mediciones,
  elegidaId,
  onElegir,
}: {
  mediciones: Medicion[]
  elegidaId: number | null
  onElegir: (id: number) => void
}) {
  return (
    <Tarjeta titulo="Pruebas anteriores">
      {mediciones.slice(0, 12).map((medicion) => (
        <XStack key={medicion.id} items="center" gap={12} flexWrap="wrap" pt={10} borderTopWidth={1} borderColor="$borde">
          <Text width={130} fontFamily="$mono" fontSize={13} color="$texto">
            {fechaHoraCorta(medicion.creadaEn)}
          </Text>
          <Text width={150} fontSize={13} color="$fueraServicioTexto">
            {`${medicion.casosMedidos === medicion.casos ? medicion.casos : `${medicion.casosMedidos} de ${medicion.casos}`} casos · ${textoDelOrigen(medicion.origenDeLosCasos).toLowerCase()}`}
          </Text>
          <Text flex={1} minW={180} fontSize={13} color="$texto">
            {sigueCorriendo(medicion) ? 'En curso' : medicion.estado === 'FALLIDA' ? 'Se cortó' : resumenDe(medicion)}
          </Text>
          <Button size="$2" disabled={medicion.id === elegidaId} onPress={() => onElegir(medicion.id)}>
            <Button.Text color="$texto">{medicion.id === elegidaId ? 'Mostrando' : 'Ver'}</Button.Text>
          </Button>
        </XStack>
      ))}
    </Tarjeta>
  )
}

/**
 * PB-44: cuando una condición queda en duda, el agente busca en la norma y en emergencias cerradas parecidas. Para
 * buscar en la norma, sus extractos se preparan una vez; las emergencias se suman solas al cerrarse.
 */
function LoQueConsultaElAgente() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const norma = useQuery(normaQuery())
  const memoria = useQuery(memoriaDeCasosQuery())
  const indexar = useMutation(indexarLaNormaMutation(queryClient))

  return (
    <Tarjeta titulo="Lo que consulta el agente">
      <Nota>Cuando una condición queda en duda, el agente busca en la norma y en emergencias cerradas parecidas.</Nota>
      <XStack gap={16} flexWrap="wrap">
        <YStack flexGrow={1} flexBasis={260} minW={0} gap={8} p={14} rounded={10} bg="$fondo">
          <Text fontSize={14} fontWeight="600" color="$texto">
            Norma de ambulancias
          </Text>
          {norma.isPending ? (
            <Spinner size="small" />
          ) : norma.isError ? (
            <Nota>No se pudo leer el estado de la norma.</Nota>
          ) : (
            <>
              <Text fontSize={14} color="$fueraServicioTexto">
                {`${norma.data.extractos} extractos · ${norma.data.indexados} listos para buscar`}
              </Text>
              {!norma.data.busquedaEncendida ? <Nota>La búsqueda por parecido está apagada en el servidor.</Nota> : null}
            </>
          )}
          <BotonSecundario
            size="$3"
            self="flex-start"
            disabled={indexar.isPending || norma.data?.busquedaEncendida === false}
            icon={indexar.isPending ? <Spinner size="small" /> : undefined}
            onPress={() =>
              indexar.mutate(undefined, {
                onSuccess: (estado) => toast.show('Búsqueda en la norma lista', { message: `${estado.indexados} extractos listos.` }),
                onError: (error) =>
                  toast.show('No se pudo preparar', {
                    message:
                      codigoDeError(error) === 'EMBEDDINGS_NO_DISPONIBLES'
                        ? 'La búsqueda está apagada o el servicio de IA no responde.'
                        : mensajeDeError(error),
                  }),
              })
            }
          >
            <Button.Text color="$accionTexto">Preparar la búsqueda en la norma</Button.Text>
          </BotonSecundario>
          <Nota>Hace falta una vez, y de nuevo si cambian los textos de la norma.</Nota>
        </YStack>
        <YStack flexGrow={1} flexBasis={260} minW={0} gap={8} p={14} rounded={10} bg="$fondo">
          <Text fontSize={14} fontWeight="600" color="$texto">
            Emergencias cerradas
          </Text>
          {memoria.isPending ? (
            <Spinner size="small" />
          ) : memoria.isError ? (
            <Nota>No se pudo leer la memoria de casos.</Nota>
          ) : (
            <Text fontSize={14} color="$fueraServicioTexto">
              {`${memoria.data.casos} en la memoria · ${memoria.data.indexados} se pueden encontrar por parecido`}
            </Text>
          )}
          <Nota>Se suman solas, poco después de que cada emergencia se cierra.</Nota>
        </YStack>
      </XStack>
    </Tarjeta>
  )
}
