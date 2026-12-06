# Un secreto desde Irlanda · Navidad 2026

Una entrada navideña con una palabra mágica que abre un mapa de cartas animadas. La entrada es pública; el contenido de las cartas y las fotografías se publican cifrados con AES-256-GCM y una clave derivada mediante PBKDF2-SHA-256.

## Probar en tu PC

Requiere Node.js 20 o superior. No necesita instalar paquetes.

```bash
npm run build
npm run dev
```

Abre <http://localhost:3000>. Para detener el servidor, pulsa Ctrl+C en el terminal.

La web empieza siempre por la entrada misteriosa. La contraseña abre el mapa en cualquier fecha; tú decides cuándo comunicarla. No se abre automáticamente al llegar Navidad. Al recargar se vuelve a pedir la contraseña. **Sellar el mapa** lo cierra sin recargar.

## Editar los regalos

- **`privado/contenido.js`**: personas, mensajes, fotos y regalos.
- **`privado/assets/images/`**: fotografías originales.
- **`.local/clave.txt`**: contraseña de esta sorpresa. No se publica ni se incluye en Git.
- **`public/ajustes.js`**: textos públicos de la entrada y música.
- **`src/`**: código del mapa y de las cartas. El archivo de ejemplo contiene datos ficticios.
- **`docs/`**: publicación generada, con la entrada y la carta cifrada. No edites aquí: se regenera.

Para añadir una foto, cópiala a `privado/assets/images/` y escribe su ruta en el regalo correspondiente:

```js
{ titulo: "Tu sorpresa", foto: "assets/images/emma-regalo-1.jpg", paquete: "03", descripcion: "¡Feliz Navidad!" }
```

Puedes añadir varias entradas en `regalos: [ ... ]`; aparecerán Anterior y Siguiente. `fotoPortada` es la foto opcional de la carta cerrada. Después de cada cambio, ejecuta `npm run build`.

## Presentación de Papá Noel

Después de acertar la contraseña aparece la animación de Papá Noel y se reproduce la narración de ElevenLabs aportada por Pablo. El audio se ha separado en 13 frases para acompasar los subtítulos y los momentos de Emma y Liam. La presentación completa dura aproximadamente un minuto.

La voz se reproduce con archivos de audio y no necesita voces instaladas en el navegador. La música baja mientras habla. **Saltar**, Esc o **Sellar el mapa** detienen la narración. Si el dispositivo pide un gesto adicional, pulsa **Escuchar a Papá Noel**. Al final del mapa, **Volver a ver a Papá Noel** repite la presentación sin pedir otra vez la contraseña.

El guion está en `privado/guion-santa.json`, el índice de las frases en `privado/narracion.json` y los MP3 en `privado/assets/audio/elevenlabs/`. El generador los incorpora cifrados en la carta; esos archivos privados no se suben a GitHub. Cambiar regalos o fotografías no exige regenerar la voz.

## Música al entrar

Está activada por defecto en cada visita y tiene un botón para silenciarla. Si el navegador bloquea el sonido automático, empieza con el primer toque o pulsación en la página, incluido el campo de contraseña. El botón muestra el estado real de reproducción. Al silenciarla, no vuelve a activarse durante esa visita hasta que pulses el botón.

Si cambias de pestaña, se pausa; al regresar se reanuda si ya habías interactuado y no la habías silenciado. En la entrada y en el mapa se utiliza un único reproductor.

La música incluida es **«Un secreto desde Irlanda»**, una composición original de 64 segundos con celesta, arpa, cuerdas y flauta, configurada para repetirse en bucle. El MP3 está en `public/assets/audio/un-secreto-desde-irlanda.mp3` y se publica con la entrada.

Para sustituirla por otro MP3, copia el archivo a `public/assets/audio/navidad.mp3`, cambia `musica` en `public/ajustes.js` a `"assets/audio/navidad.mp3"` y ejecuta `npm run build`. Si prefieres las campanillas generadas en directo, deja `musica: ""`. El script opcional `scripts/componer.py` conserva la partitura y la síntesis de la composición original; requiere Python con numpy y scipy para regenerar el WAV.

## GitHub y publicación

En un repositorio público se pueden guardar el código genérico y la publicación cifrada. `.gitignore` excluye `privado/`, `.local/` y los ZIP. **Utiliza Git para subir el proyecto**: respeta esas exclusiones. Conserva una copia local de los archivos privados, porque GitHub no los respalda.

Desde la carpeta del proyecto en tu PC:

```bash
git init -b main
git add .
git status --short
git commit -m "Create encrypted Christmas gift website"
```

Comprueba que no aparecen `.local/clave.txt` ni `privado/` en la lista. Luego crea en tu cuenta de GitHub un repositorio público vacío llamado `navidad-2026`, sin README inicial. Conecta el repositorio y sube el primer commit:

```bash
git remote add origin git@github.com:Killo0077/navidad-2026.git
git push -u origin main
```

En **Settings → Pages**, elige **Deploy from a branch**, rama **main**, carpeta **/docs**, y guarda. GitHub mostrará allí la dirección publicada. El enlace previsto es `https://Killo0077.github.io/navidad-2026/`; no es una confirmación de publicación.

Para publicar cambios posteriores:

```bash
npm run build
npm test
git add .
git commit -m "Update Christmas website"
git push
```

Elige una contraseña nueva en `.local/clave.txt` y vuelve a generar la página si necesitas cambiarla. El repositorio conserva versiones cifradas antiguas: cambiar la contraseña no elimina las copias anteriores de las cartas. Mantén en privado las claves que aún protejan sorpresas.

## Comprobaciones

`npm test` comprueba el descifrado correcto, el rechazo de claves erróneas y de cartas manipuladas, y la ausencia de la contraseña y de los datos privados en los archivos publicados. El servidor de prueba solo sirve `docs/`.

Fuentes: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), [audio y reproducción automática](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay), [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey).
