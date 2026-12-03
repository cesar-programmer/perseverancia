// Configuración de Vite.
// Proxy /nasa → mars.nasa.gov: el servidor de la NASA no envía cabecera CORS,
// así que el navegador no puede leer su JSON directamente desde localhost.
// Vite lo pide por nosotros (en el servidor) y se lo pasa a la página.
export default {
  server: {
    proxy: {
      '/nasa': {
        target: 'https://mars.nasa.gov',
        changeOrigin: true,
        rewrite: (ruta) => ruta.replace(/^\/nasa/, ''),
        // El proxy se identifica con un nombre propio en vez de reenviar el del navegador:
        // la NASA rechaza (403) a los navegadores "HeadlessChrome", como el de npm run check.
        headers: { 'User-Agent': 'perseverancia-sim/1.0 (proyecto educativo)' },
      },
    },
  },
};
