/** Un código del protocolo ("PERSONA_ATRAPADA") dicho en palabras ("Persona atrapada"): la central no lee códigos. */
export function legible(codigo: string | null): string | null {
  if (!codigo) {
    return null
  }
  const palabras = codigo.toLowerCase().replaceAll('_', ' ')
  return palabras.charAt(0).toUpperCase() + palabras.slice(1)
}
