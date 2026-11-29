import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Button, H2, Paragraph, Spinner, Text, XStack, YStack } from 'tamagui'
import { nombreDeAmbulancia } from '../../shared/formato/ambulancia'
import { comoDia, fechaHora, tiempoDeSegundos } from '../../shared/formato/fechas'
import { Cifra, type ColorDeDato } from '../../shared/ui/Cifra'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar, MensajeDeCampo } from '../../shared/ui/EstadosDeCarga'
import { Segmentado } from '../../shared/ui/Segmentado'
import { FilaTabla, Tabla, TablaVacia, type ColumnaTabla } from '../../shared/ui/Tabla'
import { Rejilla } from '../../shared/ui/Rejilla'
import { TEXTO_ESTADO_INCIDENTE } from '../incidentes/textos'
import { TEXTO_ESTADO_TRASLADO } from '../traslados/textos'
import type { EstadoIncidente } from '../incidentes/api'
import type { EstadoTraslado } from '../traslados/api'
import type { ReporteDeOperacion } from './api'
import { descargarCsv } from './csv'
import { reporteDeOperacionQuery } from './queries'

const COLUMNAS_UNIDAD: ColumnaTabla[] = [
  { titulo: 'Ambulancia', anchoMinimo: 180 },
  { titulo: 'Emergencias', ancho: 110, alinearDerecha: true },
  { titulo: 'Traslados', ancho: 110, alinearDerecha: true },
  { titulo: 'De la toma a la llegada (mediana)', ancho: 230, alinearDerecha: true },
]

/** Cada estado final con el color que ya tiene en la app: verde se resolvió (aquí o afuera), ámbar sigue abierto, gris no hizo falta. */
const COLOR_INCIDENTE: Record<EstadoIncidente, ColorDeDato> = {
  ACTIVO: '$enAtencion',
  EN_ATENCION: '$enAtencion',
  ATENDIDO: '$disponible',
  ATENDIDO_EXTERNAMENTE: '$disponible',
  FALSA_ALARMA: '$fueraServicio',
  CANCELADO: '$fueraServicio',
}

/** Rojo solo para el traslado que se quedó sin ambulancia: es lo que hay que revisar. */
const COLOR_TRASLADO: Record<EstadoTraslado, ColorDeDato> = {
  PROGRAMADO: '$serieDos',
  BUSCANDO_UNIDAD: '$enAtencion',
  ASIGNADO: '$enAtencion',
  COMPLETADO: '$disponible',
  NO_REALIZADO: '$fueraServicio',
  NO_CUBIERTO: '$primario',
  CANCELADO: '$fueraServicio',
}

/** El backend rechaza un período de 366 días o más entre las dos fechas. */
const DIAS_MAXIMOS = 366

type Atajo = 'hoy' | 'semana' | 'mes' | 'elegir'
type Periodo = { desde: string; hasta: string }

function haceDias(dias: number) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() - dias)
  return comoDia(fecha)
}

function periodoDe(atajo: Exclude<Atajo, 'elegir'>): Periodo {
  if (atajo === 'hoy') {
    return { desde: haceDias(0), hasta: haceDias(0) }
  }
  if (atajo === 'semana') {
    return { desde: haceDias(6), hasta: haceDias(0) }
  }
  const hoy = new Date()
  return { desde: comoDia(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: comoDia(hoy) }
}

function diasEntre({ desde, hasta }: Periodo) {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000)
}

function tiempo(segundos: number | null) {
  return segundos === null ? '—' : tiempoDeSegundos(segundos)
}

/** "2026-11-28" → "28/11". */
function diaCorto(dia: string) {
  const [, mes, d] = dia.split('-')
  return `${d}/${mes}`
}

/** PB-22: cómo anduvo la operación en un período, con lo mismo para descargar en CSV. */
export function ReportesPage() {
  const [atajo, setAtajo] = useState<Atajo>('semana')
  const [elegido, setElegido] = useState<Periodo>(periodoDe('semana'))
  const periodo = atajo === 'elegir' ? elegido : periodoDe(atajo)
  const problema =
    !periodo.desde || !periodo.hasta
      ? 'Elige las dos fechas.'
      : periodo.desde > periodo.hasta
        ? 'La fecha final no puede ser anterior a la inicial.'
        : diasEntre(periodo) >= DIAS_MAXIMOS
          ? 'El período no puede pasar de un año.'
          : null
  const consulta = useQuery({ ...reporteDeOperacionQuery(periodo.desde, periodo.hasta), enabled: problema === null })

  return (
    <>
      <EncabezadoPagina
        titulo="Reportes"
        descripcion="Cuántas emergencias y traslados hubo, cómo terminaron y cuánto tardaron, en el período que elijas."
        accion={
          <Button
            size="$4"
            variant="outlined"
            disabled={problema !== null || !consulta.data || consulta.isPlaceholderData}
            onPress={() => consulta.data && descargarCsv(consulta.data)}
          >
            <Button.Text color="$texto">Descargar CSV</Button.Text>
          </Button>
        }
      />

      <YStack gap={12}>
        <XStack gap={12} items="center" flexWrap="wrap">
          <Segmentado
            etiqueta="Período"
            valor={atajo}
            onCambiar={(valor) => {
              if (valor === 'elegir') {
                setElegido(periodo)
              }
              setAtajo(valor)
            }}
            opciones={[
              { valor: 'hoy', etiqueta: 'Hoy' },
              { valor: 'semana', etiqueta: 'Últimos 7 días' },
              { valor: 'mes', etiqueta: 'Este mes' },
              { valor: 'elegir', etiqueta: 'Elegir fechas' },
            ]}
          />
          {consulta.isFetching ? <Spinner size="small" color="$textoSecundario" /> : null}
        </XStack>
        {atajo === 'elegir' ? (
          <XStack gap={12} items="flex-end" flexWrap="wrap">
            <CampoFecha etiqueta="Desde" valor={elegido.desde} onCambiar={(desde) => setElegido((p) => ({ ...p, desde }))} />
            <CampoFecha etiqueta="Hasta" valor={elegido.hasta} onCambiar={(hasta) => setElegido((p) => ({ ...p, hasta }))} />
          </XStack>
        ) : null}
        {problema ? <MensajeDeCampo texto={problema} /> : null}
      </YStack>

      {problema ? null : consulta.isPending ? (
        <Cargando texto="Armando el reporte…" />
      ) : consulta.isError ? (
        <ErrorAlCargar error={consulta.error} onReintentar={() => consulta.refetch()} />
      ) : (
        <Contenido reporte={consulta.data} />
      )}
    </>
  )
}

function Contenido({ reporte }: { reporte: ReporteDeOperacion }) {
  const t = reporte.tiemposDeEmergencia
  const p = reporte.puntualidadDeTraslados
  const porEstado = reporte.emergencias.porEstado

  return (
    <YStack gap={20}>
      <Text fontSize={12} color="$textoSecundario">
        {`Del ${reporte.desde} al ${reporte.hasta} · generado el ${fechaHora(reporte.generadoEn)}`}
      </Text>

      <Rejilla anchoMinimo={180}>
        <Cifra
          etiqueta="Emergencias"
          color="$texto"
          valor={String(reporte.emergencias.total)}
          detalle={`${porEstado.ATENDIDO} atendidas · ${porEstado.FALSA_ALARMA} falsas alarmas`}
        />
        <Cifra
          etiqueta="Tiempo de respuesta (mediana)"
          valor={tiempo(t.hastaLaLlegada.medianaSegundos)}
          detalle={
            t.hastaLaLlegada.medidos === 0
              ? 'Ningún caso con llegada registrada'
              : `Promedio ${tiempo(t.hastaLaLlegada.promedioSegundos)} · ${t.hastaLaLlegada.medidos} casos medidos`
          }
        />
        <Cifra
          etiqueta="Traslados"
          color="$serieDos"
          valor={String(reporte.traslados.total)}
          detalle={`${p.aTiempo} a tiempo · ${p.tarde} tarde · ${p.sinDato} sin dato`}
        />
        <Cifra
          etiqueta="Emergencias sin ambulancia"
          color={t.sinUnidad > 0 ? '$primario' : '$disponible'}
          valor={String(t.sinUnidad)}
          detalle={`Ninguna la tomó. Otras ${t.sinLlegada} sin llegada registrada.`}
        />
      </Rejilla>

      <Seccion titulo="Por día">
        <BarrasPorDia dias={reporte.porDia} />
      </Seccion>

      <XStack gap={16} flexWrap="wrap">
        <Seccion titulo="Cómo terminaron las emergencias" enFila>
          <BarrasDeEstados
            total={reporte.emergencias.total}
            filas={Object.entries(reporte.emergencias.porEstado).map(([estado, n]) => ({
              etiqueta: TEXTO_ESTADO_INCIDENTE[estado as EstadoIncidente],
              color: COLOR_INCIDENTE[estado as EstadoIncidente],
              n,
            }))}
          />
        </Seccion>
        <Seccion titulo="Cómo terminaron los traslados" enFila>
          <BarraApilada
            etiqueta="Puntualidad"
            partes={[
              { etiqueta: 'A tiempo', n: p.aTiempo, color: '$disponible' },
              { etiqueta: 'Tarde', n: p.tarde, color: '$enAtencion' },
              { etiqueta: 'Sin dato', n: p.sinDato, color: '$fueraServicio' },
            ]}
          />
          <BarrasDeEstados
            total={reporte.traslados.total}
            filas={Object.entries(reporte.traslados.porEstado).map(([estado, n]) => ({
              etiqueta: TEXTO_ESTADO_TRASLADO[estado as EstadoTraslado],
              color: COLOR_TRASLADO[estado as EstadoTraslado],
              n,
            }))}
          />
        </Seccion>
      </XStack>

      <Seccion titulo="Por ambulancia" ayuda="Solo las que salieron en el período. El tiempo va de que la ambulancia toma la emergencia a que llega.">
        <Tabla columnas={COLUMNAS_UNIDAD}>
          {reporte.porUnidad.length === 0 ? (
            <TablaVacia>Ninguna ambulancia salió en este período.</TablaVacia>
          ) : (
            reporte.porUnidad.map((unidad) => (
              <FilaTabla key={unidad.placa} columnas={COLUMNAS_UNIDAD} alto={44}>
                <Text fontSize={14} fontWeight="500" color="$texto">
                  {nombreDeAmbulancia(unidad.placa)}
                </Text>
                <Numero valor={unidad.emergencias} />
                <Numero valor={unidad.traslados} />
                <Text fontSize={14} color="$texto" text="right">
                  {tiempo(unidad.hastaLaLlegada.medianaSegundos)}
                </Text>
              </FilaTabla>
            ))
          )}
        </Tabla>
      </Seccion>

      <details style={{ background: 'var(--superficie)', border: '1px solid var(--borde)', borderRadius: 12, padding: '14px 20px' }}>
        <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 600, color: 'var(--texto)' }}>Cómo se contó</summary>
        <YStack gap={6} pt={10}>
          {reporte.criterio.map((frase) => (
            <Paragraph key={frase} fontSize={13} lineHeight={19} color="$fueraServicioTexto">
              {frase}
            </Paragraph>
          ))}
        </YStack>
      </details>
    </YStack>
  )
}

/**
 * Emergencias y traslados por día, en barras. Con muchos días se rotula uno de cada tantos para que las fechas no se
 * pisen, y si no entra, scrollea de costado; cada día dice sus números al lector de pantalla.
 */
function BarrasPorDia({ dias }: { dias: ReporteDeOperacion['porDia'] }) {
  const maximo = Math.max(1, ...dias.map((d) => Math.max(d.emergencias, d.traslados)))
  const cadaCuantos = Math.ceil(dias.length / 12)
  const ALTO = 140

  return (
    <YStack gap={10}>
      <XStack gap={16} flexWrap="wrap">
        <Leyenda color="$texto" texto="Emergencias" />
        <Leyenda color="$serieDos" texto="Traslados" />
      </XStack>
      <YStack style={{ overflowX: 'auto', overflowY: 'hidden' }}>
        <XStack gap={6} items="flex-end" minW={dias.length * 30}>
          {dias.map((dia, i) => (
            <YStack
              key={dia.dia}
              flex={1}
              minW={24}
              gap={6}
              items="center"
              aria-label={`${diaCorto(dia.dia)}: ${dia.emergencias} emergencias, ${dia.traslados} traslados`}
            >
              <XStack height={ALTO} items="flex-end" gap={2}>
                <Barra alto={(dia.emergencias / maximo) * ALTO} color="$texto" />
                <Barra alto={(dia.traslados / maximo) * ALTO} color="$serieDos" />
              </XStack>
              <Text fontSize={11} lineHeight={14} color="$textoSecundario" opacity={i % cadaCuantos === 0 ? 1 : 0}>
                {diaCorto(dia.dia)}
              </Text>
            </YStack>
          ))}
        </XStack>
      </YStack>
    </YStack>
  )
}

function Barra({ alto, color }: { alto: number; color: ColorDeDato }) {
  return <YStack width={9} height={Math.max(alto, 1)} bg={color} rounded={2} />
}

function Leyenda({ color, texto }: { color: ColorDeDato; texto: string }) {
  return (
    <XStack items="center" gap={6}>
      <XStack width={10} height={10} rounded={2} bg={color} />
      <Text fontSize={12} color="$fueraServicioTexto">
        {texto}
      </Text>
    </XStack>
  )
}

/** Cada estado final como una barra del largo de su parte del total, con el número al lado. */
function BarrasDeEstados({ total, filas }: { total: number; filas: { etiqueta: string; n: number; color: ColorDeDato }[] }) {
  return (
    <YStack gap={10}>
      {filas.map(({ etiqueta, n, color }) => (
        <YStack key={etiqueta} gap={4}>
          <XStack justify="space-between" gap={12}>
            <XStack items="center" gap={8}>
              <XStack width={8} height={8} rounded={999} bg={color} />
              <Text fontSize={13} color="$texto">
                {etiqueta}
              </Text>
            </XStack>
            <Text fontFamily="$mono" fontSize={13} fontWeight="500" color="$texto">
              {n}
            </Text>
          </XStack>
          <XStack height={6} rounded={999} bg="$fondo">
            <XStack height={6} rounded={999} bg={color} width={`${total === 0 ? 0 : (n / total) * 100}%`} />
          </XStack>
        </YStack>
      ))}
    </YStack>
  )
}

/** Partes de un total en una sola barra, con la leyenda y los números debajo. */
function BarraApilada({ etiqueta, partes }: { etiqueta: string; partes: { etiqueta: string; n: number; color: ColorDeDato }[] }) {
  const total = partes.reduce((suma, parte) => suma + parte.n, 0)
  return (
    <YStack gap={8} pb={4}>
      <Text fontSize={12} fontWeight="600" color="$textoSecundario">
        {etiqueta}
      </Text>
      <XStack height={10} rounded={999} overflow="hidden" bg="$fondo" gap={total === 0 ? 0 : 2}>
        {partes.map((parte) =>
          parte.n > 0 ? <XStack key={parte.etiqueta} height={10} bg={parte.color} flexGrow={parte.n} flexBasis={0} /> : null,
        )}
      </XStack>
      <XStack gap={16} flexWrap="wrap">
        {partes.map((parte) => (
          <XStack key={parte.etiqueta} items="center" gap={6}>
            <XStack width={8} height={8} rounded={999} bg={parte.color} />
            <Text fontSize={12} color="$fueraServicioTexto">
              {`${parte.etiqueta} `}
              <Text fontFamily="$mono" fontSize={12} fontWeight="500" color="$texto">
                {parte.n}
              </Text>
            </Text>
          </XStack>
        ))}
      </XStack>
    </YStack>
  )
}

function CampoFecha({ etiqueta, valor, onCambiar }: { etiqueta: string; valor: string; onCambiar: (valor: string) => void }) {
  const id = `fecha-${etiqueta.toLowerCase()}`
  return (
    <YStack gap={4}>
      <Text render="label" htmlFor={id} fontSize={12} fontWeight="500" color="$textoSecundario">
        {etiqueta}
      </Text>
      <input
        id={id}
        type="date"
        value={valor}
        onChange={(e) => onCambiar(e.currentTarget.value)}
        style={{
          height: 40,
          padding: '0 10px',
          borderRadius: 8,
          border: '1px solid var(--bordeFuerte)',
          background: 'var(--superficie)',
          color: 'var(--texto)',
          font: 'inherit',
          fontSize: 14,
        }}
      />
    </YStack>
  )
}

/** `enFila` reparte el ancho con las secciones de al lado. */
function Seccion({ titulo, ayuda, enFila = false, children }: { titulo: string; ayuda?: string; enFila?: boolean; children: ReactNode }) {
  return (
    <YStack flex={enFila ? 1 : undefined} minW={enFila ? 260 : 0} gap={12} bg="$superficie" borderWidth={1} borderColor="$borde" rounded={12} p={20}>
      <YStack gap={2}>
        <H2 color="$texto" fontSize={16} lineHeight={22} fontWeight="600">
          {titulo}
        </H2>
        {ayuda ? (
          <Text fontSize={12} lineHeight={16} color="$textoSecundario">
            {ayuda}
          </Text>
        ) : null}
      </YStack>
      {children}
    </YStack>
  )
}

function Numero({ valor }: { valor: number }) {
  return (
    <Text fontFamily="$mono" fontSize={14} color={valor === 0 ? '$textoSecundario' : '$texto'} text="right">
      {valor}
    </Text>
  )
}
