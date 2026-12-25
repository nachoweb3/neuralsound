# NeuralSound

Estudio musical con IA: escribe una idea, genera canciones completas y ábrelas en un DAW multipista para mezclarlas y exportarlas en WAV, FLAC o MP3.

**Web:** [neuralsound.app](https://neuralsound.app)

![Captura de neuralsound.app](docs/screenshot.webp?v=2)

## Publicación en Vercel

El sitio son archivos estáticos (HTML, CSS y JavaScript). El repositorio está conectado al proyecto `neuralsound` de Vercel.

- Cada push a la rama `main` lanza un despliegue de producción automático.
- Vercel publica el sitio en [neuralsound.app](https://neuralsound.app) y redirige `www.neuralsound.app` a ese dominio.
- `vercel.json` define la redirección, las cabeceras de seguridad y la caché de estáticos; `404.html` es la página de error propia.
- Las fuentes se sirven desde `/fonts` y no se cargan desde servicios externos.
- No hace falta cambiar el DNS: los dominios ya apuntan a Vercel.
