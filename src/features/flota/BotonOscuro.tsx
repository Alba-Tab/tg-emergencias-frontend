import { Button, styled } from 'tamagui'

/**
 * La acción principal de una pantalla que no pide una decisión (agregar, guardar, generar): el rojo queda para lo
 * que la pide. Su texto va con `<Button.Text color="$superficie">`.
 */
export const BotonOscuro = styled(Button, {
  bg: '$texto',
  borderColor: '$texto',
  hoverStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  pressStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  focusVisibleStyle: { outlineColor: '$texto' },
})
