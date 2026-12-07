// Llamadas a la API de cuentas y progreso. Su dirección sale de VITE_API_URL al construir el sitio; en «npm run dev»,
// por defecto, /api/v1 (Vite la pasa a la API local). Sin dirección no hay cuenta y el sitio no hace ninguna petición:
// así son las copias estáticas y las pruebas de las fases 1 y 2.
export const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '/api/v1' : '');

export class ApiFailure extends Error {
  constructor(status, code, message, details) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.details = details; // lista { ruta, mensaje } en algunos errores (una placa que no valida)
  }
}

/* api('POST', '/auth/login', { email, password }): el JSON de la respuesta, null si no trae, o ApiFailure con el
   código de error de la API (sin_conexion si no responde) */
export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method, credentials: 'include', cache: 'no-store',
      ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiFailure(0, 'sin_conexion');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiFailure(res.status, data?.error?.codigo ?? 'error', data?.error?.mensaje, data?.error?.detalles);
  return data;
}
