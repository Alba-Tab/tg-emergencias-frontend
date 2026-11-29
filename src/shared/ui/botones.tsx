import { Button, styled } from 'tamagui'

/**
 * Botón de la acción principal de cada pantalla o diálogo: rojo de la marca. Su texto va con
 * `<Button.Text color="$primarioTexto">`.
 */
export const BotonPrimario = styled(Button, {
  bg: '$primario',
  borderColor: '$primario',
  hoverStyle: { bg: '$primarioPresionado', borderColor: '$primarioPresionado' },
  pressStyle: { bg: '$primarioPresionado', borderColor: '$primarioPresionado' },
  focusVisibleStyle: { outlineColor: '$primario' },
})

/**
 * La acción principal de una pantalla que no pide una decisión (agregar, guardar, generar, configurar): el rojo queda
 * para lo que la pide. Su texto va con `<Button.Text color="$superficie">`.
 */
export const BotonOscuro = styled(Button, {
  bg: '$texto',
  borderColor: '$texto',
  hoverStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  pressStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  focusVisibleStyle: { outlineColor: '$texto' },
})
