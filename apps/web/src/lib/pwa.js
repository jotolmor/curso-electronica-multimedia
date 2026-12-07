// App instalable: registra el service worker (src/lib/sw.js). Solo en «npm run build»: ni en desarrollo ni en las
// copias privadas, que no lo llevan. Fuera de https y de localhost el navegador no lo permite y no pasa nada.
export function startOffline() {
  if (import.meta.env.MODE !== 'production' || !('serviceWorker' in navigator)) return;
  // sw.js está en la carpeta del sitio, una por encima de assets/, donde está este código una vez construido
  const register = () => navigator.serviceWorker.register(new URL(/* @vite-ignore */ '../sw.js', import.meta.url), { updateViaCache: 'none' })
    .catch(error => console.info('Sin uso sin conexión:', error.message));
  // Después de la carga, para no competir con la página
  if (document.readyState === 'complete') register();
  else addEventListener('load', register, { once: true });
}
