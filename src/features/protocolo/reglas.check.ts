// Comprobación de las reglas del protocolo, sin dependencias: `node src/features/protocolo/reglas.check.ts`.
import type { Condicion, TipoDeSuceso } from './api.ts'
import {
  cambiosEntre,
  codigoDesde,
  condicionNueva,
  erroresDelServidor,
  fraseDeLaRegla,
  leerArchivo,
  PATRON_CODIGO,
  queHaceConCerteza,
  validarCondicion,
  validarProtocolo,
} from './reglas.ts'

function esperar(condicion: boolean, que: string) {
  if (!condicion) {
    throw new Error(`Falló: ${que}`)
  }
}

// Códigos generados desde el nombre: válidos para el backend y sin repetir.
esperar(codigoDesde('Persona atrapada en el vehículo', []) === 'PERSONA_ATRAPADA_EN_EL_VEHICULO', 'código desde el nombre')
esperar(codigoDesde('Caída', ['CAIDA']) === 'CAIDA_2', 'código único')
esperar(codigoDesde('3 heridos o más', []) === 'C_3_HERIDOS_O_MAS', 'código que empieza con número')
esperar(PATRON_CODIGO.test(codigoDesde('', [])), 'código de un nombre vacío')
esperar(PATRON_CODIGO.test(codigoDesde('x', [])), 'código de una letra')
esperar(codigoDesde('a'.repeat(200), []).length <= 60, 'código largo recortado')

const atrapado: Condicion = {
  ...condicionNueva('ATRAPADO'),
  enunciado: 'Hay alguien atrapado en el auto',
  pregunta: '¿Hay alguien atrapado en el auto?',
  unidadesAdicionales: 1,
  tipoMinimo: 'III',
  derivaAPersona: true,
  prioridad: 'ROJA',
}
esperar(
  fraseDeLaRegla(atrapado) ===
    'Si hay alguien atrapado en el auto → se manda 1 ambulancia más · tiene que ir una ambulancia tipo III (soporte vital avanzado) · el caso toma como mínimo prioridad 1 · Roja · además lo ve una persona',
  'frase de la regla',
)
esperar(fraseDeLaRegla({ ...condicionNueva('X1'), enunciado: 'ACV en curso' }).startsWith('Si ACV en curso'), 'sigla en mayúsculas')
esperar(queHaceConCerteza(0.9, atrapado).includes('cumplida'), '90 % actúa')
esperar(queHaceConCerteza(0.6, atrapado).includes('pregunta'), '60 % pregunta')
esperar(queHaceConCerteza(0.3, atrapado).includes('no cumplida'), '30 % descarta')

// Validación igual a la del backend.
esperar(Object.keys(validarCondicion(atrapado, [])).length === 0, 'condición válida')
esperar(validarCondicion({ ...atrapado, umbralPreguntar: 0.9 }, []).umbrales !== undefined, 'preguntar no pasa a actuar')
esperar(validarCondicion({ ...atrapado, umbralPreguntar: 0 }, []).umbrales !== undefined, 'umbral mínimo 0,01')
esperar(validarCondicion({ ...atrapado, afectadosDesde: 0 }, []).afectadosDesde !== undefined, 'afectados desde 1')
esperar(validarCondicion({ ...atrapado, unidadesAdicionales: -1 }, []).unidadesAdicionales !== undefined, 'unidades desde 0')
esperar(validarCondicion(atrapado, ['ATRAPADO']).codigo !== undefined, 'código repetido entre hermanas')
esperar(validarCondicion({ ...atrapado, enunciado: 'x'.repeat(501) }, []).enunciado !== undefined, 'enunciado hasta 500')

const accidente: TipoDeSuceso = { codigo: 'ACCIDENTE', nombre: 'Accidente de tránsito', condiciones: [atrapado] }
const caida: TipoDeSuceso = { codigo: 'CAIDA', nombre: 'Caída', condiciones: [] }
esperar(validarProtocolo({ nota: null, tipos: [accidente, { ...caida, codigo: 'ACCIDENTE' }] }).length > 0, 'tipos con el mismo código')

// Cambios entre el vigente y el borrador.
const cambios = cambiosEntre([accidente, caida], [caida, { ...accidente, condiciones: [{ ...atrapado, unidadesAdicionales: 2 }] }])
esperar(cambios.some((c) => c.detalle.includes('lugar')), 'cambio de orden')
esperar(cambios.some((c) => c.clase === 'cambiado' && c.detalle.includes('qué se manda')), 'cambio de lo que se manda')
esperar(cambiosEntre([accidente], []).some((c) => c.clase === 'quitado'), 'tipo quitado')
esperar(cambiosEntre(null, [caida])[0].clase === 'agregado', 'sin vigente, todo es nuevo')
esperar(cambiosEntre([accidente], [accidente]).length === 0, 'sin cambios')

// Archivo.
esperar('errores' in leerArchivo('no es json'), 'archivo que no es JSON')
esperar('errores' in leerArchivo('{"nota":null}'), 'archivo sin tipos')
const leido = leerArchivo(JSON.stringify({ nota: 'v5', tipos: [accidente, caida] }))
esperar('datos' in leido && leido.datos.tipos.length === 2, 'archivo válido')
esperar('errores' in leerArchivo(JSON.stringify({ tipos: [{ ...accidente, condiciones: [{ ...atrapado, tipoMinimo: 'IB' }] }] })), 'IB rechazado')

// Errores del servidor con nombres.
esperar(
  erroresDelServidor([{ campo: 'tipos[0].condiciones[0].enunciado', mensaje: 'El enunciado es demasiado largo.' }], '', [accidente])[0] ===
    'Accidente de tránsito › Hay alguien atrapado en el auto: El enunciado es demasiado largo.',
  'error de campo con nombres',
)
esperar(
  erroresDelServidor(undefined, 'Los umbrales de ATRAPADO tienen que…', [accidente])[0].includes('«Hay alguien atrapado en el auto»'),
  'error de dominio con nombres',
)

console.log('reglas del protocolo: todo bien')
