import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { H2, Paragraph, Spinner, Text, XStack, YStack } from 'tamagui'
import { ErrorApi, mensajeDeError } from '../../shared/api/cliente'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import type { Protocolo } from './api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { Campo, ListaDeCambios, TextoBotonPrincipal, Volver } from './piezas'
import { SinBorrador } from './ProtocoloPage'
import { borradorDeProtocoloQuery, guardarBorradorMutation, protocoloVigenteQuery, publicarBorradorMutation } from './queries'
import { cambiosEntre, erroresDelServidor, LIMITES } from './reglas'

/**
 * Revisar y publicar el borrador. Publicar lo hace vigente y retira el anterior en el mismo paso; desde ese momento
 * rige para las emergencias nuevas. Los casos abiertos siguen con su versión.
 */
export function PublicarPage() {
  const vigente = useQuery(protocoloVigenteQuery())
  const borrador = useQuery(borradorDeProtocoloQuery())
  const [publicado, setPublicado] = useState<Protocolo | null>(null)

  if (publicado) {
    return <Publicado protocolo={publicado} />
  }

  return (
    <>
      <Volver a="/protocolo/borrador" texto="Volver al borrador" />
      {vigente.isPending || borrador.isPending ? (
        <Cargando texto="Cargando el borrador…" />
      ) : vigente.isError ? (
        <ErrorAlCargar error={vigente.error} onReintentar={() => vigente.refetch()} />
      ) : borrador.isError ? (
        <ErrorAlCargar error={borrador.error} onReintentar={() => borrador.refetch()} />
      ) : borrador.data ? (
        <Revision key={borrador.data.id} borrador={borrador.data} vigente={vigente.data} onPublicado={setPublicado} />
      ) : (
        <>
          <EncabezadoPagina titulo="Publicar el protocolo" descripcion="Se publica siempre un borrador." />
          <SinBorrador texto="No hay nada para publicar: alguien ya lo publicó o lo descartó, o todavía no se abrió ninguno." />
        </>
      )}
    </>
  )
}

function Revision({ borrador, vigente, onPublicado }: { borrador: Protocolo; vigente: Protocolo | null; onPublicado: (protocolo: Protocolo) => void }) {
  const queryClient = useQueryClient()
  const guardar = useMutation(guardarBorradorMutation(queryClient))
  const publicar = useMutation(publicarBorradorMutation(queryClient))
  const [nota, setNota] = useState(borrador.nota ?? '')
  const [errores, setErrores] = useState<string[]>([])
  const cambios = cambiosEntre(vigente?.tipos ?? null, borrador.tipos)
  const vacio = borrador.tipos.length === 0
  const ocupado = guardar.isPending || publicar.isPending
  const notaLarga = nota.length > LIMITES.nota

  async function publicarAhora() {
    setErrores([])
    try {
      // La nota viaja con el contenido: guardar el borrador reemplaza todo, así que se manda tal como está.
      if ((nota.trim() || null) !== borrador.nota) {
        await guardar.mutateAsync({ nota: nota.trim() || null, tipos: borrador.tipos })
      }
      onPublicado(await publicar.mutateAsync())
    } catch (error) {
      setErrores(
        error instanceof ErrorApi && error.status === 404
          ? ['El borrador ya no existe: alguien lo publicó o lo descartó.']
          : erroresDelServidor(error instanceof ErrorApi ? error.cuerpo.errores : undefined, mensajeDeError(error), borrador.tipos),
      )
    }
  }

  return (
    <YStack gap={24} maxW={820}>
      <EncabezadoPagina
        titulo={`Publicar la versión ${borrador.version}`}
        descripcion="Revisa qué cambia. Desde que publiques, rige para todas las emergencias nuevas."
      />

      <YStack gap={10} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          {vigente ? `Qué cambia respecto de la versión ${vigente.version}` : 'Qué se publica'}
        </H2>
        <ListaDeCambios cambios={cambios} />
      </YStack>

      <YStack gap={10} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
        <Campo
          etiqueta="Nota de esta versión"
          valor={nota}
          onCambiar={setNota}
          multilinea
          opcional
          maximo={LIMITES.nota}
          error={notaLarga ? `Puede tener hasta ${LIMITES.nota} caracteres.` : null}
          placeholder="Ej. Se agrega la regla de persona atrapada, según la norma de rescate vehicular."
          ayuda="Queda en el historial de versiones: sirve para saber después por qué se cambió."
        />
      </YStack>

      <YStack gap={8} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$fondo">
        <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
          Qué pasa al publicar
        </H2>
        {[
          'Rige para las emergencias que empiecen desde ahora. La app del ciudadano muestra los tipos en este orden.',
          'Los casos que ya están abiertos siguen con la versión con la que empezaron.',
          vigente ? `La versión ${vigente.version} queda retirada y se conserva en el historial.` : 'Es la primera versión: desde ahora la app ofrece tipos de emergencia.',
          'Si quieres volver atrás, se abre otro borrador y se publica: una versión publicada no se edita.',
        ].map((linea) => (
          <XStack key={linea} gap={8}>
            <Text fontSize={14} color="$fueraServicioTexto" aria-hidden>
              ·
            </Text>
            <Paragraph flex={1} fontSize={14} lineHeight={20} color="$texto">
              {linea}
            </Paragraph>
          </XStack>
        ))}
      </YStack>

      {vacio ? (
        <Paragraph fontSize={14} lineHeight={20} color="$primarioTinteTexto">
          El borrador no tiene ningún tipo de suceso: no hay nada que ofrecerle al ciudadano, así que no se puede publicar.
        </Paragraph>
      ) : null}

      {errores.length > 0 ? (
        <YStack gap={6} p={16} rounded={12} borderWidth={1} borderColor="$primario" bg="$primarioTinte" role="alert">
          <Text fontSize={14} fontWeight="600" color="$texto">
            No se publicó
          </Text>
          {errores.map((error) => (
            <Paragraph key={error} fontSize={14} lineHeight={20} color="$texto">
              {error}
            </Paragraph>
          ))}
        </YStack>
      ) : null}

      <XStack gap={12} items="center" flexWrap="wrap">
        <BotonPrincipal size="$4" disabled={vacio || notaLarga || ocupado} icon={ocupado ? <Spinner color="$accionSobre" /> : undefined} onPress={() => void publicarAhora()}>
          <TextoBotonPrincipal>{`Publicar la versión ${borrador.version}`}</TextoBotonPrincipal>
        </BotonPrincipal>
        <Link to="/protocolo/borrador">
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            Seguir editando
          </Text>
        </Link>
      </XStack>
    </YStack>
  )
}

function Publicado({ protocolo }: { protocolo: Protocolo }) {
  return (
    <YStack gap={12} p={24} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" maxW={640} role="status">
      <Text fontSize={20} lineHeight={28} fontWeight="600" color="$texto">
        {`Versión ${protocolo.version} publicada`}
      </Text>
      <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
        Ya rige para las emergencias nuevas. Los casos abiertos terminan con la versión con la que empezaron.
      </Paragraph>
      <XStack gap={16} flexWrap="wrap">
        <Link to="/protocolo">
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            Ver el protocolo vigente
          </Text>
        </Link>
        <Link to="/ajustes">
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            Volver a Ajustes
          </Text>
        </Link>
      </XStack>
    </YStack>
  )
}
