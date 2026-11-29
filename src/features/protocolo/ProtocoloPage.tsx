import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Button, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, mensajeDeError } from '../../shared/api/cliente'
import { fechaHoraCorta } from '../../shared/formato/fechas'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { BotonPrincipal } from './botonOscuro'
import { TextoBotonPrincipal, Volver } from './piezas'
import { abrirBorradorMutation, borradorDeProtocoloQuery, protocoloVigenteQuery } from './queries'
import { cambiosEntre } from './reglas'
import { VistaDelProtocolo } from './VistaDelProtocolo'
import { BotonSecundario } from '../../shared/ui/botones'

/**
 * El protocolo que rige hoy, para leer. Cambiarlo se hace siempre en un borrador: el vigente no se toca hasta que el
 * borrador se publica, y hay un solo borrador a la vez.
 */
export function ProtocoloPage() {
  const vigente = useQuery(protocoloVigenteQuery())
  const borrador = useQuery(borradorDeProtocoloQuery())
  const abrir = useAbrirBorrador()
  const navigate = useNavigate()

  const cargando = vigente.isPending || borrador.isPending
  const cambios = vigente.data && borrador.data ? cambiosEntre(vigente.data.tipos, borrador.data.tipos).length : 0

  return (
    <>
      <Volver a="/ajustes" texto="Ajustes" />
      <EncabezadoPagina
        titulo="Protocolo de respuesta"
        descripcion="Qué se le pregunta a quien avisa y qué se manda en cada tipo de emergencia. Lo cambia quien diseña el servicio, no el operador del turno."
        accion={
          cargando || vigente.isError || borrador.isError ? undefined : borrador.data ? (
            <BotonPrincipal size="$4" onPress={() => void navigate({ to: '/protocolo/borrador' })}>
              <TextoBotonPrincipal>Continuar el borrador</TextoBotonPrincipal>
            </BotonPrincipal>
          ) : (
            <BotonPrincipal size="$4" disabled={abrir.isPending} icon={abrir.isPending ? <Spinner color="$accionSobre" /> : undefined} onPress={abrir.abrir}>
              <TextoBotonPrincipal>{vigente.data ? 'Cambiar el protocolo' : 'Armar el primer protocolo'}</TextoBotonPrincipal>
            </BotonPrincipal>
          )
        }
      />

      <XStack gap={16} flexWrap="wrap">
        <Link to="/protocolo/versiones">
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            Versiones anteriores
          </Text>
        </Link>
        <Link to="/protocolo/revision">
          <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
            Revisión del analista
          </Text>
        </Link>
      </XStack>

      {cargando ? (
        <Cargando texto="Cargando el protocolo…" />
      ) : vigente.isError ? (
        <ErrorAlCargar error={vigente.error} onReintentar={() => vigente.refetch()} />
      ) : borrador.isError ? (
        <ErrorAlCargar error={borrador.error} onReintentar={() => borrador.refetch()} />
      ) : (
        <>
          {borrador.data ? (
            <XStack gap={12} p={16} rounded={12} borderWidth={1} borderStyle="dashed" borderColor="$texto" bg="$superficie" items="center" flexWrap="wrap">
              <YStack flex={1} minW={240} gap={2}>
                <Text fontSize={15} fontWeight="600" color="$texto">
                  {`Hay un borrador de la versión ${borrador.data.version} sin publicar`}
                </Text>
                <Text fontSize={13} color="$fueraServicioTexto">
                  {vigente.data
                    ? cambios === 0
                      ? 'Todavía es igual a la versión vigente.'
                      : `${cambios} ${cambios === 1 ? 'cambio' : 'cambios'} respecto de la versión vigente. Hasta que se publique, rige la vigente.`
                    : 'Todavía no hay un protocolo publicado.'}
                </Text>
              </YStack>
              <Link to="/protocolo/borrador">
                <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
                  Ver el borrador
                </Text>
              </Link>
            </XStack>
          ) : null}

          {vigente.data ? (
            <YStack gap={16}>
              <YStack gap={4}>
                <Text fontSize={14} fontWeight="600" color="$texto">
                  {`Versión ${vigente.data.version} vigente${vigente.data.publicadoEn ? ` · publicada el ${fechaHoraCorta(vigente.data.publicadoEn)}` : ''}`}
                </Text>
                {vigente.data.nota ? (
                  <Paragraph fontSize={13} lineHeight={19} color="$fueraServicioTexto">
                    {vigente.data.nota}
                  </Paragraph>
                ) : null}
              </YStack>
              <VistaDelProtocolo protocolo={vigente.data} />
            </YStack>
          ) : (
            <YStack gap={8} p={24} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" maxW={640}>
              <Text fontSize={15} fontWeight="600" color="$texto">
                Todavía no hay un protocolo publicado
              </Text>
              <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
                Sin protocolo, la app no le ofrece tipos de emergencia a quien pide ayuda y cada caso recibe una ambulancia, sin
                preguntas ni reglas.
              </Paragraph>
            </YStack>
          )}
        </>
      )}
    </>
  )
}

/** Abre el borrador (copia del vigente) y lleva a él. Si ya había uno, lleva a ese: hay uno solo a la vez. */
function useAbrirBorrador() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const navigate = useNavigate()
  const abrir = useMutation(abrirBorradorMutation(queryClient))

  return {
    isPending: abrir.isPending,
    abrir: () =>
      abrir.mutate(undefined, {
        onSuccess: () => void navigate({ to: '/protocolo/borrador' }),
        onError: (error) => {
          if (codigoDeError(error) === 'PROTOCOLO_BORRADOR_EXISTENTE') {
            toast.show('Ya había un borrador abierto', { message: 'Sigues ese: hay uno solo a la vez.' })
            void navigate({ to: '/protocolo/borrador' })
            return
          }
          toast.show('No se pudo abrir el borrador', { message: mensajeDeError(error) })
        },
      }),
  }
}

/** Para pantallas que necesitan un borrador y no lo hay. */
export function SinBorrador({ texto }: { texto: string }) {
  const abrir = useAbrirBorrador()
  const navigate = useNavigate()
  return (
    <YStack gap={12} p={24} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie" maxW={640}>
      <Text fontSize={15} fontWeight="600" color="$texto">
        No hay un borrador abierto
      </Text>
      <Paragraph fontSize={14} lineHeight={20} color="$fueraServicioTexto">
        {texto}
      </Paragraph>
      <XStack gap={8} flexWrap="wrap">
        <BotonPrincipal size="$3" disabled={abrir.isPending} onPress={abrir.abrir}>
          <TextoBotonPrincipal>Abrir un borrador</TextoBotonPrincipal>
        </BotonPrincipal>
        <BotonSecundario size="$3" onPress={() => void navigate({ to: '/protocolo' })}>
          <Button.Text color="$accionTexto">Ver el protocolo vigente</Button.Text>
        </BotonSecundario>
      </XStack>
    </YStack>
  )
}
