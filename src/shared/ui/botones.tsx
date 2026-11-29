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
 * La acción principal de una pantalla que no pide una decisión (agregar, guardar, seguir): oscura, en el color del
 * texto, que en modo oscuro se invierte. El rojo queda para lo que la pide. Uno solo por pantalla o panel. Su texto va
 * con `<Button.Text color="$superficie">`.
 */
export const BotonPrincipal = styled(Button, {
  bg: '$texto',
  borderColor: '$texto',
  hoverStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  pressStyle: { bg: '$fueraServicioTexto', borderColor: '$fueraServicioTexto' },
  focusVisibleStyle: { outlineColor: '$texto' },
})

/**
 * Lo que sigue a la principal y las acciones de fila (Ver, Corregir, Agregar regla): contorno con borde marcado y texto
 * normal. Su texto va con `<Button.Text color="$texto">`.
 */
export const BotonSecundario = styled(Button, {
  bg: '$superficie',
  borderColor: '$bordeFuerte',
  hoverStyle: { bg: '$fondo', borderColor: '$texto' },
  pressStyle: { bg: '$fondo', borderColor: '$texto' },
  focusVisibleStyle: { outlineColor: '$texto' },
})
