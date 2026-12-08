# Despliegue en Vercel (`moneyflow-frontend`)

## 1. Arquitectura de proxy first-party (`/api/v1/*`)
En producción, el navegador realiza todas las peticiones de API de forma **same-origin** hacia `/api/v1/*` en el dominio de Vercel. `next.config.ts` reenvía esas rutas mediante `rewrites()` hacia el `api-gateway` desplegado en Render (`BACKEND_ORIGIN`).

Esto evita bloqueos de cookies third-party en Safari/móvil porque las cabeceras `Set-Cookie` (`httpOnly`) emitidas por Render se entregan bajo el origen de Vercel como cookies **first-party**.

## 2. Configuración de despliegue en Vercel
- **Rama de producción:** `main`
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Install Command:** `npm ci`

### Variables de entorno en Vercel
| Variable | Valor recomendado | Alcance |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | Cliente y servidor (browser usa rutas relativas same-origin) |
| `BACKEND_ORIGIN` | `https://<tu-render>.onrender.com` | Solo server-side (`next.config.ts` `rewrites()`) |
| `NEXT_PUBLIC_DEFAULT_TIMEZONE` | `America/Lima` | Cliente y servidor |

> [!IMPORTANT]
> `BACKEND_ORIGIN` no debe llevar barra final (`/`), aunque `next.config.ts` normaliza espacios y barras finales automáticamente. En desarrollo local, omite `BACKEND_ORIGIN` y usa `NEXT_PUBLIC_API_URL=http://localhost:3000`.

## 3. Paridad requerida en Render (`moneyflow-backend`)
En el servicio `api-gateway` de Render, configura exactamente el dominio de producción de Vercel para mantener paridad en CORS y enlaces de correo/verificación:
- `CORS_ORIGIN=https://<tu-app>.vercel.app`
- `FRONTEND_URL=https://<tu-app>.vercel.app`
- Cookies de sesión (`Set-Cookie`): deben emitirse `httpOnly`, `Secure`, `Path=/` y **sin** atributo `Domain` apuntando a `onrender.com`, para que el navegador las acepte como cookies first-party del dominio de Vercel al pasar por el proxy.
