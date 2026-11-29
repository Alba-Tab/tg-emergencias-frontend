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
 * La acción principal de una pantalla que no pide una decisión (agregar, guardar, seguir): azul de acción. El rojo
 * queda para lo que la pide. Uno solo por pantalla o panel. Su texto va con `<Button.Text color="$accionSobre">`.
 */
export const BotonPrincipal = styled(Button, {
  bg: '$accion',
  borderColor: '$accion',
  hoverStyle: { bg: '$accionPresionado', borderColor: '$accionPresionado' },
  pressStyle: { bg: '$accionPresionado', borderColor: '$accionPresionado' },
  focusVisibleStyle: { outlineColor: '$accion' },
})

/**
 * Lo que se hace después de la principal, o la principal de algo que no es lo central de la pantalla (corregir un
 * dato, ver el historial): tinte azul con texto azul. Su texto va con `<Button.Text color="$accionTexto">`.
 */
export const BotonSecundario = styled(Button, {
  bg: '$accionTinte',
  borderColor: '$accionTinte',
  hoverStyle: { bg: '$accionTinte', borderColor: '$accionTexto' },
  pressStyle: { bg: '$accionTinte', borderColor: '$accionTexto' },
  focusVisibleStyle: { outlineColor: '$accion' },
})
