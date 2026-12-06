# Guía sencilla para terminar de publicar (sin saber programar)

¡Buena noticia! **La parte técnica de la base de datos (Supabase) ya está creada y conectada automáticamente** en este proyecto (`finanzas-hogar`).

Solo faltan **3 pasos rápidos** desde tu navegador (todo 100% gratis):

---

## Paso 1: Subir la página a tu cuenta de GitHub y activarla (3 minutos)

1. Entra a [github.com](https://github.com) e inicia sesión en tu cuenta nueva.
2. Haz clic en el botón verde **New** (o el signo `+` arriba a la derecha → **New repository**).
3. En **Repository name** escribe: `finanzas-hogar`
4. Déjalo en **Public** (necesario para usar GitHub Pages gratis; tus gastos son 100% privados porque viven en Supabase protegidos con contraseña).
5. Haz clic en **Create repository**.
6. En la pantalla siguiente, haz clic en el enlace azul **uploading an existing file**.
7. Abre en Windows la carpeta del proyecto:
   `C:\Users\User\.gemini\antigravity\scratch\gastos-familiares`
8. Selecciona **todos los archivos y carpetas de adentro** (`index.html`, `styles.css`, `supabase-config.js`, `js`, `automation`, `supabase`, `README.md`, `GUIA-CONFIGURACION.md`) y arrástralos juntos al cuadro de GitHub.
9. Espera unos segundos a que terminen de cargar y abajo haz clic en el botón verde **Commit changes**.
10. Ahora activa la página web:
    - En tu repositorio entra a **Settings** (pestaña arriba) → **Pages** (menú izquierdo).
    - En **Branch**, cambia `None` por **`main`** (deja `/ (root)`) y haz clic en **Save**.
11. Espera 1 a 2 minutos, recarga la página y arriba aparecerá tu enlace web funcionando, parecido a:
    `https://TU-USUARIO.github.io/finanzas-hogar/`
    *(Opcional: en **Settings → Collaborators → Add people** puedes invitar a `moisesvillenam` para que tu hijo pueda ayudarte cuando quiera).*

---

## Paso 2: Crear las cuentas de tu familia (2 minutos)

1. Abre tu enlace web (desde la PC o el celular) y entra a la pestaña **👨‍👩‍👦 Familia y Nube**.
2. **Tú (Mamá):** escribe tu correo y una contraseña, haz clic en **Crear cuenta nueva** (si te llega un correo de confirmación, ábrelo y confirma), inicia sesión y elige **Opción 1: Crear un hogar nuevo**.
3. Verás un **Código de invitación** de 8 letras/números.
4. **Tu esposo y tu hijo:** abren el mismo enlace en sus celulares, crean cada uno su cuenta, eligen **Opción 2: Unirme con código de invitación**, pegan ese código y ¡listo! Los 3 verán los mismos gastos en tiempo real.

> **Consejo (opcional):** Si quieres que las cuentas entren directo sin esperar correo de confirmación, en tu panel de Supabase (`finanzas-hogar`) ve a **Authentication → Providers → Email** y desactiva *Confirm email* mientras registran las 3 cuentas.

---

## Paso 3: Conectar los correos de tarjeta del Gmail de tu esposo (3 minutos)

Esto se hace **una sola vez** y corre gratis las 24 horas dentro del Gmail de tu esposo (sin compartir contraseñas ni dejar ninguna PC prendida):

1. En la app web (ya iniciada tu sesión), ve a la pestaña **💳 Tarjetas y Gmail**.
2. Baja hasta **Conexión automática 24/7 con el Gmail de tu esposo**.
3. Haz clic en **📋 Copiar código listo para Gmail** (o en **⬇ Descargar código (.txt)** para enviárselo por WhatsApp). **Ya lleva todos los datos y el token secreto completados automáticamente.**
4. En el navegador donde esté abierto el **Gmail de tu esposo**, entra a [script.google.com](https://script.google.com) y haz clic en **Nuevo proyecto**.
5. Borra las 3 líneas de ejemplo, pega todo el código y guarda (icono de disquete).
6. En el menú superior selecciona `probarLecturaSinEnviar` y haz clic en **Ejecutar**:
   - La primera vez Google mostrará una pantalla de permisos; haz clic en **Revisar permisos** → elige la cuenta de tu esposo → **Configuración avanzada** → **Ir a Proyecto sin título (no seguro)** → **Permitir** *(es un script privado creado en su propia cuenta, por eso Google muestra ese aviso)*.
   - Revisa abajo en el registro que encontró los correos del banco.
7. Finalmente, selecciona arriba `instalarDisparadorAutomatico` y haz clic en **Ejecutar** una sola vez.
8. ¡Listo! Cada 10 minutos revisará los correos nuevos de tarjeta en el Gmail de tu esposo y los enviará automáticamente a la pestaña **Tarjetas y Gmail** para que los revises y confirmes la categoría.
