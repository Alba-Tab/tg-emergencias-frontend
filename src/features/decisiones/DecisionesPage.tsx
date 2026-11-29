import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { H2, Paragraph, Text, XStack, YStack } from 'tamagui'
import { hora } from '../../shared/formato/fechas'
import { useAhora } from '../../shared/reloj/useAhora'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Segmentado } from '../../shared/ui/Segmentado'
import type { Derivacion, EstadoDerivacion } from '../coordinacion/api'
import { derivacionesPorAtenderQuery, historialDeDerivacionesQuery } from '../coordinacion/queries'
import { TEXTO_DE_LA_OPCION } from '../coordinacion/textos'
import { pendientesPorUrgencia, vencidasSinVer } from './orden'
import { TarjetaDeDecision } from './TarjetaDeDecision'
import { asuntoDe } from './textos'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'

type Filtro = 'TODAS' | Exclude<EstadoDerivacion, 'ABIERTA'>

const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: 'TODAS', etiqueta: 'Todas' },
  { valor: 'RESUELTA', etiqueta: 'Respondiste tú' },
  { valor: 'VENCIDA', etiqueta: 'Vencieron sin respuesta' },
  { valor: 'RETIRADA', etiqueta: 'Ya no hizo falta' },
]

/** Cómo terminó cada una, dicho como lo leería quien revisa el turno. */
function comoTermino(derivacion: Derivacion) {
  const opcion = derivacion.opcionElegida ? TEXTO_DE_LA_OPCION[derivacion.opcionElegida] : null
  switch (derivacion.estado) {
    case 'RESUELTA':
      return { resultado: opcion ?? 'Respondida', quien: derivacion.resueltaPor ?? 'La central' }
    case 'VENCIDA':
      // Al vencer se aplica la opción segura: no la elige el agente.
      return { resultado: opcion ? `Se aplicó: ${opcion}` : 'Venció', quien: 'Nadie respondió a tiempo' }
    default:
      return { resultado: 'Ya no hacía falta decidir', quien: 'El caso se cerró o llegó la primera ambulancia' }
  }
}

function esDeHoy(iso: string, ahora: number) {
  return new Date(iso).toDateString() === new Date(ahora).toDateString()
}

export function DecisionesPage() {
  const derivaciones = useQuery(derivacionesPorAtenderQuery())
  const historial = useQuery(historialDeDerivacionesQuery())
  const ahora = useAhora()
  const [filtro, setFiltro] = useState<Filtro>('TODAS')

  const deHoy = (historial.data ?? []).filter(
    (derivacion) =>
      derivacion.estado !== 'ABIERTA' &&
      esDeHoy(derivacion.creadaEn, ahora) &&
      (filtro === 'TODAS' || derivacion.estado === filtro),
  )
  const paginado = usePaginaLocal(deHoy, 15, filtro)
  const pendientes = pendientesPorUrgencia(derivaciones.data ?? [])
  const vencidas = vencidasSinVer(derivaciones.data ?? [])
  const paginaDeVencidas = usePaginaLocal(vencidas, 5)

  return (
    <>
      <EncabezadoPagina
        titulo="Decisiones"
        descripcion="El agente coordina solo. Aquí llega lo que necesita de una persona."
      />

      <YStack gap={12} maxW={720}>
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          {pendientes.length === 0 ? 'Esperan tu respuesta' : `Esperan tu respuesta (${pendientes.length})`}
        </H2>
        <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
          Primero la emergencia de mayor prioridad y, entre iguales, la que vence antes.
        </Paragraph>
        {derivaciones.isPending ? (
          <Cargando texto="Cargando las decisiones…" />
        ) : derivaciones.isError ? (
          <ErrorAlCargar error={derivaciones.error} onReintentar={() => derivaciones.refetch()} />
        ) : pendientes.length === 0 ? (
          <YStack p={24} rounded={12} borderWidth={1} borderStyle="dashed" borderColor="$bordeFuerte" items="center" gap={4}>
            <Text fontSize={14} fontWeight="600" color="$texto">
              Nada espera respuesta
            </Text>
            <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario" text="center">
              Cuando el agente necesite ayuda, aparece aquí y arriba de cualquier pantalla.
            </Paragraph>
          </YStack>
        ) : (
          pendientes.map((derivacion) => <TarjetaDeDecision key={derivacion.id} derivacion={derivacion} ahora={ahora} />)
        )}
      </YStack>

      {vencidas.length > 0 ? (
        <YStack gap={12} maxW={720}>
          <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
            {`Vencieron sin que nadie las viera (${vencidas.length})`}
          </H2>
          <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
            Ya se aplicó la opción segura. Revísalas y márcalas como vistas.
          </Paragraph>
          {paginaDeVencidas.visibles.map((derivacion) => (
            <TarjetaDeDecision key={derivacion.id} derivacion={derivacion} ahora={ahora} />
          ))}
          <Paginacion
            pagina={paginaDeVencidas.pagina}
            totalPaginas={paginaDeVencidas.totalPaginas}
            totalElementos={paginaDeVencidas.totalElementos}
            enEstaPagina={paginaDeVencidas.visibles.length}
            desde={paginaDeVencidas.desde}
            nombre={['vencida', 'vencidas']}
            onIrA={paginaDeVencidas.irA}
          />
        </YStack>
      ) : null}

      <YStack render="section" gap={12}>
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          Hoy
        </H2>
        <Segmentado etiqueta="Qué decisiones ver" opciones={FILTROS} valor={filtro} onCambiar={setFiltro} />
        {historial.isPending ? (
          <Cargando texto="Cargando lo decidido hoy…" />
        ) : historial.isError ? (
          <ErrorAlCargar error={historial.error} onReintentar={() => historial.refetch()} />
        ) : deHoy.length === 0 ? (
          <Paragraph fontSize={14} color="$textoSecundario">
            Nada por aquí todavía.
          </Paragraph>
        ) : (
          <YStack render="ul" m={0} p={0} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
            {paginado.visibles.map((derivacion, indice) => {
              const { resultado, quien } = comoTermino(derivacion)
              return (
                <XStack
                  key={derivacion.id}
                  render="li"
                  gap={16}
                  px={20}
                  py={14}
                  flexWrap="wrap"
                  items="flex-start"
                  borderTopWidth={indice === 0 ? 0 : 1}
                  borderColor="$borde"
                >
                  <Text width={52} shrink={0} fontFamily="$mono" fontSize={13} color="$textoSecundario">
                    {hora(derivacion.creadaEn)}
                  </Text>
                  <YStack flexGrow={2} flexShrink={1} flexBasis={240} minW={0} gap={2}>
                    <Text fontSize={14} fontWeight="500" color="$texto">
                      {asuntoDe(derivacion)}
                    </Text>
                    <Link to="/incidentes/$incidenteId" params={{ incidenteId: derivacion.incidenteId }}>
                      <Text fontSize={13} color="$texto" textDecorationLine="underline">
                        Ver el caso
                      </Text>
                    </Link>
                  </YStack>
                  <YStack flexGrow={1} flexShrink={1} flexBasis={220} minW={0} gap={2}>
                    <Text fontSize={14} color="$texto">
                      {resultado}
                    </Text>
                    <Text fontSize={12} lineHeight={16} color="$textoSecundario">
                      {quien}
                    </Text>
                    {derivacion.nota ? (
                      <Text fontSize={12} lineHeight={16} color="$textoSecundario">
                        {`Nota: ${derivacion.nota}`}
                      </Text>
                    ) : null}
                  </YStack>
                </XStack>
              )
            })}
          </YStack>
        )}
        <Paginacion
          pagina={paginado.pagina}
          totalPaginas={paginado.totalPaginas}
          totalElementos={paginado.totalElementos}
          enEstaPagina={paginado.visibles.length}
          desde={paginado.desde}
          nombre={['decisión', 'decisiones']}
          onIrA={paginado.irA}
        />
      </YStack>
    </>
  )
}
