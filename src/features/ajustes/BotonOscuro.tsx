import { Button, styled } from 'tamagui'

/**
 * La acción principal de una pantalla de ajustes. No es roja: cambiar la configuración no es una decisión de la
 * operación (DESIGN.md, el rojo es para decidir). Su texto va con `<Button.Text color="$superficie">`.
 */
export const BotonOscuro = styled(Button, {
  bg: '$texto',
  borderColor: '$texto',
  hoverStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  pressStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
})
