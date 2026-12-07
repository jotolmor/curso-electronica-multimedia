// Errores de la API. Siempre salen como { error: { codigo, mensaje } }: el sitio traduce por el código; el mensaje,
// en español, es para quien lea la respuesta. Nunca llevan detalles internos.
export class ApiError extends Error {
  /* detalles, opcional: lista para quien hizo la petición (por ejemplo, los errores de una placa que no valida) */
  constructor(statusCode, codigo, mensaje, detalles) {
    super(mensaje);
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

const BY_STATUS = {
  400: ['entrada_no_valida', 'La petición no es válida.'],
  401: ['sin_sesion', 'Hace falta iniciar sesión.'],
  403: ['prohibido', 'No tienes permiso para esto.'],
  404: ['no_encontrado', 'No existe.'],
  405: ['metodo_no_permitido', 'Método no permitido.'],
  413: ['demasiado_grande', 'La petición es demasiado grande.'],
  415: ['tipo_no_admitido', 'El cuerpo de la petición tiene que ser JSON.'],
  429: ['demasiadas_peticiones', 'Demasiadas peticiones. Prueba de nuevo dentro de un rato.'],
};

export function errorHandler(err, request, reply) {
  let status = err.statusCode ?? 500;
  let codigo, mensaje, detalles;
  if (err instanceof ApiError) {
    ({ codigo, message: mensaje, detalles } = err);
    if (status >= 500) request.log.error(err.cause ?? err);
  }
  else if (err.validation) {
    status = 400;
    codigo = 'entrada_no_valida';
    mensaje = 'La petición no es válida: ' + err.message;
  } else if (status < 500 && BY_STATUS[status]) [codigo, mensaje] = BY_STATUS[status];
  else if (status < 500) [codigo, mensaje] = BY_STATUS[400];
  else {
    status = 500;
    request.log.error(err);
    codigo = 'error_interno';
    mensaje = 'Algo ha fallado en el servidor.';
  }
  reply.code(status).send({ error: { codigo, mensaje, ...(detalles && { detalles }) } });
}

export function notFoundHandler(request, reply) {
  reply.code(404).send({ error: { codigo: 'no_encontrado', mensaje: 'No existe esta ruta.' } });
}
