import { Insignia } from '../../shared/ui/Insignia'
import type { Paramedico } from './api'

/**
 * Si puede entrar a su app. El bloqueo va primero: ya la había activado, pero no entra hasta que se le genere un código
 * nuevo. No va en rojo: no es algo que la central tenga que decidir en el momento.
 */
export function EstadoDeLaApp({ paramedico }: { paramedico: Paramedico }) {
  if (paramedico.bloqueado) {
    return <Insignia tono="gris">Bloqueada</Insignia>
  }
  if (paramedico.activado) {
    return <Insignia tono="contorno">Lista</Insignia>
  }
  return <Insignia tono="gris">Falta activar</Insignia>
}
