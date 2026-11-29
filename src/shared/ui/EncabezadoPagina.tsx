import { useEffect, useState, type ReactNode } from 'react'
import { H1, Paragraph, XStack, YStack } from 'tamagui'

type Props = {
  titulo: string
  descripcion: string
  /** La acción principal de la pantalla. Con ella el encabezado queda fijo arriba al scrollear, para tenerla a mano. */
  accion?: ReactNode
}

export function EncabezadoPagina({ titulo, descripcion, accion }: Props) {
  const { marca, pegado } = useQuedaFijo(Boolean(accion))

  const contenido = (
    <>
      <YStack gap={4} flexGrow={1} flexShrink={1} flexBasis={320} minW={0}>
        <H1 color="$texto" fontSize={24} lineHeight={32} fontWeight="600">
          {titulo}
        </H1>
        <Paragraph color="$textoSecundario" fontSize={14} lineHeight={20}>
          {descripcion}
        </Paragraph>
      </YStack>
      {accion}
    </>
  )

  if (!accion) {
    return (
      <XStack render="header" items="flex-end" justify="space-between" gap={24} flexWrap="wrap">
        {contenido}
      </XStack>
    )
  }

  return (
    <>
      <YStack ref={marca} height={0} mb={-24} aria-hidden />
      <XStack
        render="header"
        position="sticky"
        t={0}
        z={5}
        items="flex-end"
        justify="space-between"
        gap={24}
        flexWrap="wrap"
        // El fondo tapa lo que pasa por debajo; el margen negativo deja el título donde estaba.
        py={12}
        my={-12}
        bg="$fondo"
        borderBottomWidth={1}
        borderColor={pegado ? '$borde' : 'transparent'}
      >
        {contenido}
      </XStack>
    </>
  )
}

/** Si el encabezado ya está pegado arriba: la marca de alto cero que va antes salió de la vista. */
function useQuedaFijo(activo: boolean) {
  const [elemento, setElemento] = useState<HTMLElement | null>(null)
  const [pegado, setPegado] = useState(false)
  useEffect(() => {
    if (!activo || !elemento) {
      return
    }
    const observador = new IntersectionObserver(([entrada]) => setPegado(!entrada.isIntersecting))
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [activo, elemento])
  return { marca: (nodo: unknown) => setElemento(nodo as HTMLElement | null), pegado }
}
