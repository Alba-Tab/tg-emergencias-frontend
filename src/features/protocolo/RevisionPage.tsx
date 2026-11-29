import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Paragraph, Spinner, Text, XStack, YStack } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { Insignia, type TonoInsignia } from '../../shared/ui/Insignia'
import type { PropuestaDelAnalista, Protocolo, RevisionDelProtocolo, TipoDePropuesta } from './api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { Desplegable, TextoBotonPrincipal, Volver } from './piezas'
import { pedirRevisionMutation, protocoloVigenteQuery, revisionesDelProtocoloQuery, revisionSigueCorriendo } from './queries'

const TIPO_DE_PROPUESTA: Record<TipoDePropuesta, string> = {
  AJUSTAR_UMBRAL: 'Ajustar qué tan seguro tiene que estar',
  CAMBIAR_PREGUNTA: 'Cambiar la pregunta',
  CAMBIAR_RESPUESTA: 'Cambiar lo que se manda',
  AGREGAR_CONDICION: 'Agregar una regla',
  QUITAR_CONDICION: 'Quitar una regla',
  OTRA: 'Otra mejora',
}

const ESTADO: Record<RevisionDelProtocolo['estado'], { texto: string; tono: TonoInsignia }> = {
  PENDIENTE: { texto: 'En cola', tono: 'contorno' },
  EN_CURSO: { texto: 'Revisando', tono: 'contorno' },
  HECHA: { texto: 'Terminada', tono: 'gris' },
  FALLIDA: { texto: 'No se pudo terminar', tono: 'gris' },
}

/**
 * El analista mira cómo funcionó el protocolo vigente en los casos reales y propone mejoras, cada una con los hechos
 * contados y la norma en que se apoya. Ninguna propuesta cambia nada sola: una persona la aplica en el borrador.
 */
export function RevisionPage() {
  const queryClient = useQueryClient()
  const vigente = useQuery(protocoloVigenteQuery())
  const revisiones = useQuery(revisionesDelProtocoloQuery())
  const pedir = useMutation(pedirRevisionMutation(queryClient))
  const [problema, setProblema] = useState<string | null>(null)
  const [ultima, ...anteriores] = revisiones.data ?? []
  const corriendo = ultima ? revisionSigueCorriendo(ultima) : false

  function pedirAhora() {
    setProblema(null)
    pedir.mutate(undefined, {
      onError: (error) =>
        setProblema(
          codigoDeError(error) === 'ANALISTA_NO_DISPONIBLE'
            ? 'El analista está apagado, así que no puede revisar. Lo enciende quien administra el servidor.'
            : codigoDeError(error) === 'PROTOCOLO_INVALIDO'
              ? 'No hay un protocolo publicado para revisar.'
              : mensajeDeError(error),
        ),
    })
  }

  return (
    <>
      <Volver a="/protocolo" texto="Protocolo vigente" />
      <EncabezadoPagina
        titulo="Revisión del analista"
        descripcion="Mira cómo funcionó el protocolo vigente en los casos reales y propone mejoras. Ninguna propuesta cambia el protocolo: la aplica una persona en el borrador."
        accion={
          <BotonPrincipal size="$4" disabled={pedir.isPending || corriendo || !vigente.data} icon={pedir.isPending || corriendo ? <Spinner color="$accionSobre" /> : undefined} onPress={pedirAhora}>
            <TextoBotonPrincipal>{corriendo ? 'Revisando…' : 'Pedir una revisión'}</TextoBotonPrincipal>
          </BotonPrincipal>
        }
      />

      {problema ? (
        <YStack gap={4} p={16} rounded={12} borderWidth={1} borderColor="$bordeFuerte" bg="$superficie" maxW={760} role="alert">
          <Text fontSize={14} fontWeight="600" color="$texto">
            No se pidió la revisión
          </Text>
          <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
            {problema}
          </Paragraph>
        </YStack>
      ) : null}

      {revisiones.isPending || vigente.isPending ? (
        <Cargando texto="Cargando las revisiones…" />
      ) : revisiones.isError ? (
        <ErrorAlCargar error={revisiones.error} onReintentar={() => revisiones.refetch()} />
      ) : !vigente.data ? (
        <Paragraph color="$textoSecundario" fontSize={14}>
          El analista revisa el protocolo vigente, y todavía no hay uno publicado.
        </Paragraph>
      ) : !ultima ? (
        <Paragraph color="$textoSecundario" fontSize={14}>
          Todavía no se pidió ninguna revisión.
        </Paragraph>
      ) : (
        <YStack gap={20} maxW={860}>
          <TarjetaDeRevision revision={ultima} protocolo={vigente.data} />
          {anteriores.length > 0 ? (
            <Desplegable titulo={`Revisiones anteriores (${anteriores.length})`}>
              {anteriores.map((revision) => (
                <TarjetaDeRevision key={revision.id} revision={revision} protocolo={vigente.data as Protocolo} />
              ))}
            </Desplegable>
          ) : null}
        </YStack>
      )}
    </>
  )
}

function TarjetaDeRevision({ revision, protocolo }: { revision: RevisionDelProtocolo; protocolo: Protocolo }) {
  const estado = ESTADO[revision.estado]
  const propuestas = revision.propuestas ?? []
  return (
    <YStack gap={14} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
      <XStack items="center" gap={10} flexWrap="wrap">
        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
        <Text fontSize={13} color="$fueraServicioTexto">
          {`Pedida el ${fechaHoraCorta(revision.creadaEn)} · sobre la versión ${revision.versionDelProtocolo}`}
        </Text>
        {revision.versionDelProtocolo !== protocolo.version ? <Insignia tono="contorno">De una versión anterior</Insignia> : null}
      </XStack>

      {revisionSigueCorriendo(revision) ? (
        <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
          Corre en segundo plano: puedes salir de esta pantalla y volver después.
        </Paragraph>
      ) : null}

      {revision.nota ? (
        <Paragraph fontSize={14} lineHeight={20} color="$texto">
          {revision.nota}
        </Paragraph>
      ) : null}

      {revision.estado === 'HECHA' && propuestas.length === 0 && !revision.nota ? (
        <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
          No encontró nada que proponer.
        </Paragraph>
      ) : null}

      {propuestas.map((propuesta, indice) => (
        <Propuesta key={indice} propuesta={propuesta} protocolo={protocolo} revision={revision} />
      ))}

      {revision.estado === 'HECHA' ? (
        <Text fontSize={12} lineHeight={17} color="$textoSecundario">
          {[
            `Se apoyó en ${(revision.hechos ?? []).length} hechos contados en los casos.`,
            revision.descartadas > 0
              ? `${revision.descartadas === 1 ? 'Descartó 1 propuesta' : `Descartó ${revision.descartadas} propuestas`} por no tener respaldo suficiente.`
              : null,
          ]
            .filter(Boolean)
            .join(' ')}
        </Text>
      ) : null}
    </YStack>
  )
}

function Propuesta({ propuesta, protocolo, revision }: { propuesta: PropuestaDelAnalista; protocolo: Protocolo; revision: RevisionDelProtocolo }) {
  const tipo = protocolo.tipos.find((uno) => uno.codigo === propuesta.tipoDeSuceso)
  const condicion = tipo?.condiciones.find((una) => una.codigo === propuesta.condicion)
  // Los hechos llegan por su identificador: se muestran con su texto y cuántos casos los respaldan.
  const hechos = propuesta.hechos.map((hecho) => {
    const contado = revision.hechos?.find((uno) => uno.id === hecho)
    return contado ? `${contado.texto} (${contado.casos} ${contado.casos === 1 ? 'caso' : 'casos'})` : hecho
  })

  return (
    <YStack gap={8} pt={14} borderTopWidth={1} borderColor="$borde">
      <XStack items="center" gap={8} flexWrap="wrap">
        <Insignia tono="contorno">{TIPO_DE_PROPUESTA[propuesta.tipo] ?? propuesta.tipo}</Insignia>
        <Text fontSize={13} color="$fueraServicioTexto">
          {[tipo?.nombre ?? propuesta.tipoDeSuceso, condicion?.enunciado ?? propuesta.condicion].filter(Boolean).join(' › ')}
        </Text>
      </XStack>
      <Text fontSize={15} lineHeight={22} fontWeight="600" color="$texto">
        {propuesta.propuesta}
      </Text>
      <Paragraph fontSize={14} lineHeight={20} color="$texto">
        {`Por qué: ${propuesta.porQue}`}
      </Paragraph>
      {hechos.length > 0 || propuesta.norma.length > 0 ? (
        <YStack gap={2}>
          <Text fontSize={12} fontWeight="600" color="$fueraServicioTexto">
            En qué se apoya
          </Text>
          {hechos.map((hecho) => (
            <Paragraph key={hecho} fontSize={13} lineHeight={18} color="$fueraServicioTexto">
              {`· ${hecho}`}
            </Paragraph>
          ))}
          {propuesta.norma.map((cita) => (
            <Paragraph key={cita} fontSize={13} lineHeight={18} color="$fueraServicioTexto">
              {`· Norma: ${cita}`}
            </Paragraph>
          ))}
        </YStack>
      ) : null}
      <XStack gap={12} items="center" flexWrap="wrap">
        {tipo ? (
          <Link to="/protocolo/borrador" search={{ tipo: tipo.codigo, condicion: condicion?.codigo }}>
            <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
              {condicion ? 'Editar esa regla en el borrador' : 'Abrir ese tipo en el borrador'}
            </Text>
          </Link>
        ) : null}
        <Text fontSize={12} color="$textoSecundario">
          La aplica una persona; nada cambia solo.
        </Text>
      </XStack>
    </YStack>
  )
}
