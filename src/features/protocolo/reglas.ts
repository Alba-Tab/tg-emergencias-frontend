import type { Prioridad } from '../../shared/prioridad/prioridad'
import type { Condicion, GuardarProtocolo, TipoDeSuceso, TipoUnidad } from './api'

// Sin imports de valores: este archivo se prueba solo con `node reglas.check.ts`.

/** El backend acepta códigos así (`GuardarProtocoloRequest.CODIGO`): son identificadores, no textos para leer. */
export const PATRON_CODIGO = /^[A-Z][A-Z0-9_]{1,59}$/

/** Los largos máximos que valida el backend (`GuardarProtocoloRequest`). */
export const LIMITES = { nombre: 120, enunciado: 500, pregunta: 500, cita: 1000, nota: 1000 } as const

export const TIPOS_DE_UNIDAD: TipoUnidad[] = ['IA', 'II', 'III']

/** El rescate (IB) no traslada: pedirlo es pedir apoyo a otra institución y lo decide una persona (`Condicion.de`). */
export const TEXTO_TIPO: Record<TipoUnidad, string> = {
  IA: 'tipo IA (transporte simple)',
  II: 'tipo II (soporte vital básico)',
  III: 'tipo III (soporte vital avanzado)',
}

export const TEXTO_PRIORIDAD: Record<Prioridad, string> = {
  ROJA: 'prioridad 1 · Roja',
  AMARILLA: 'prioridad 2 · Amarilla',
  VERDE: 'prioridad 3 · Verde',
}

/** La condición que se ofrece al agregar una: los umbrales de partida son los que usa el protocolo de fábrica. */
export function condicionNueva(codigo: string): Condicion {
  return {
    codigo,
    enunciado: '',
    pregunta: null,
    umbralActuar: 0.8,
    umbralPreguntar: 0.4,
    unidadesAdicionales: 0,
    tipoMinimo: null,
    derivaAPersona: false,
    cita: null,
    afectadosDesde: null,
    prioridad: null,
  }
}

/** "Persona atrapada en el auto" → "PERSONA_ATRAPADA_EN_EL_AUTO", sin repetir ninguno de `usados`. */
export function codigoDesde(texto: string, usados: readonly string[]): string {
  let base = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (base === '') {
    base = 'SIN_NOMBRE'
  } else if (!/^[A-Z]/.test(base)) {
    base = `C_${base}`
  }
  // Se deja lugar para el sufijo que lo hace único.
  base = base.slice(0, 56).replace(/_+$/, '')
  if (base.length < 2) {
    base = `${base}_`
  }
  let codigo = base
  for (let numero = 2; usados.includes(codigo); numero += 1) {
    codigo = `${base}_${numero}`
  }
  return codigo
}

function enMinuscula(texto: string) {
  const limpio = texto.trim().replace(/[.:;]+$/, '')
  // "ACV en curso" sigue en mayúsculas: es una sigla.
  return limpio.length > 1 && limpio[1] === limpio[1].toUpperCase() && /[A-Z]/.test(limpio[1])
    ? limpio
    : limpio.charAt(0).toLowerCase() + limpio.slice(1)
}

export function porcentaje(valor: number) {
  return `${Math.round(valor * 100)} %`
}

/** Qué cambia en lo que se manda cuando la condición se cumple. */
export function queSeManda(condicion: Condicion): string {
  const partes: string[] = []
  if (condicion.unidadesAdicionales > 0) {
    partes.push(
      condicion.unidadesAdicionales === 1
        ? 'se manda 1 ambulancia más'
        : `se mandan ${condicion.unidadesAdicionales} ambulancias más`,
    )
  }
  if (condicion.tipoMinimo) {
    partes.push(`tiene que ir una ambulancia ${TEXTO_TIPO[condicion.tipoMinimo]}`)
  }
  if (condicion.prioridad) {
    partes.push(`el caso toma como mínimo ${TEXTO_PRIORIDAD[condicion.prioridad]}`)
  }
  return partes.length > 0 ? partes.join(' · ') : 'no cambia lo que se manda'
}

/** La regla en una frase: "Si hay alguien atrapado en el auto → se manda 1 ambulancia más · lo ve una persona". */
export function fraseDeLaRegla(condicion: Condicion): string {
  const si = condicion.enunciado.trim() ? `Si ${enMinuscula(condicion.enunciado)}` : 'Si se cumple'
  return `${si} → ${queSeManda(condicion)}${condicion.derivaAPersona ? ' · además lo ve una persona' : ''}`
}

/** Cómo se sabe si se cumple, en el orden en que lo decide el backend (`JuicioDelProtocolo`). */
export function comoSeDecide(condicion: Condicion): string {
  if (condicion.afectadosDesde != null) {
    const base = `Por la cantidad: se cumple cuando quien avisa declara ${condicion.afectadosDesde} ${condicion.afectadosDesde === 1 ? 'afectado' : 'afectados'} o más. El análisis de fotos y audios nunca la decide.`
    return condicion.pregunta ? `${base} Si contesta que sí a la pregunta, se cumple igual.` : base
  }
  if (condicion.pregunta) {
    return 'Se le pregunta a quien avisa: si dice que sí, se cumple; si dice que no, no (salvo que una foto o un audio lo contradiga). Si no contesta o no sabe, decide el análisis de lo que mandó.'
  }
  return 'Se deduce de lo que mandan quienes avisan: relato, fotos y audios.'
}

/** Qué pasa cuando el análisis está así de seguro de que la condición se cumple. */
export function queHaceConCerteza(certeza: number, condicion: Condicion): string {
  if (certeza >= condicion.umbralActuar) {
    return condicion.derivaAPersona
      ? 'La da por cumplida y además la pasa a una persona para que la vea.'
      : 'La da por cumplida y se aplica sola.'
  }
  if (certeza >= condicion.umbralPreguntar) {
    return condicion.pregunta
      ? 'Hay duda: le pregunta a quien avisa. Si no contesta, la revisa el agente y, si sigue la duda, una persona.'
      : 'Hay duda: la revisa el agente y, si sigue la duda, una persona.'
  }
  return 'La da por no cumplida: no cambia nada.'
}

export type CampoDeCondicion = 'codigo' | 'enunciado' | 'pregunta' | 'umbrales' | 'unidadesAdicionales' | 'afectadosDesde' | 'cita'
export type ErroresDeCondicion = Partial<Record<CampoDeCondicion, string>>
export type ErroresDeTipo = Partial<Record<'codigo' | 'nombre', string>>

function largo(texto: string | null, maximo: number) {
  return texto && texto.length > maximo ? `Puede tener hasta ${maximo} caracteres (tiene ${texto.length}).` : null
}

function errorDeCodigo(codigo: string, otros: readonly string[]) {
  if (!PATRON_CODIGO.test(codigo)) {
    return 'Va en mayúsculas, empieza con una letra y lleva solo letras, números y guion bajo (2 a 60).'
  }
  return otros.includes(codigo) ? 'Ya hay otro con este código.' : null
}

/** Las mismas reglas que el backend (`GuardarProtocoloRequest` y `Condicion.de`), dichas sobre el campo. */
export function validarCondicion(condicion: Condicion, codigosHermanos: readonly string[]): ErroresDeCondicion {
  const errores: ErroresDeCondicion = {}
  const codigo = errorDeCodigo(condicion.codigo, codigosHermanos)
  if (codigo) errores.codigo = codigo
  if (!condicion.enunciado.trim()) {
    errores.enunciado = 'Escribe qué se evalúa.'
  } else {
    const enunciado = largo(condicion.enunciado, LIMITES.enunciado)
    if (enunciado) errores.enunciado = enunciado
  }
  const pregunta = largo(condicion.pregunta, LIMITES.pregunta)
  if (pregunta) errores.pregunta = pregunta
  const cita = largo(condicion.cita, LIMITES.cita)
  if (cita) errores.cita = cita
  if (!Number.isInteger(condicion.unidadesAdicionales) || condicion.unidadesAdicionales < 0) {
    errores.unidadesAdicionales = 'Es un número entero desde 0.'
  }
  if (condicion.afectadosDesde != null && (!Number.isInteger(condicion.afectadosDesde) || condicion.afectadosDesde < 1)) {
    errores.afectadosDesde = 'Es un número entero desde 1.'
  }
  const { umbralActuar: actuar, umbralPreguntar: preguntar } = condicion
  if (!(preguntar >= 0.01 && actuar <= 1 && preguntar <= actuar)) {
    errores.umbrales = 'Los dos van entre 1 % y 100 %, y el de preguntar no puede pasar al de actuar.'
  }
  return errores
}

export function validarTipo(tipo: TipoDeSuceso, codigosOtros: readonly string[]): ErroresDeTipo {
  const errores: ErroresDeTipo = {}
  const codigo = errorDeCodigo(tipo.codigo, codigosOtros)
  if (codigo) errores.codigo = codigo
  if (!tipo.nombre.trim()) {
    errores.nombre = 'Escribe cómo lo va a leer el ciudadano.'
  } else {
    const nombre = largo(tipo.nombre, LIMITES.nombre)
    if (nombre) errores.nombre = nombre
  }
  return errores
}

/** Todo lo que el backend rechazaría al guardar, en frases con los nombres en vez de los códigos. */
export function validarProtocolo(datos: GuardarProtocolo): string[] {
  const errores: string[] = []
  const nota = largo(datos.nota, LIMITES.nota)
  if (nota) errores.push(`Nota de la versión: ${nota}`)
  datos.tipos.forEach((tipo, indice) => {
    const otros = datos.tipos.filter((_, i) => i !== indice).map((uno) => uno.codigo)
    const nombre = tipo.nombre.trim() || tipo.codigo || `Tipo ${indice + 1}`
    for (const mensaje of Object.values(validarTipo(tipo, otros))) {
      errores.push(`${nombre}: ${mensaje}`)
    }
    tipo.condiciones.forEach((condicion, j) => {
      const hermanos = tipo.condiciones.filter((_, k) => k !== j).map((una) => una.codigo)
      const titulo = condicion.enunciado.trim() || condicion.codigo || `regla ${j + 1}`
      for (const mensaje of Object.values(validarCondicion(condicion, hermanos))) {
        errores.push(`${nombre} › ${titulo}: ${mensaje}`)
      }
    })
  })
  return errores
}

export type Cambio = {
  clase: 'agregado' | 'cambiado' | 'quitado'
  tipo: string
  condicion: string | null
  detalle: string
}

const ASPECTOS: { campos: (keyof Condicion)[]; texto: string }[] = [
  { campos: ['enunciado'], texto: 'qué se evalúa' },
  { campos: ['pregunta'], texto: 'la pregunta al testigo' },
  { campos: ['afectadosDesde'], texto: 'la regla por cantidad' },
  { campos: ['unidadesAdicionales', 'tipoMinimo', 'prioridad'], texto: 'qué se manda' },
  { campos: ['derivaAPersona'], texto: 'quién decide' },
  { campos: ['umbralActuar', 'umbralPreguntar'], texto: 'qué tan seguro tiene que estar' },
  { campos: ['cita'], texto: 'de dónde sale' },
  { campos: ['codigo'], texto: 'el código' },
]

function nombreDeCondicion(condicion: Condicion) {
  return condicion.enunciado.trim() || condicion.codigo
}

/** Qué cambia de `antes` (el vigente, o null si no hay) a `despues`. Tipos y reglas se reconocen por su código. */
export function cambiosEntre(antes: TipoDeSuceso[] | null, despues: TipoDeSuceso[]): Cambio[] {
  const cambios: Cambio[] = []
  const previos = antes ?? []
  const codigosPrevios = previos.map((tipo) => tipo.codigo)
  const codigosNuevos = despues.map((tipo) => tipo.codigo)
  despues.forEach((tipo) => {
    const anterior = previos.find((uno) => uno.codigo === tipo.codigo)
    if (!anterior) {
      const reglas = tipo.condiciones.length
      cambios.push({ clase: 'agregado', tipo: tipo.nombre, condicion: null, detalle: reglas === 1 ? 'Tipo nuevo, con 1 regla.' : `Tipo nuevo, con ${reglas} reglas.` })
      return
    }
    if (anterior.nombre !== tipo.nombre) {
      cambios.push({ clase: 'cambiado', tipo: tipo.nombre, condicion: null, detalle: `Cambió el nombre: antes «${anterior.nombre}».` })
    }
    // El orden importa: es el orden en que la app le muestra los tipos al ciudadano.
    const enComunAntes = codigosPrevios.filter((codigo) => codigosNuevos.includes(codigo))
    const enComunDespues = codigosNuevos.filter((codigo) => codigosPrevios.includes(codigo))
    if (enComunAntes.indexOf(tipo.codigo) !== enComunDespues.indexOf(tipo.codigo)) {
      cambios.push({ clase: 'cambiado', tipo: tipo.nombre, condicion: null, detalle: 'Cambió de lugar en la lista de la app.' })
    }
    tipo.condiciones.forEach((condicion) => {
      const previa = anterior.condiciones.find((una) => una.codigo === condicion.codigo)
      if (!previa) {
        cambios.push({ clase: 'agregado', tipo: tipo.nombre, condicion: nombreDeCondicion(condicion), detalle: 'Regla nueva.' })
        return
      }
      const que = ASPECTOS.filter(({ campos }) => campos.some((campo) => (previa[campo] ?? null) !== (condicion[campo] ?? null))).map(
        ({ texto }) => texto,
      )
      if (que.length > 0) {
        cambios.push({ clase: 'cambiado', tipo: tipo.nombre, condicion: nombreDeCondicion(condicion), detalle: `Cambió ${que.join(', ')}.` })
      }
    })
    anterior.condiciones
      .filter((previa) => !tipo.condiciones.some((una) => una.codigo === previa.codigo))
      .forEach((previa) => cambios.push({ clase: 'quitado', tipo: tipo.nombre, condicion: nombreDeCondicion(previa), detalle: 'Regla quitada.' }))
  })
  previos
    .filter((tipo) => !codigosNuevos.includes(tipo.codigo))
    .forEach((tipo) => cambios.push({ clase: 'quitado', tipo: tipo.nombre, condicion: null, detalle: 'Tipo quitado, con todas sus reglas.' }))
  return cambios
}

function textoONada(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null
}

function numeroONada(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

/**
 * Lee un protocolo de un archivo JSON con el mismo formato con el que se guarda. No guarda nada: devuelve lo que
 * trae, o la lista de lo que hay que corregir.
 */
export function leerArchivo(texto: string): { datos: GuardarProtocolo } | { errores: string[] } {
  let crudo: unknown
  try {
    crudo = JSON.parse(texto)
  } catch {
    return { errores: ['No es un archivo JSON válido.'] }
  }
  if (!crudo || typeof crudo !== 'object' || !Array.isArray((crudo as { tipos?: unknown }).tipos)) {
    return { errores: ['No tiene la lista de tipos de suceso ("tipos").'] }
  }
  const errores: string[] = []
  const tipos: TipoDeSuceso[] = ((crudo as { tipos: unknown[] }).tipos).map((tipoCrudo, i) => {
    const tipo = (tipoCrudo ?? {}) as Record<string, unknown>
    const nombre = textoONada(tipo.nombre) ?? ''
    const condicionesCrudas = Array.isArray(tipo.condiciones) ? tipo.condiciones : []
    return {
      codigo: textoONada(tipo.codigo) ?? '',
      nombre,
      condiciones: condicionesCrudas.map((condicionCruda, j) => {
        const condicion = (condicionCruda ?? {}) as Record<string, unknown>
        const actuar = numeroONada(condicion.umbralActuar)
        const preguntar = numeroONada(condicion.umbralPreguntar)
        const titulo = `${nombre || `Tipo ${i + 1}`} › ${textoONada(condicion.enunciado) ?? `regla ${j + 1}`}`
        if (actuar === null || preguntar === null) {
          errores.push(`${titulo}: le faltan los dos umbrales (umbralActuar y umbralPreguntar).`)
        }
        const tipoMinimo = condicion.tipoMinimo ?? null
        if (tipoMinimo !== null && !TIPOS_DE_UNIDAD.includes(tipoMinimo as TipoUnidad)) {
          errores.push(`${titulo}: el tipo mínimo tiene que ser IA, II o III.`)
        }
        const prioridad = condicion.prioridad ?? null
        if (prioridad !== null && !['ROJA', 'AMARILLA', 'VERDE'].includes(prioridad as string)) {
          errores.push(`${titulo}: la prioridad tiene que ser ROJA, AMARILLA o VERDE.`)
        }
        return {
          codigo: textoONada(condicion.codigo) ?? '',
          enunciado: textoONada(condicion.enunciado) ?? '',
          pregunta: textoONada(condicion.pregunta),
          umbralActuar: actuar ?? 0,
          umbralPreguntar: preguntar ?? 0,
          unidadesAdicionales: numeroONada(condicion.unidadesAdicionales) ?? 0,
          tipoMinimo: TIPOS_DE_UNIDAD.includes(tipoMinimo as TipoUnidad) ? (tipoMinimo as TipoUnidad) : null,
          derivaAPersona: condicion.derivaAPersona === true,
          cita: textoONada(condicion.cita),
          afectadosDesde: numeroONada(condicion.afectadosDesde),
          prioridad: ['ROJA', 'AMARILLA', 'VERDE'].includes(prioridad as string) ? (prioridad as Prioridad) : null,
        }
      }),
    }
  })
  const datos: GuardarProtocolo = { nota: textoONada((crudo as { nota?: unknown }).nota), tipos }
  const todos = [...errores, ...validarProtocolo(datos)]
  return todos.length > 0 ? { errores: [...new Set(todos)] } : { datos }
}

/**
 * Los errores que devolvió el backend al guardar, con los nombres de los tipos y reglas en vez de las rutas de los
 * campos (`tipos[0].condiciones[1].enunciado`) o de los códigos.
 */
export function erroresDelServidor(
  campos: { campo: string; mensaje: string }[] | undefined,
  detalle: string,
  tipos: TipoDeSuceso[],
): string[] {
  if (campos && campos.length > 0) {
    return campos.map(({ campo, mensaje }) => {
      const ruta = /^tipos\[(\d+)\](?:\.condiciones\[(\d+)\])?/.exec(campo)
      if (!ruta) {
        return campo === 'nota' ? `Nota de la versión: ${mensaje}` : mensaje
      }
      const tipo = tipos[Number(ruta[1])]
      const condicion = ruta[2] !== undefined ? tipo?.condiciones[Number(ruta[2])] : undefined
      const donde = [tipo?.nombre, condicion ? nombreDeCondicion(condicion) : null].filter(Boolean).join(' › ')
      return donde ? `${donde}: ${mensaje}` : mensaje
    })
  }
  // Los conflictos del dominio nombran por código: se cambian por los nombres que ve la persona.
  // Los más largos primero: así ATRAPADO no se come el principio de ATRAPADO_2.
  const nombres = tipos
    .flatMap((tipo) => [
      [tipo.codigo, tipo.nombre] as const,
      ...tipo.condiciones.map((condicion) => [condicion.codigo, nombreDeCondicion(condicion)] as const),
    ])
    .filter(([codigo]) => codigo.length > 1)
    .sort(([a], [b]) => b.length - a.length)
  let texto = detalle
  for (const [codigo, nombre] of nombres) {
    texto = texto.replace(new RegExp(`\\b${codigo}\\b`, 'g'), `«${nombre}»`)
  }
  return [texto]
}
