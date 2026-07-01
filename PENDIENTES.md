# Tareas Pendientes

## Google OAuth — Activar "Sign in with Google"

El botón ya está implementado en el login. Para activarlo, el administrador debe completar estos pasos:

### 1. Crear credenciales en Google Cloud Console

1. Ir a [https://console.cloud.google.com](https://console.cloud.google.com)
2. Seleccionar o crear un proyecto
3. Ir a **APIs & Services → Credentials**
4. Clic en **Create Credentials → OAuth 2.0 Client ID**
5. Tipo de aplicación: **Web application**
6. En **Authorized redirect URIs**, agregar:
   - Producción: `https://<tu-dominio>/api/auth/google/callback`
   - Desarrollo (opcional): `https://<tu-replit-dev-domain>/api/auth/google/callback`
7. Guardar y copiar el **Client ID** y **Client Secret**

### 2. Configurar los secretos en Replit

En la pestaña **Secrets** del proyecto, agregar:

| Nombre | Valor |
|--------|-------|
| `GOOGLE_CLIENT_ID` | El Client ID de Google |
| `GOOGLE_CLIENT_SECRET` | El Client Secret de Google |
| `GOOGLE_CALLBACK_URL` | `https://<tu-dominio>/api/auth/google/callback` |

### 3. Reiniciar el servidor

Después de agregar los secretos, reiniciar el workflow **Start application**.

### Comportamiento esperado

- Solo usuarios **ya existentes** en la base de datos pueden entrar con Google (por email).
- Si el email de Google no tiene cuenta, se muestra: *"No account is linked to that Google address — contact your admin"*.
- Los admins pueden crear cuentas normalmente; el usuario simplemente usa Google en lugar de contraseña.
