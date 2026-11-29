import { Button, styled } from 'tamagui'

/** La acción principal de una pantalla de configuración: oscura. El rojo queda para lo que pide una decisión. */
export const BotonPrincipal = styled(Button, {
  bg: '$texto',
  borderColor: '$texto',
  hoverStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  pressStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
})
