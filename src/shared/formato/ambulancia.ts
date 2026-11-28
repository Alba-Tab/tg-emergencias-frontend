/** El backend identifica a una ambulancia solo por su placa: no tiene número interno. */
export function nombreDeAmbulancia(placa: string) {
  return `Ambulancia ${placa}`
}
