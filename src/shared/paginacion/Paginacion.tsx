import { Button, Text, XStack } from 'tamagui'
import { IconoAnterior, IconoSiguiente } from '../ui/iconos'

type Props = {
  /** Desde 0. */
  pagina: number
  totalPaginas: number
  totalElementos: number
  /** Cuántos hay en esta página. */
  enEstaPagina: number
  /** La primera de esta página, desde 1. */
  desde: number
  /** Cómo se cuentan: ['emergencia', 'emergencias']. */
  nombre: readonly [string, string]
  /** Mientras llega otra página no se puede seguir avanzando. */
  bloqueada?: boolean
  onIrA: (pagina: number) => void
}

/** "11–20 de 34 paramédicos · Página 2 de 4", con Anterior y Siguiente. Con una sola página no se muestra. */
export function Paginacion({ pagina, totalPaginas, totalElementos, enEstaPagina, desde, nombre, bloqueada = false, onIrA }: Props) {
  if (totalPaginas <= 1 && pagina === 0) {
    return null
  }
  const total = `${totalElementos} ${totalElementos === 1 ? nombre[0] : nombre[1]}`
  const sinAnterior = bloqueada || pagina === 0
  const sinSiguiente = bloqueada || pagina + 1 >= totalPaginas

  return (
    <XStack render="nav" aria-label="Páginas" items="center" justify="space-between" gap={16} flexWrap="wrap">
      <Text fontSize={13} color="$textoSecundario">
        {enEstaPagina > 0 ? `${desde}–${desde + enEstaPagina - 1} de ${total}` : total}
      </Text>
      <XStack items="center" gap={8}>
        <Text fontSize={13} color="$textoSecundario" mr={4}>
          Página {pagina + 1} de {Math.max(totalPaginas, 1)}
        </Text>
        <Button
          size="$3"
          variant="outlined"
          icon={<IconoAnterior size={15} />}
          disabled={sinAnterior}
          opacity={sinAnterior ? 0.5 : 1}
          onPress={() => onIrA(pagina - 1)}
        >
          Anterior
        </Button>
        <Button
          size="$3"
          variant="outlined"
          iconAfter={<IconoSiguiente size={15} />}
          disabled={sinSiguiente}
          opacity={sinSiguiente ? 0.5 : 1}
          onPress={() => onIrA(pagina + 1)}
        >
          Siguiente
        </Button>
      </XStack>
    </XStack>
  )
}
