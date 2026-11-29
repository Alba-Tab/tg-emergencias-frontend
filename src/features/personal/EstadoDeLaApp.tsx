import { Insignia } from '../../shared/ui/Insignia'
import type { Paramedico } from './api'

/**
 * Si puede entrar a su app, con el mismo código de color que la flota: verde puede trabajar, ámbar le falta un paso
 * y rojo está bloqueada hasta que la central le genere un código nuevo. El bloqueo va primero: ya la había activado.
 */
export function EstadoDeLaApp({ paramedico }: { paramedico: Paramedico }) {
  if (paramedico.bloqueado) {
    return (
      <Insignia tono="rojo" conPunto>
        Bloqueada
      </Insignia>
    )
  }
  if (paramedico.activado) {
    return (
      <Insignia tono="verde" conPunto>
        Lista
      </Insignia>
    )
  }
  return (
    <Insignia tono="ambar" conPunto>
      Falta activar
    </Insignia>
  )
}
