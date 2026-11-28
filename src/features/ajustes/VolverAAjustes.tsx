import { Link } from '@tanstack/react-router'
import { Text } from 'tamagui'

/** La miga de cada pantalla de Ajustes: se entra desde la portada y se vuelve a ella. */
export function VolverAAjustes() {
  return (
    <Link to="/ajustes" style={{ alignSelf: 'flex-start' }}>
      <Text fontSize={14} fontWeight="500" color="$texto" textDecorationLine="underline">
        ← Ajustes
      </Text>
    </Link>
  )
}
