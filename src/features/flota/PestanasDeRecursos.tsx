import { useNavigate } from '@tanstack/react-router'
import { Segmentado } from '../../shared/ui/Segmentado'

/** Ambulancias y personal son una sola sección del menú: se pasa de una a otra sin volver al menú. */
export function PestanasDeRecursos({ actual }: { actual: '/flota' | '/personal' }) {
  const navigate = useNavigate()
  return (
    <Segmentado
      etiqueta="Qué ver"
      valor={actual}
      onCambiar={(to) => navigate({ to })}
      opciones={[
        { valor: '/flota', etiqueta: 'Ambulancias' },
        { valor: '/personal', etiqueta: 'Personal' },
      ]}
    />
  )
}
