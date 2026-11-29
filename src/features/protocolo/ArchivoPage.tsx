import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useId, useState } from 'react'
import { Button, H2, Label, Paragraph, Spinner, Text, XStack, YStack, useToastController } from 'tamagui'
import { codigoDeError, ErrorApi, mensajeDeError } from '../../shared/api/cliente'
import { EncabezadoPagina } from '../../shared/ui/EncabezadoPagina'
import { Cargando, ErrorAlCargar } from '../../shared/ui/EstadosDeCarga'
import { protocoloApi, type GuardarProtocolo } from './api'
import { BotonPrincipal } from '../../shared/ui/botones'
import { ListaDeCambios, TextoBotonPrincipal, Volver } from './piezas'
import { borradorDeProtocoloQuery, guardarBorradorMutation, protocoloKeys, protocoloVigenteQuery } from './queries'
import { cambiosEntre, erroresDelServidor, leerArchivo } from './reglas'

type Lectura = { archivo: string } & ({ datos: GuardarProtocolo } | { errores: string[] })

/**
 * Cargar un protocolo desde un archivo JSON, con el mismo formato que "Descargar como archivo". Lo lee el panel: no se
 * guarda nada hasta confirmar, y lo que se confirma reemplaza todo el borrador.
 */
export function ArchivoPage() {
  const queryClient = useQueryClient()
  const toast = useToastController()
  const navigate = useNavigate()
  const vigente = useQuery(protocoloVigenteQuery())
  const borrador = useQuery(borradorDeProtocoloQuery())
  const guardar = useMutation(guardarBorradorMutation(queryClient))
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const [errorAlGuardar, setErrorAlGuardar] = useState<string[]>([])
  const [abriendo, setAbriendo] = useState(false)
  const idArchivo = useId()

  async function leer(archivo: File | undefined) {
    if (!archivo) {
      return
    }
    setErrorAlGuardar([])
    setLectura({ archivo: archivo.name, ...leerArchivo(await archivo.text()) })
  }

  async function reemplazar(datos: GuardarProtocolo) {
    setErrorAlGuardar([])
    try {
      if (!borrador.data) {
        // Sin borrador abierto se abre uno; si alguien lo abrió recién, se usa ese.
        setAbriendo(true)
        try {
          await protocoloApi.abrirBorrador()
        } catch (error) {
          if (codigoDeError(error) !== 'PROTOCOLO_BORRADOR_EXISTENTE') {
            throw error
          }
        } finally {
          setAbriendo(false)
        }
      }
      await guardar.mutateAsync(datos)
      await queryClient.invalidateQueries({ queryKey: protocoloKeys.todo })
      toast.show('Borrador reemplazado', { message: 'Revísalo antes de publicar: el protocolo vigente no cambió.' })
      void navigate({ to: '/protocolo/borrador' })
    } catch (error) {
      setErrorAlGuardar(erroresDelServidor(error instanceof ErrorApi ? error.cuerpo.errores : undefined, mensajeDeError(error), datos.tipos))
    }
  }

  const base = borrador.data ?? vigente.data ?? null
  const ocupado = guardar.isPending || abriendo

  return (
    <>
      <Volver a="/protocolo/borrador" texto="Volver al borrador" />
      <EncabezadoPagina
        titulo="Cargar el protocolo desde un archivo"
        descripcion="Un archivo JSON con el mismo formato que «Descargar como archivo». Reemplaza todo el borrador; no publica nada."
      />
      {vigente.isPending || borrador.isPending ? (
        <Cargando texto="Cargando el borrador…" />
      ) : vigente.isError ? (
        <ErrorAlCargar error={vigente.error} onReintentar={() => vigente.refetch()} />
      ) : borrador.isError ? (
        <ErrorAlCargar error={borrador.error} onReintentar={() => borrador.refetch()} />
      ) : (
        <YStack gap={20} maxW={820}>
          <YStack gap={8} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
            <Label htmlFor={idArchivo} color="$texto" fontSize={14} fontWeight="600">
              Elegir el archivo
            </Label>
            <input
              id={idArchivo}
              type="file"
              accept="application/json,.json"
              onChange={(evento) => {
                void leer(evento.currentTarget.files?.[0])
                evento.currentTarget.value = ''
              }}
            />
            <Text fontSize={12} lineHeight={16} color="$textoSecundario">
              {borrador.data
                ? `Va a reemplazar el borrador de la versión ${borrador.data.version}.`
                : 'No hay un borrador abierto: al confirmar se abre uno con lo que trae el archivo.'}
            </Text>
          </YStack>

          {lectura && 'errores' in lectura ? (
            <YStack gap={8} p={20} rounded={12} borderWidth={1} borderColor="$primario" bg="$superficie" role="alert">
              <Text fontSize={15} fontWeight="600" color="$texto">
                {`«${lectura.archivo}» tiene que corregirse antes de cargarlo`}
              </Text>
              <YStack render="ul" gap={6} m={0} pl={18}>
                {lectura.errores.map((error) => (
                  <Text key={error} render="li" fontSize={14} lineHeight={20} color="$texto">
                    {error}
                  </Text>
                ))}
              </YStack>
              <Paragraph fontSize={13} lineHeight={18} color="$textoSecundario">
                No se cargó nada. Corrige el archivo y elígelo de nuevo.
              </Paragraph>
            </YStack>
          ) : null}

          {lectura && 'datos' in lectura ? (
            <YStack gap={12} p={20} rounded={12} borderWidth={1} borderColor="$borde" bg="$superficie">
              <H2 color="$texto" fontSize={16} lineHeight={24} fontWeight="600">
                {`Qué trae «${lectura.archivo}»`}
              </H2>
              <Text fontSize={14} color="$fueraServicioTexto">
                {`${lectura.datos.tipos.length} tipos de suceso · ${lectura.datos.tipos.reduce((total, tipo) => total + tipo.condiciones.length, 0)} reglas`}
              </Text>
              <Text fontSize={14} fontWeight="600" color="$texto">
                {borrador.data ? 'Qué cambia respecto del borrador' : vigente.data ? 'Qué cambia respecto de la versión vigente' : 'Todo es nuevo'}
              </Text>
              <ListaDeCambios cambios={cambiosEntre(base?.tipos ?? null, lectura.datos.tipos)} />
              {errorAlGuardar.length > 0 ? (
                <YStack gap={4} role="alert">
                  {errorAlGuardar.map((error) => (
                    <Paragraph key={error} fontSize={14} lineHeight={20} color="$primarioTinteTexto">
                      {error}
                    </Paragraph>
                  ))}
                </YStack>
              ) : null}
              <XStack gap={8} flexWrap="wrap">
                <BotonPrincipal size="$3" disabled={ocupado} icon={ocupado ? <Spinner color="$accionSobre" /> : undefined} onPress={() => void reemplazar(lectura.datos)}>
                  <TextoBotonPrincipal>Reemplazar el borrador</TextoBotonPrincipal>
                </BotonPrincipal>
                <Button size="$3" onPress={() => setLectura(null)}>
                  <Button.Text color="$texto">Cancelar</Button.Text>
                </Button>
              </XStack>
            </YStack>
          ) : null}
        </YStack>
      )}
    </>
  )
}
