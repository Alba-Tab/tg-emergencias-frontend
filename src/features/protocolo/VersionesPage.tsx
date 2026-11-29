import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { Paragraph, Text, XStack, YStack } from 'tamagui'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia } from '../../shared/ui/Insignia'
import type { Protocolo } from './api'
import { Volver } from './piezas'
import { versionDelProtocoloQuery, versionesDelProtocoloQuery } from './queries'
import { VistaDelProtocolo } from './VistaDelProtocolo'
import { Paginacion } from '../../shared/paginacion/Paginacion'
import { usePaginaLocal } from '../../shared/paginacion/usePaginaLocal'

const ESTADO: Record<Protocolo['estado'], string> = { VIGENTE: 'Vigente', RETIRADO: 'Retirada', BORRADOR: 'Borrador' }

/**
 * Todas las versiones del protocolo. Las retiradas no se borran: los casos que las usaron las siguen señalando.
 */
export function VersionesPage() {
  const versiones = useQuery(versionesDelProtocoloQuery())
  const paginado = usePaginaLocal([...(versiones.data ?? [])].sort((a, b) => b.version - a.version), 10)

  return (
    <>
      <Volver a="/protocolo" texto="Protocolo vigente" />
      <EncabezadoPagina titulo="Versiones del protocolo" descripcion="Cada publicación es una versión nueva. Una versión publicada no se edita." />
      {versiones.isPending ? (
        <Cargando texto="Cargando las versiones…" />
      ) : versiones.isError ? (
        <ErrorAlCargar error={versiones.error} onReintentar={() => versiones.refetch()} />
      ) : versiones.data.length === 0 ? (
        <Paragraph color="$textoSecundario" fontSize={14}>
          Todavía no hay ninguna versión.
        </Paragraph>
      ) : (
        <YStack gap={0} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" maxW={960}>
          {paginado.visibles.map((version, indice) => (
              <XStack key={version.id} gap={16} px={20} py={14} items="center" flexWrap="wrap" borderTopWidth={indice === 0 ? 0 : 1} borderColor="$borde">
                <YStack width={150} gap={4}>
                  <Text fontSize={15} fontWeight="600" color="$texto">
                    {`Versión ${version.version}`}
                  </Text>
                  <Insignia tono={version.estado === 'VIGENTE' ? 'contorno' : 'gris'}>{ESTADO[version.estado]}</Insignia>
                </YStack>
                <YStack flex={1} minW={220} gap={2}>
                  <Text fontSize={13} color="$fueraServicioTexto">
                    {version.publicadoEn ? `Publicada el ${fechaHoraCorta(version.publicadoEn)}` : `Abierta el ${fechaHoraCorta(version.creadoEn)}, sin publicar`}
                    {` · ${version.cantidadDeTipos} tipos de suceso`}
                  </Text>
                  <Paragraph fontSize={14} lineHeight={20} color={version.nota ? '$texto' : '$textoSecundario'}>
                    {version.nota ?? 'Sin nota.'}
                  </Paragraph>
                </YStack>
                {version.estado === 'BORRADOR' ? (
                  <Link to="/protocolo/borrador">
                    <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
                      Ver el borrador
                    </Text>
                  </Link>
                ) : (
                  <Link to="/protocolo/versiones/$protocoloId" params={{ protocoloId: version.id }}>
                    <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
                      Ver
                    </Text>
                  </Link>
                )}
              </XStack>
            ))}
        </YStack>
      )}
      <Paginacion
        pagina={paginado.pagina}
        totalPaginas={paginado.totalPaginas}
        totalElementos={paginado.totalElementos}
        enEstaPagina={paginado.visibles.length}
        desde={paginado.desde}
        nombre={['versión', 'versiones']}
        onIrA={paginado.irA}
      />
    </>
  )
}

/** Una versión, tal como quedó publicada: para leer. */
export function VersionPage() {
  const { protocoloId } = useParams({ from: '/protegida/protocolo/versiones/$protocoloId' })
  const version = useQuery({ ...versionDelProtocoloQuery(protocoloId), enabled: Number.isSafeInteger(protocoloId) })

  return (
    <>
      <Volver a="/protocolo/versiones" texto="Versiones del protocolo" />
      {!Number.isSafeInteger(protocoloId) ? (
        <Paragraph color="$textoSecundario" fontSize={14}>
          Esa versión no existe.
        </Paragraph>
      ) : version.isPending ? (
        <Cargando texto="Cargando la versión…" />
      ) : version.isError ? (
        <ErrorAlCargar error={version.error} onReintentar={() => version.refetch()} />
      ) : (
        <>
          <EncabezadoPagina
            titulo={`Versión ${version.data.version} · ${ESTADO[version.data.estado]}`}
            descripcion={
              version.data.publicadoEn
                ? `Publicada el ${fechaHoraCorta(version.data.publicadoEn)}. ${version.data.nota ?? ''}`.trim()
                : (version.data.nota ?? 'Sin publicar.')
            }
          />
          <VistaDelProtocolo protocolo={version.data} />
        </>
      )}
    </>
  )
}
