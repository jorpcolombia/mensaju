# Material para la App Store

Todo lo que pide App Store Connect para publicar Mensaju (`com.mensaju.app`), listo para copiar. Las carpetas siguen el formato de `fastlane deliver`, por si luego se sube con esa herramienta.

- `metadata/<idioma>/`: nombre, subtítulo, texto promocional, descripción, palabras clave, notas y enlaces en español (México), inglés y portugués (Brasil). El idioma principal es `es-MX`, el español de Latinoamérica en la App Store.
- `metadata/review_information/notes.txt`: las notas para quien revisa la app, en inglés.
- `screenshots/`: las capturas, hechas con `scripts/store-screenshots.py` a partir de las pantallas reales que deja GitHub Actions. Con un solo idioma, la App Store muestra las mismas en los demás.
- El icono de 1024 × 1024 ya va dentro de la app (`Mensaju/Resources/Assets.xcassets/AppIcon.appiconset`); no se sube aparte.

`release_notes.txt` ("Novedades") no se pide en la primera versión; sirve para TestFlight.

## Hacer las capturas

```bash
gh run list --workflow ios.yml
gh run download <id> -n ios-screenshots -D capturas
python apps/ios/scripts/store-screenshots.py capturas
```

## Datos de la ficha

| Campo | Valor |
|---|---|
| Categorías | Redes sociales; secundaria, Negocios |
| Precio | Gratis, sin compras dentro de la app |
| Copyright | `2027 Mensaju`: cámbialo por el nombre legal del titular si es otro |
| Cifrado | Solo HTTPS estándar; ya declarado en la app (`ITSAppUsesNonExemptEncryption: false`) |
| URL de soporte | `https://mensaju.com`. Apple exige que lleve a datos de contacto reales: falta una página de soporte |

## Privacidad de la app

¿Recopilan datos? **Sí**. ¿Se usan para rastrear? **No**. Todos están **vinculados a la identidad** y su único fin es **Funcionalidad de la app**. Son los mismos de `Mensaju/Resources/PrivacyInfo.xcprivacy`; si cambia uno, cambia el otro.

| Tipo en App Store Connect | Qué es en Mensaju |
|---|---|
| Nombre | El del perfil del equipo o el que una organización le pone a su cliente |
| Correo electrónico | Para entrar con correo o Google |
| Número de teléfono | Para entrar y recibir mensajes |
| Correos o mensajes de texto | El contenido de las conversaciones |
| Fotos o videos | Los que se envían |
| Datos de audio | Notas de voz, que además se transcriben |
| Otro contenido del usuario | Documentos, reacciones y votos |
| ID de usuario | El de la cuenta |
| ID de dispositivo | El token de notificaciones, cuando se active push |

No se recopilan ubicación, contactos, datos financieros, de salud, de navegación ni de publicidad. Cuando la app envíe ubicación o contactos, hay que agregarlos.

## Clasificación por edad

Responde **Sí** a *mensajería y chat* y a *contenido generado por usuarios*, y **No** a lo demás (violencia, sexo, apuestas, concursos, acceso web sin restricciones, publicidad). Después sube la clasificación a **18+**: los términos de Mensaju exigen ser mayor de 18 años.

## Antes de enviarla a revisión

Bloquean la publicación:

1. Cuenta de Apple Developer (US$ 99 al año), firma y una compilación subida a TestFlight.
2. **Entrar con Apple** (norma 4.8), porque la app ofrece entrar con Google.
3. **Borrar la cuenta del equipo desde la app** (5.1.1): hoy solo los clientes pueden borrar sus datos.
4. **Reportar contenido desde la app** (1.2): la web ya lo tiene; en la app solo se puede bloquear.
5. El acceso para revisores (`REVIEW_PHONE` y `REVIEW_CODE`) activo en producción, con una conversación de ejemplo. El número y el código se escriben en App Store Connect, no aquí.
6. Nombre, correo y teléfono de contacto para la revisión.
7. Página de soporte con datos de contacto.
8. Probarla en un iPhone real, también la cámara, el micrófono y el QR.

El resto de lo pendiente está en [CLAUDE.md](../CLAUDE.md), "Before the App Store".
