"use strict";try{let n=function(e){if(!d()||e==null)return e;const o=h(e),t=l.get(o);if(t!==void 0)return t;if(/\d/.test(o)){const s=o.match(/\d+/g),r=l.get(o.replace(/\d+/g,"#"));if(r!==void 0){let i=0;return r.replace(/#/g,()=>s[i++]??"#")}}const a=/^(.*?)([\s↻…:]+)$/.exec(o);if(a&&l.has(a[1]))return l.get(a[1])+a[2];if(o.endsWith(f)){const s=o.slice(0,-f.length).trim();return`${s?`${n(s)} `:""}${x}`}return e},A=function(e){const o=e.nodeType===1?e:e.parentElement;return!o||!!o.closest(y)},q=function(e){return!!e.closest(k)},g=function(e,o){if(A(e))return;const t=e.data;let a=u.get(e);if((a===void 0||o&&t!==n(a)&&t!==a)&&(a=t),!o){u.has(e)&&t!==a&&(e.data=a);return}const s=h(a);if(!s||!/[A-Za-z]/.test(s))return;const r=n(s);if(r===s)return;u.set(e,a);const i=a.match(/^\s*/)[0],E=a.match(/\s*$/)[0],C=i+r+E;t!==C&&(e.data=C)},m=function(e,o){if(q(e))return;let t=v.get(e);for(const a of w){if(!e.hasAttribute(a))continue;const s=e.getAttribute(a);let r=t?.[a];if((r===void 0||o&&s!==n(r)&&s!==r)&&(r=s),!o){t?.[a]!==void 0&&s!==r&&e.setAttribute(a,r);continue}const i=n(r);i!==r&&(t||(t={},v.set(e,t)),t[a]=r,s!==i&&e.setAttribute(a,i))}},j=function(e,o){if(!e)return;if(e.nodeType===3){g(e,o);return}if(e.nodeType!==1||q(e))return;m(e,o);const t=document.createTreeWalker(e,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:a=>a.nodeType===1&&a.matches(k)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});for(let a=t.nextNode();a;a=t.nextNode())a.nodeType===3?g(a,o):m(a,o)},b=function(){const e=d();document.documentElement.classList.toggle("ux-lang-es",e),z.disconnect(),c=!0;try{j(document.body,e)}finally{c=!1}e&&z.observe(document.body,{subtree:!0,childList:!0,characterData:!0,attributes:!0,attributeFilter:w})},S=function(e){let o="";const t=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);for(let a=t.nextNode();a;a=t.nextNode()){const s=d()?u.get(a):void 0;o+=s!==void 0&&a.data!==s?s:a.data}return o};const p=`
Go ⟶ Ir
No ⟶ No
OK ⟶ OK
To ⟶ A
Add ⟶ Añadir
Dir ⟶ Dir.
End ⟶ Fin
Fog ⟶ Niebla
Gap ⟶ Hueco
Ink ⟶ Tinta
New ⟶ Nuevo
Off ⟶ Apagado
Pos ⟶ Pos.
all ⟶ todo
and ⟶ y
any ⟶ cualquiera
end ⟶ fin
run ⟶ ejecutar
Band ⟶ Banda
Cell ⟶ Celda
Cols ⟶ Columnas
Copy ⟶ Copiar
Done ⟶ Listo
Draw ⟶ Dibujar
Ease ⟶ Suavizado
Edit ⟶ Editar
Fall ⟶ Caer
Font ⟶ Fuente
From ⟶ Desde
Gain ⟶ Volumen
Grad ⟶ Degr.
Gust ⟶ Ráfaga
Help ⟶ Ayuda
Left ⟶ Izquierda
Lift ⟶ Elevación
Line ⟶ Línea
Loop ⟶ Bucle
Main ⟶ Principal
Mode ⟶ Modo
Mono ⟶ Mono
Mute ⟶ Silencio
Name ⟶ Nombre
None ⟶ Ninguno
Note ⟶ Nota
Once ⟶ Una vez
Open ⟶ Abrir
Page ⟶ Página
Peel ⟶ Despegar
Prim ⟶ Prim.
Redo ⟶ Rehacer
Ring ⟶ Anillo
Rows ⟶ Filas
Sans ⟶ Sans
Seam ⟶ Costura
Seed ⟶ Semilla
Side ⟶ Lado
Size ⟶ Tamaño
Skip ⟶ Saltar
Spin ⟶ Giro
Tail ⟶ Cola
Text ⟶ Texto
Time ⟶ Hora
Type ⟶ Tipo
Undo ⟶ Deshacer
Wave ⟶ Onda
Word ⟶ Palabra
auto ⟶ auto
both ⟶ ambos
down ⟶ abajo
left ⟶ izquierda
loop ⟶ bucle
move ⟶ mover
none ⟶ ninguno
peel ⟶ despegar
text ⟶ texto
wind ⟶ viento
A pos ⟶ Pos. A
About ⟶ Acerca de
Alpha ⟶ Alfa
Angle ⟶ Ángulo
B pos ⟶ Pos. B
Block ⟶ Bloque
Clear ⟶ Borrar
Color ⟶ Color
Count ⟶ Cantidad
Delay ⟶ Retardo
Drift ⟶ Deriva
Erase ⟶ Borrar
Event ⟶ Evento
Field ⟶ Campo
Fixed ⟶ Fijo
Float ⟶ Flotar
Force ⟶ Fuerza
Heart ⟶ Corazón
Icons ⟶ Iconos
Label ⟶ Etiqueta
Lines ⟶ Líneas
Merge ⟶ Unir
Never ⟶ Nunca
Night ⟶ Noche
Orbit ⟶ Órbita
Paper ⟶ Papel
Paste ⟶ Pegar
Point ⟶ Punto
Right ⟶ Derecha
Rings ⟶ Anillos
Rough ⟶ Áspero
Round ⟶ Ronda
Scale ⟶ Escala
Scene ⟶ Escena
Sepia ⟶ Sepia
Serif ⟶ Serif
Shake ⟶ Temblor
Shape ⟶ Forma
Share ⟶ Compartir
Solid ⟶ Sólido
Spawn ⟶ Aparecer
Start ⟶ Empezar
Style ⟶ Estilo
Theme ⟶ Tema
Ticks ⟶ Marcas
Tools ⟶ Herramientas
Width ⟶ Ancho
above ⟶ arriba
below ⟶ abajo
braid ⟶ trenza
cable ⟶ cable
click ⟶ clic
close ⟶ cerrar
enter ⟶ entrar
hover ⟶ al pasar
items ⟶ elementos
layer ⟶ capa
never ⟶ nunca
parts ⟶ partes
repel ⟶ repeler
right ⟶ derecha
smoke ⟶ humo
sound ⟶ sonido
spark ⟶ chispa
start ⟶ inicio
tears ⟶ lágrimas
width ⟶ ancho
words ⟶ palabras
(none) ⟶ (ninguno)
+ Hair ⟶ + Pelo
+ Line ⟶ + Línea
+ Next ⟶ + Siguiente
Accent ⟶ Acento
Action ⟶ Acción
Blocks ⟶ Bloques
Cancel ⟶ Cancelar
Censor ⟶ Censura
Circle ⟶ Círculo
Create ⟶ Crear
Cursor ⟶ Cursor
Dashed ⟶ Discontinuo
Delete ⟶ Eliminar
Design ⟶ Diseño
Direct ⟶ Directo
Dotted ⟶ Punteado
Export ⟶ Exportar
Freeze ⟶ Congelar
Global ⟶ Global
Height ⟶ Alto
Hole X ⟶ Agujero X
Hole Y ⟶ Agujero Y
Jitter ⟶ Variación
Linear ⟶ Lineal
Margin ⟶ Margen
Peeled ⟶ Despegado
Preset ⟶ Preajuste
Radial ⟶ Radial
Radius ⟶ Radio
Random ⟶ Aleatorio
Redo → ⟶ Rehacer →
Remove ⟶ Quitar
Replay ⟶ Repetir
Sketch ⟶ Boceto
Spiral ⟶ Espiral
Target ⟶ Objetivo
Tie id ⟶ Id del nudo
To end ⟶ Al final
Weekly ⟶ Semanal
Zigzag ⟶ Zigzag
copied ⟶ copiado
cursor ⟶ cursor
design ⟶ diseño
enable ⟶ encender
geyser ⟶ géiser
global ⟶ global
height ⟶ alto
hidden ⟶ oculto
layout ⟶ disposición
or Esc ⟶ o Esc
sent ✓ ⟶ enviado ✓
toggle ⟶ alternar
← Undo ⟶ ← Deshacer
Add bow ⟶ Añadir lazo
Choose… ⟶ Elegir…
Compact ⟶ Compacto
Content ⟶ Contenido
Damping ⟶ Amortiguación
Default ⟶ Predeterminado
Density ⟶ Densidad
Diamond ⟶ Rombo
Editing ⟶ Editando
Enabled ⟶ Activado
English ⟶ English
Español ⟶ Español
Feather ⟶ Difuminado
Hold ms ⟶ Retener ms
If done ⟶ Si hecho
If flag ⟶ Si marca
Letters ⟶ Letras
Max pan ⟶ Desplaz. máx.
Message ⟶ Mensaje
Monthly ⟶ Mensual
Opacity ⟶ Opacidad
Options ⟶ Opciones
Palette ⟶ Paleta
Presets ⟶ Preajustes
Restart ⟶ Reiniciar
Restore ⟶ Restaurar
Reverse ⟶ Invertir
Setting ⟶ Ajuste
Show me ⟶ Muéstramelo
Spacing ⟶ Espaciado
Start ° ⟶ Inicio °
Stutter ⟶ Tartamudeo
T-Shirt ⟶ Camiseta
Threads ⟶ Hilos
Top bar ⟶ Barra superior
ambient ⟶ ambiente
attract ⟶ atraer
control ⟶ control
disable ⟶ apagar
inkdrop ⟶ gota de tinta
letters ⟶ letras
lineart ⟶ dibujo lineal
removed ⟶ eliminado
turn on ⟶ activar
+ Strand ⟶ + Hebra
= radius ⟶ = radio
Add Seam ⟶ Añadir costura
Add Stop ⟶ Añadir parada
Add knot ⟶ Añadir nudo
Add text ⟶ Añadir texto
Add wind ⟶ Añadir viento
Attached ⟶ Pegado
Behavior ⟶ Comportamiento
Block ID ⟶ ID de bloque
Bug rate ⟶ Ritmo de bichos
Buoyancy ⟶ Flotación
Center X ⟶ Centro X
Center Y ⟶ Centro Y
Circular ⟶ Circular
Duration ⟶ Duración
Dynamics ⟶ Dinámica
Examples ⟶ Ejemplos
Field id ⟶ Id del campo
Force ID ⟶ ID de fuerza
From end ⟶ Desde el final
Grapheme ⟶ Grafema
Language ⟶ Idioma
My scene ⟶ Mi escena
Offset X ⟶ Desplaz. X
Offset Y ⟶ Desplaz. Y
On untie ⟶ Al desatar
Pathfind ⟶ Buscar camino
Problems ⟶ Problemas
Rand max ⟶ Aleat. máx.
Rand min ⟶ Aleat. mín.
Restored ⟶ Restaurado
Rotation ⟶ Rotación
Sequence ⟶ Secuencia
Settings ⟶ Ajustes
Shortcut ⟶ Atajo
Shuffled ⟶ Cambiados
Starters ⟶ Iniciales
Strand A ⟶ Hebra A
Strand B ⟶ Hebra B
Strength ⟶ Fuerza
Tapeworm ⟶ Tenia
Tooltips ⟶ Explicaciones
Triangle ⟶ Triángulo
Unlocked ⟶ Desbloqueado
Untie at ⟶ Desatar en
behavior ⟶ comportamiento
bg color ⟶ color de fondo
buoyancy ⟶ flotación
frontier ⟶ frontera
last DOM ⟶ último DOM
magnetic ⟶ magnético
open URL ⟶ abrir URL
overlap. ⟶ se solapan.
progress ⟶ progreso
saved to ⟶ guardado en
set flag ⟶ poner marca
settings ⟶ ajustes
turn off ⟶ desactivar
(no text) ⟶ (sin texto)
Add cable ⟶ Añadir cable
Add event ⟶ Añadir evento
Algorithm ⟶ Algoritmo
Angle mix ⟶ Mezcla de ángulo
Auto peel ⟶ Despegue automático
Base Font ⟶ Fuente base
Bug color ⟶ Color de los bichos
Copy JSON ⟶ Copiar JSON
Direction ⟶ Dirección
Drag hint ⟶ Pista de arrastre
Drop rate ⟶ Ritmo de gotas
Duplicate ⟶ Duplicar
Flag name ⟶ Nombre de la marca
Frequency ⟶ Frecuencia
Hexagonal ⟶ Hexagonal
Keep mine ⟶ Quedarme la mía
Labyrinth ⟶ Laberinto
Modifiers ⟶ Modificadores
New scene ⟶ Nueva escena
Optical Y ⟶ Y óptica
Original… ⟶ Original…
Paragraph ⟶ Párrafo
Path tool ⟶ Herramienta de trazo
Peel mode ⟶ Modo de despegue
Peel part ⟶ Parte de despegue
Precision ⟶ Precisión
Reactions ⟶ Reacciones
Recording ⟶ Grabación
Reset app ⟶ Reiniciar la app
Scene URI ⟶ URI de la escena
Scene tab ⟶ Pestaña Escena
Shortcuts ⟶ Atajos
Stiffness ⟶ Rigidez
Text path ⟶ Texto en trazo
Underline ⟶ Subrayado
Variation ⟶ Variación
Wall text ⟶ Texto de muros
Your feed ⟶ Tu feed
behaviors ⟶ comportamientos
crossfade ⟶ fundido
drag only ⟶ solo al arrastrar
page font ⟶ fuente de la página
particles ⟶ partículas
red drops ⟶ gotas rojas
scene font ⟶ fuente de la escena
+ Crossing ⟶ + Cruce
+ Incoming ⟶ + Entrante
+ Outgoing ⟶ + Saliente
Add a hair ⟶ Añadir un pelo
Add magnet ⟶ Añadir imán
Add tangle ⟶ Añadir enredo
Animations ⟶ Animaciones
Appearance ⟶ Aspecto
Atmosphere ⟶ Atmosphere
Auto-place ⟶ Colocar solo
Center-out ⟶ Del centro afuera
Clear peel ⟶ Borrar despegue
Copied the ⟶ Copiados los ajustes de
Dark drops ⟶ Gotas oscuras
Design tab ⟶ Pestaña Diseño
Disconnect ⟶ Desconectar
Drop color ⟶ Color de las gotas
Fade steps ⟶ Pasos de fundido
Gap motion ⟶ Movimiento de huecos
Hand width ⟶ Ancho de mano
Load scene ⟶ Cargar escena
Move lines ⟶ Mover líneas
New scene… ⟶ Nueva escena…
Next scene ⟶ Escena siguiente
Odd / Even ⟶ Impar / Par
Open scene ⟶ Abrir escena
Paragraphs ⟶ Párrafos
Peel parts ⟶ Partes de despegue
Phone size ⟶ Tamaño del móvil
Resistance ⟶ Resistencia
Right away ⟶ Enseguida
Screenshot ⟶ Captura
Show after ⟶ Mostrar tras
Sidewinder ⟶ Sidewinder
Start from ⟶ Empezar desde
Start over ⟶ Empezar de nuevo
Text after ⟶ Texto tras
This block ⟶ Este bloque
This delay ⟶ Este retardo
This scene ⟶ Esta escena
Triangular ⟶ Triangular
down-right ⟶ abajo-derecha
hide block ⟶ ocultar bloque
paragraphs ⟶ párrafos
skip block ⟶ saltar bloque
text color ⟶ color del texto
Alternating ⟶ Alterno
Apply style ⟶ Aplicar estilo
Auto update ⟶ Auto actualizar
Binary tree ⟶ Árbol binario
Bulk import ⟶ Importación masiva
Canvas tool ⟶ Herramienta de lienzo
Chat bubble ⟶ Burbuja de chat
Close (Esc) ⟶ Cerrar (Esc)
Comfortable ⟶ Cómodo
Content tab ⟶ Pestaña Contenido
Custom Path ⟶ Trazo propio
Debug badge ⟶ Indicador de depuración
Fade reveal ⟶ Revelar con fundido
Fixed count ⟶ Cantidad fija
Force state ⟶ Estado de la fuerza
Help button ⟶ Botón de ayuda
Import peel ⟶ Despegue al importar
Import type ⟶ Tipo de importación
Lead margin ⟶ Margen de avance
Line colour ⟶ Color de línea
On untangle ⟶ Al desenredar
Page colour ⟶ Color de la página
Peel points ⟶ Puntos de despegue
Peel reveal ⟶ Revelar al despegar
Placeholder ⟶ Marcador
Press keys… ⟶ Pulsa las teclas…
Random Walk ⟶ Paseo aleatorio
Rectangular ⟶ Rectangular
Reset curve ⟶ Restablecer curva
SVG opacity ⟶ Opacidad del SVG
Seam points ⟶ Puntos de costura
Shrink gaps ⟶ Cerrar huecos
Style saved ⟶ Estilo guardado
Surprise me ⟶ Sorpréndeme
Toggle JSON ⟶ Mostrar JSON
True thread ⟶ Hilo verdadero
is taken by ⟶ ya lo usa
last backup ⟶ última copia
last letter ⟶ última letra
sludge drop ⟶ gota de lodo
5-Point Star ⟶ Estrella de 5 puntas
Add tapeworm ⟶ Añadir tenia
App Password ⟶ Contraseña de app
Behavior tab ⟶ Pestaña Comportamiento
Canvas tools ⟶ Herramientas de lienzo
Force Fields ⟶ Campos de fuerza
Ghost layers ⟶ Capas fantasma
Global delay ⟶ Retardo global
How it works ⟶ Cómo funciona
Icons + text ⟶ Iconos + texto
Illustration ⟶ Ilustración
Initial peel ⟶ Despegue inicial
Line art SVG ⟶ Dibujo lineal SVG
Line texture ⟶ Textura de línea
Random range ⟶ Rango aleatorio
Reset panels ⟶ Restablecer paneles
Solid panels ⟶ Paneles sólidos
Stroke width ⟶ Grosor del trazo
Timed button ⟶ Botón temporizado
Vowels First ⟶ Vocales primero
all settings ⟶ todos los ajustes
block appear ⟶ aparece el bloque
reading last ⟶ última de lectura
reveal block ⟶ mostrar bloque
scene colour ⟶ color de la escena
Apply & Reset ⟶ Aplicar y reiniciar
Clear history ⟶ Borrar historial
Clip overflow ⟶ Recortar lo que sobra
Crawling bugs ⟶ Bichos que reptan
Custom (draw) ⟶ Propio (dibujar)
Download JSON ⟶ Descargar JSON
Download file ⟶ Descargar archivo
Edit the JSON ⟶ Editar el JSON
Ghost opacity ⟶ Opacidad fantasma
Hints & marks ⟶ Pistas y marcas
Import Append ⟶ Importar y añadir
Ingrown lines ⟶ Líneas encarnadas
Letter motion ⟶ Movimiento de letras
Load my posts ⟶ Cargar mis posts
Paragraph gap ⟶ Espacio entre párrafos
Phone preview ⟶ Vista de móvil
Save + Replay ⟶ Guardar + repetir
Save + replay ⟶ Guardar + repetir
Saving & data ⟶ Guardado y datos
Starts hidden ⟶ Empieza oculto
Tangled lines ⟶ Líneas enredadas
before unlock ⟶ antes de soltar
letter unlock ⟶ se suelta una letra
word complete ⟶ palabra completa
(same as main) ⟶ (igual que el principal)
After a moment ⟶ Tras un momento
Bluesky handle ⟶ Usuario de Bluesky
Choose file... ⟶ Elegir archivo...
Drunken Zigzag ⟶ Zigzag borracho
Export & share ⟶ Exportar y compartir
Find a setting ⟶ Buscar un ajuste
Import Replace ⟶ Importar y reemplazar
Interface font ⟶ Fuente de la interfaz
Last Syllables ⟶ Últimas sílabas
Loose at start ⟶ Sueltas al empezar
Move paragraph ⟶ Mover párrafo
Next paragraph ⟶ Párrafo siguiente
Outward (Book) ⟶ Hacia fuera (libro)
Paragraph list ⟶ Lista de párrafos
Previous scene ⟶ Escena anterior
Problems badge ⟶ Indicador de problemas
Reset settings ⟶ Restablecer ajustes
Reveal letters ⟶ Revelar letras
Same change on ⟶ El mismo cambio en
Sound on / off ⟶ Sonido sí / no
Telephone mast ⟶ Poste de teléfono
Spaghetti ⟶ Espaguetis
Add spaghetti ⟶ Añadir espaguetis
A kitchen in text: fill the pot, boil it, rip the packet, cook the spaghetti, plate them. ⟶ Una cocina de texto: llena la olla, hiérvela, rasga el paquete, cuece los espaguetis, sírvelos.
A kitchen in text: fill the pot, turn up the heat, rip the packet, cook the spaghetti, plate them. ⟶ Una cocina de texto: llena la olla, sube el fuego, rasga el paquete, cuece los espaguetis, sírvelos.
A kitchen where everything you handle is text: open the faucet to fill the pot, turn the knob to boil it, rip the packet open, cook the spaghetti (their words change) and carry them to the plate. ⟶ Una cocina donde todo lo que tocas es texto: abre el grifo para llenar la olla, gira el mando para hervirla, rasga el paquete, cuece los espaguetis (cambian sus palabras) y llévalos al plato.
Put everything back: empty pot, closed packet, knob off ⟶ Volver a empezar: olla vacía, paquete cerrado, fuego apagado
Remove the spaghetti kitchen from this scene ⟶ Quitar la cocina de espaguetis de esta escena
Water ⟶ Agua
Water EN ⟶ Agua EN
Surface ⟶ Superficie
Surface EN ⟶ Superficie EN
Bubbles ⟶ Burbujas
Bubbles EN ⟶ Burbujas EN
Knob ⟶ Mando
Knob EN ⟶ Mando EN
Easy rip ⟶ Abre fácil
Easy rip EN ⟶ Abre fácil EN
Spaghetti EN ⟶ Espaguetis EN
Cooked ⟶ Cocidos
Cooked EN ⟶ Cocidos EN
Faucet ⟶ Grifo
Drips ⟶ Goteo
How many drops the faucet lets go after you close it. ⟶ Cuántas gotas suelta el grifo después de cerrarlo.
How full the letters to fill make the pot (× its depth); more water spills over the rim. ⟶ Hasta dónde llenan la olla las letras para llenar (× su profundidad); más agua rebosa por el borde.
Packet ⟶ Paquete
Pot ⟶ Olla
Plate ⟶ Plato
Water flow ⟶ Caudal
Letters to fill ⟶ Letras para llenar
Full at ⟶ Se llena hasta
Heat time ⟶ Tiempo de calor
Boils at ⟶ Hierve en
Cook time ⟶ Tiempo de cocción
The stream from the faucet: these letters, over and over. ⟶ El chorro del grifo: estas letras, una y otra vez.
The water's surface: a line of text across the pot (as much as fits). ⟶ La superficie del agua: una línea de texto de lado a lado de la olla (lo que quepa).
Words for the boiling bubbles, one word per bubble. ⟶ Palabras para las burbujas del hervor, una palabra por burbuja.
The knob's ring, one line per position from off to full heat; it changes letter by letter as it turns. ⟶ El anillo del mando, una línea por posición de apagado a fuego máximo; cambia letra a letra al girar.
The tear strip across the packet (a column of text, about 16 letters). ⟶ La tira para rasgar el paquete (una columna de texto, unas 16 letras).
One line per strand, as they come out of the packet (up to ~32 letters). ⟶ Una línea por espagueti, tal como salen del paquete (hasta ~32 letras).
The same strands once cooked, line for line (same length as the raw line reads best). ⟶ Los mismos espaguetis ya cocidos, línea a línea (mejor con la misma longitud que la línea cruda).
In English (empty: the same text). ⟶ En inglés (vacío: el mismo texto).
How fast the water runs from the faucet (×). ⟶ Lo rápido que sale el agua del grifo (×).
How many letters of water fill the pot (more letters: it fills slower). ⟶ Cuántas letras de agua llenan la olla (más letras: se llena más despacio).
How full the pot gets (× its depth). ⟶ Hasta dónde se llena la olla (× su profundidad).
Seconds for a full pot to warm up (or cool down) to where the knob is; less water is quicker, and cold water from the tap cools it. ⟶ Segundos que tarda una olla llena en calentarse (o enfriarse) hasta donde marca el mando; con menos agua tarda menos, y el agua fría del grifo la enfría.
Knob position (0 off … 1 full) where the water boils. ⟶ Posición del mando (0 apagado … 1 máximo) en la que hierve el agua.
Seconds in boiling water for a strand to cook. ⟶ Segundos en agua hirviendo para que se cueza un espagueti.
How heavy everything is. ⟶ Lo que pesa todo.
The scene sways a little with the cursor (px when the drawing is 900px tall; 0 = still). ⟶ La escena se mece un poco con el cursor (px con el dibujo a 900px de alto; 0 = quieta).
Water, bubbles, knob clicks, the tear. ⟶ Agua, burbujas, clics del mando, el rasgado.
Thickness of the ink lines, px when the drawing is 900px tall. ⟶ Grosor de las líneas de tinta, px con el dibujo a 900px de alto.
Text on a path ⟶ Texto en un trazo
Visible blocks ⟶ Bloques visibles
add text below ⟶ añadir texto debajo
block complete ⟶ bloque completo
physics object ⟶ objeto físico
read ✓✓ (blue) ⟶ leído ✓✓ (azul)
scroll to next ⟶ ir al siguiente
Backup restored ⟶ Copia restaurada
Cable block IDs ⟶ IDs de bloques cable
Command palette ⟶ Paleta de comandos
Connect account ⟶ Conectar cuenta
Copy share link ⟶ Copiar enlace
Delete this tie ⟶ Eliminar este nudo
Drain from hole ⟶ Sumidero
Editor language ⟶ Idioma del editor
Events timeline ⟶ Línea de tiempo de eventos
Export & share… ⟶ Exportar y compartir…
Find a setting… ⟶ Buscar un ajuste…
First Syllables ⟶ Primeras sílabas
Generate Append ⟶ Generar y añadir
Group with next ⟶ Agrupar con el siguiente
Open all groups ⟶ Abrir todos los grupos
Peel everything ⟶ Despegar todo
PeelType editor ⟶ Editor de PeelType
Preview peeling ⟶ Vista previa del despegue
Published scene ⟶ Escena publicada
Recording saved ⟶ Grabación guardada
Rounded corners ⟶ Esquinas redondeadas
Save peel state ⟶ Guardar el despegue
Solution thread ⟶ Hilo de la solución
Step paragraphs ⟶ Párrafos por pasos
Strange threads ⟶ Hilos extraños
Tangle group id ⟶ Id del grupo de enredo
The theme’s own ⟶ El del tema
Type to filter… ⟶ Escribe para filtrar…
hidden at first ⟶ oculto al principio
incoming · left ⟶ entrante · izquierda
set force field ⟶ campo de fuerza
↻ restart marks ⟶ Marcas ↻ de reinicio
Add cursor repel ⟶ Añadir repulsión del cursor
Add to the scene ⟶ Añadir a la escena
Alternating Ends ⟶ Extremos alternos
BBCode in colour ⟶ BBCode en color
Close all groups ⟶ Cerrar todos los grupos
Could not record ⟶ No se pudo grabar
Events & effects ⟶ Eventos y efectos
Force field type ⟶ Tipo de campo de fuerza
Generate Replace ⟶ Generar y reemplazar
Handles at start ⟶ Asas al empezar
Import full text ⟶ Importar el texto entero
Inward (Margins) ⟶ Hacia dentro (márgenes)
Maze grid shape. ⟶ Forma de la cuadrícula del laberinto.
Nothing matches. ⟶ Nada coincide.
Paragraph scale. ⟶ Escala del párrafo.
Paragraph styles ⟶ Estilos de párrafo
Pictures & video ⟶ Imágenes y vídeo
Punctuation Last ⟶ Puntuación al final
Random Neighbors ⟶ Vecinos aleatorios
Remove this hair ⟶ Quitar este pelo
Remove this line ⟶ Quitar esta línea
Remove this seam ⟶ Quitar esta costura
Restore a backup ⟶ Restaurar una copia
Shape constraint ⟶ Forma contenedora
Snap when moving ⟶ Imantar al mover
Stay on its line ⟶ Quedarse en su línea
Update thumbnail ⟶ Actualizar miniatura
one line per row ⟶ una línea por fila
outgoing · right ⟶ saliente · derecha
Add ingrown lines ⟶ Añadir líneas encarnadas
Add to the scene… ⟶ Añadir a la escena…
Backup downloaded ⟶ Copia descargada
Close anchor gaps ⟶ Cerrar huecos de anclas
Connected account ⟶ Cuenta conectada
Copy a share link ⟶ Copiar un enlace para compartir
Could not capture ⟶ No se pudo capturar
Counterclockwise. ⟶ Antihorario.
Custom SVG path d ⟶ Trazo SVG propio (d)
Delete (undoable) ⟶ Eliminar (se puede deshacer)
Delete this round ⟶ Eliminar esta ronda
Drain from a hole ⟶ Sumidero
Forget this style ⟶ Olvidar este estilo
History snapshots ⟶ Instantáneas del historial
Image (PNG/GIF/…) ⟶ Imagen (PNG/GIF/…)
Max loose (phone) ⟶ Máx. sueltas (móvil)
Move paragraph up ⟶ Subir párrafo
Next editor theme ⟶ Siguiente tema del editor
Number field fill ⟶ Relleno de campos numéricos
Preview & capture ⟶ Vista previa y captura
Restore a backup… ⟶ Restaurar una copia…
Search in the bar ⟶ Búsqueda en la barra
Spiral Inside-out ⟶ Espiral de dentro afuera
Steps (undo list) ⟶ Pasos (lista de deshacer)
Strand rope color ⟶ Color de la cuerda
Thumbnail updated ⟶ Miniatura actualizada
thread of ariadne ⟶ hilo de Ariadna
Add telephone mast ⟶ Añadir poste de teléfono
Back up everything ⟶ Copia de todo
Bluesky connection ⟶ Conexión con Bluesky
Changed-field dots ⟶ Puntos en campos cambiados
Fold every section ⟶ Plegar todas las secciones
Freeze on complete ⟶ Congelar al terminar
Icons beside names ⟶ Iconos junto a los nombres
Keyboard shortcuts ⟶ Atajos de teclado
No problems found. ⟶ No hay problemas.
Previous paragraph ⟶ Párrafo anterior
Syllables In Order ⟶ Sílabas en orden
values · undo with ⟶ valores · deshaz con
Add Left Peel Point ⟶ Añadir punto de despegue izquierdo
Colour of the bugs. ⟶ Color de los bichos.
Copy as preset code ⟶ Copiar como código de preset
Cord and knot color ⟶ Color de cuerda y nudo
Duplicate paragraph ⟶ Duplicar párrafo
Duplicate this line ⟶ Duplicar esta línea
Generate thumbnails ⟶ Generar miniaturas
Handles on the page ⟶ Asas en la página
Hidden at the start ⟶ Oculto al principio
Let everything fall ⟶ Que caiga todo
Max loose (desktop) ⟶ Máx. sueltas (escritorio)
Move paragraph down ⟶ Bajar párrafo
Nothing here. Good. ⟶ Nada por aquí. Bien.
Paste every setting ⟶ Pegar todos los ajustes
Peel next paragraph ⟶ Despegar el siguiente párrafo
Reset all shortcuts ⟶ Restablecer todos los atajos
Show the peel order ⟶ Mostrar el orden de despegue
Text inside a shape ⟶ Texto dentro de una forma
paragraphs together ⟶ párrafos a la vez
peel point complete ⟶ punto de despegue completo
Add Right Peel Point ⟶ Añadir punto de despegue derecho
All scenes (gallery) ⟶ Todas las escenas (galería)
Ambient audio volume ⟶ Volumen del ambiente
Auto update on / off ⟶ Auto actualizar sí / no
Back to the original ⟶ Volver al original
Camera (pull-to-pan) ⟶ Cámara (tirar para desplazar)
Find a setting… (/ ) ⟶ Buscar un ajuste… (/ )
Freeze & Auto update ⟶ Congelar y Auto actualizar
Import a scene file… ⟶ Importar un archivo de escena…
Lock vertical scroll ⟶ Bloquear el desplazamiento vertical
Pictures in tooltips ⟶ Imágenes en las explicaciones
Properties & Actions ⟶ Propiedades y acciones
Record a playthrough ⟶ Grabar una partida
Recording… stop with ⟶ Grabando… para con
Remind me to back up ⟶ Recordarme hacer copia
Remove this crossing ⟶ Quitar este cruce
Remove this tapeworm ⟶ Quitar esta tenia
Restart, Mute, Skip… ⟶ Reiniciar, Silencio, Saltar…
Single-key shortcuts ⟶ Atajos de una tecla
Snapshot every (min) ⟶ Instantánea cada (min)
Take the new version ⟶ Usar la versión nueva
Unfold every section ⟶ Desplegar todas las secciones
but nothing sets it. ⟶ pero nada la pone.
is never closed with ⟶ nunca se cierra con
which doesn’t exist. ⟶ que no existe.
Add to this paragraph ⟶ Añadir a este párrafo
Back to the original… ⟶ Volver al original…
Create App Password ↗ ⟶ Crear contraseña de app ↗
Grouped with the next ⟶ Agrupado con el siguiente
Imported a scene file ⟶ Archivo de escena importado
Opened a shared scene ⟶ Escena compartida abierta
Publish current scene ⟶ Publicar la escena actual
Recursive backtracker ⟶ Retroceso recursivo
Save current as style ⟶ Guardar el actual como estilo
This copy is damaged. ⟶ Esta copia está dañada.
choice-b or !choice-b ⟶ choice-b o !choice-b
Add to this paragraph… ⟶ Añadir a este párrafo…
Collapse general tools ⟶ Plegar herramientas generales
Delete this color stop ⟶ Eliminar esta parada de color
Delete this peel point ⟶ Eliminar este punto de despegue
Dots on section titles ⟶ Puntos en los títulos de sección
First Letters Of Words ⟶ Primeras letras de las palabras
Letters fade when done ⟶ Letras se desvanecen al terminar
Note marks on the page ⟶ Marcas de nota en la página
Peel order on the page ⟶ Orden de despegue en la página
Recover deleted scenes ⟶ Recuperar escenas borradas
Ring radius in pixels. ⟶ Radio del anillo en píxeles.
Select every paragraph ⟶ Seleccionar todos los párrafos
block-id-1, block-id-2 ⟶ id-bloque-1, id-bloque-2
ends before it starts. ⟶ termina antes de empezar.
An event needs the flag ⟶ Un evento necesita la marca
Close the phone preview ⟶ Cerrar la vista de móvil
Colour of the droplets. ⟶ Color de las gotas.
Could not make the link ⟶ No se pudo crear el enlace
Delete this force field ⟶ Eliminar este campo de fuerza
Keep deleted scenes for ⟶ Guardar escenas borradas durante
Move this round earlier ⟶ Mover esta ronda antes
Name of the flag to set ⟶ Nombre de la marca a poner
Nothing here to shuffle ⟶ Nada que barajar aquí
Open / close the editor ⟶ Abrir / cerrar el editor
Open the help mode now. ⟶ Abrir el modo ayuda ahora.
Paragraph text opacity. ⟶ Opacidad del texto del párrafo.
Particle preset to emit ⟶ Tipo de partículas a emitir
Peel from the beginning ⟶ Despegar desde el principio
Peel point (peels left) ⟶ Punto de despegue (hacia la izquierda)
Restored a deleted copy ⟶ Copia borrada restaurada
Use main language value ⟶ Usar el valor del idioma principal
All loose at once (grid) ⟶ Todas sueltas a la vez (rejilla)
Delete this tangle group ⟶ Eliminar este grupo de enredo
Duplicate this paragraph ⟶ Duplicar este párrafo
Enable on selected block ⟶ Activar en el bloque seleccionado
Fold sections not in use ⟶ Plegar secciones sin usar
Illustration placeholder ⟶ Marcador de ilustración
Peel point (peels right) ⟶ Punto de despegue (hacia la derecha)
Reload the phone preview ⟶ Recargar la vista de móvil
Rope thickness in pixels ⟶ Grosor de la cuerda en píxeles
Visual style of the link ⟶ Estilo visual del enlace
no longer has a shortcut ⟶ ya no tiene atajo
An event checks paragraph ⟶ Un evento comprueba el párrafo
Delete this copy for good ⟶ Eliminar esta copia para siempre
Delete this event trigger ⟶ Eliminar este evento
Hide / show the interface ⟶ Ocultar / mostrar la interfaz
Replay, forget my peeling ⟶ Repetir, olvidando mi despegue
Rows (rectangular mazes). ⟶ Filas (laberintos rectangulares).
That file is not a scene. ⟶ Ese archivo no es una escena.
chose-left or !chose-left ⟶ chose-left o !chose-left
Add a round after this one ⟶ Añadir una ronda después de esta
Add a strand to this group ⟶ Añadir una hebra a este grupo
Everything in this browser ⟶ Todo lo de este navegador
Extra gap between letters. ⟶ Espacio extra entre letras.
Peel the current paragraph ⟶ Despegar el párrafo actual
Primary color for the text ⟶ Color principal del texto
Remove from selected block ⟶ Quitar del bloque seleccionado
Save this look as a style… ⟶ Guardar este aspecto como estilo…
Vertical paragraph offset. ⟶ Desplazamiento vertical del párrafo.
An event waits for the word ⟶ Un evento espera la palabra
Clear the selection / close ⟶ Quitar la selección / cerrar
Direction this handle peels ⟶ Dirección en la que despega esta asa
Drag to move this paragraph ⟶ Arrastra para mover este párrafo
Editor in English / Spanish ⟶ Editor en inglés / español
Keep the active one centred ⟶ Mantener centrado el activo
Number of particles to emit ⟶ Número de partículas a emitir
Paragraph one Paragraph two ⟶ Párrafo uno Párrafo dos
Preview peel modes on hover ⟶ Ver los modos de despegue al pasar
Shift-click selects several ⟶ Mayús-clic selecciona varios
The copied settings are for ⟶ Los ajustes copiados son de
This paragraph has no text. ⟶ Este párrafo no tiene texto.
An event points at paragraph ⟶ Un evento apunta al párrafo
Block whose endpoint is tied ⟶ Bloque cuyo extremo está atado
Check the scene for problems ⟶ Buscar problemas en la escena
Collapse / expand the editor ⟶ Plegar / desplegar el editor
Columns (rectangular mazes). ⟶ Columnas (laberintos rectangulares).
Dark droplets from the hole. ⟶ Gotas oscuras del agujero.
Download this copy as a file ⟶ Descargar esta copia como archivo
Horizontal paragraph offset. ⟶ Desplazamiento horizontal del párrafo.
New paragraph after this one ⟶ Párrafo nuevo después de este
Search or type a Google Font ⟶ Busca o escribe una Google Font
Delete the selected paragraph ⟶ Eliminar el párrafo seleccionado
Double-click to type in place ⟶ Doble clic para escribir en el sitio
Freeze / unfreeze the physics ⟶ Congelar / descongelar la física
Minimum paragraph box height. ⟶ Alto mínimo de la caja del párrafo.
Put everything back as it was ⟶ Dejarlo todo como estaba
Put the line back on the mast ⟶ Volver a poner la línea en el poste
Update this scene’s thumbnail ⟶ Actualizar la miniatura de esta escena
but no paragraph has that id. ⟶ pero ningún párrafo tiene ese id.
Author note for this paragraph ⟶ Nota de autor de este párrafo
Bring your posts into PeelType ⟶ Trae tus posts a PeelType
Bugs crawl out while you pull. ⟶ Salen bichos mientras tiras.
Choose when this trigger fires ⟶ Elige cuándo se dispara este evento
Click a paragraph to select it ⟶ Haz clic en un párrafo para seleccionarlo
Copy this paragraph’s settings ⟶ Copiar los ajustes de este párrafo
Delay before the hint appears. ⟶ Espera antes de que aparezca la pista.
Illustration Src (SVG/PNG/JPG) ⟶ Origen de la ilustración (SVG/PNG/JPG)
Interactive Fragment Src (SVG) ⟶ Origen del fragmento interactivo (SVG)
Make this block a chat message ⟶ Convertir este bloque en un mensaje de chat
Opacity for this gradient stop ⟶ Opacidad de esta parada del degradado
Position of this gradient stop ⟶ Posición de esta parada del degradado
Select which paragraph to edit ⟶ Elige qué párrafo editar
Skip / peel the next paragraph ⟶ Saltar / despegar el siguiente párrafo
Start over (every letter back) ⟶ Empezar de nuevo (todas las letras en su sitio)
Turn every shortcut on or off. ⟶ Activa o desactiva todos los atajos.
When the explanations show up. ⟶ Cuándo aparecen las explicaciones.
runs past the end of the text. ⟶ pasa del final del texto.
Add a buried line to this round ⟶ Añadir una línea enterrada a esta ronda
Collapse editor to this top bar ⟶ Plegar el editor a esta barra
Color used by this event action ⟶ Color que usa esta acción
Effect duration in milliseconds ⟶ Duración del efecto en milisegundos
Keep selected text from peeling ⟶ Evitar que el texto seleccionado se despegue
Line index for this peel handle ⟶ Línea de esta asa de despegue
Physics object radius in pixels ⟶ Radio del objeto físico en píxeles
Several paragraphs share the id ⟶ Varios párrafos comparten el id
Text shown on the timed button. ⟶ Texto del botón temporizado.
The width of the phone preview. ⟶ El ancho de la vista de móvil.
which is not in this paragraph. ⟶ que no está en este párrafo.
A PNG of the scene as it is now. ⟶ Un PNG de la escena tal como está ahora.
A sound event has no sound name. ⟶ Un evento de sonido no tiene nombre de sonido.
Delete this paragraph (undoable) ⟶ Eliminar este párrafo (se puede deshacer)
Reset panel positions and sizes. ⟶ Restablecer la posición y el tamaño de los paneles.
Text shown after the text delay. ⟶ Texto que aparece tras la espera.
This browser can’t record video. ⟶ Este navegador no puede grabar vídeo.
Tint the [tags] in the Text box. ⟶ Colorea las [etiquetas] en la caja de texto.
days (Settings → Saving & data). ⟶ días (Ajustes → Guardado y datos).
Add a circular magnetic attractor ⟶ Añadir un imán circular
An event switches the force field ⟶ Un evento cambia el campo de fuerza
Compact fits more rows on screen. ⟶ Compacto cabe más filas en pantalla.
Edit saved color palette swatches ⟶ Editar los colores guardados
ID of the block to reveal or skip ⟶ ID del bloque a mostrar o saltar
Number of rings (circular mazes). ⟶ Número de anillos (laberintos circulares).
Seed for reproducible generation. ⟶ Semilla para generar siempre lo mismo.
Show or hide less-used text tools ⟶ Mostrar u ocultar herramientas de texto menos usadas
Show or hide the raw JSON editor. ⟶ Mostrar u ocultar el editor de JSON.
Visual style of the crossing knot ⟶ Estilo visual del nudo del cruce
Width of the labyrinth in pixels. ⟶ Ancho del laberinto en píxeles.
Wrap selected text in bold BBCode ⟶ Poner en negrita el texto seleccionado
0 = no rotation, 1 = full tangent. ⟶ 0 = sin rotación, 1 = tangente completa.
Add a crossing between two strands ⟶ Añadir un cruce entre dos hebras
Built in: this one can’t be moved. ⟶ Integrado: este no se puede cambiar.
Cell size / ring height in pixels. ⟶ Tamaño de celda / alto de anillo en píxeles.
Hide the interface while recording ⟶ Ocultar la interfaz al grabar
Paste settings onto this paragraph ⟶ Pegar ajustes en este párrafo
Settings are kept in this browser. ⟶ Los ajustes se guardan en este navegador.
The letters of labels and buttons. ⟶ Las letras de etiquetas y botones.
The scene's name (used in its id). ⟶ El nombre de la escena (se usa en su id).
This scene has no text paragraphs. ⟶ Esta escena no tiene párrafos de texto.
Which end of the To block is bound ⟶ Qué extremo del bloque destino se ata
Width of the rectangular wind area ⟶ Ancho de la zona rectangular de viento
Wrap selected text with a link URL ⟶ Convertir el texto seleccionado en enlace
optional — the way out of the maze ⟶ opcional — la salida del laberinto
text repeated along the maze walls ⟶ texto repetido por los muros del laberinto
Add a handle that peels to the left ⟶ Añadir un asa que despega hacia la izquierda
Delete the selected gradient preset ⟶ Eliminar el degradado seleccionado
Delivery ticks on outgoing messages ⟶ Marcas de entrega en los mensajes salientes
Height of the rectangular wind area ⟶ Alto de la zona rectangular de viento
How many SVG lines become peelable. ⟶ Cuántas líneas del SVG se pueden despegar.
Last grapheme index for this handle ⟶ Último grafema de esta asa
Remove the tapeworm from this scene ⟶ Quitar la tenia de esta escena
Softer corners on panels and menus. ⟶ Esquinas más suaves en paneles y menús.
Text wrap width for this paragraph. ⟶ Ancho de línea de este párrafo.
That file is not a PeelType backup. ⟶ Ese archivo no es una copia de PeelType.
Visibility of the container outline ⟶ Visibilidad del contorno del contenedor
Wrap selected text in italic BBCode ⟶ Poner en cursiva el texto seleccionado
Wrap selected text in strike BBCode ⟶ Tachar el texto seleccionado
Wrap selected text with a font size ⟶ Dar un tamaño al texto seleccionado
this browser can’t capture the page ⟶ este navegador no puede capturar la página
Add a handle that peels to the right ⟶ Añadir un asa que despega hacia la derecha
Add a new color stop to the gradient ⟶ Añadir una parada de color al degradado
Angle for linear gradients (degrees) ⟶ Ángulo de los degradados lineales (grados)
Copy every setting of this paragraph ⟶ Copiar todos los ajustes de este párrafo
Could not copy (the browser said no) ⟶ No se pudo copiar (el navegador no dejó)
Delay before the text label appears. ⟶ Espera antes de que aparezca el texto.
Delete saved loose-letter positions. ⟶ Borrar las posiciones guardadas de letras sueltas.
First grapheme index for this handle ⟶ Primer grafema de esta asa
Flags that are checked but never set ⟶ Marcas que se comprueban pero nunca se ponen
Max value for random import handles. ⟶ Valor máximo de las asas aleatorias al importar.
Min value for random import handles. ⟶ Valor mínimo de las asas aleatorias al importar.
Open Bluesky App Password settings ↗ ⟶ Abrir ajustes de contraseñas de app de Bluesky ↗
Remove ingrown lines from this scene ⟶ Quitar las líneas encarnadas de esta escena
Which end of the From block is bound ⟶ Qué extremo del bloque origen se ata
Ask before going back to the original ⟶ Preguntar antes de volver al original
Color used by the Color BBCode button ⟶ Color del botón Color de BBCode
Delete editor history and undo stack. ⟶ Borrar el historial y la lista de deshacer.
Locked: the dice leave this one alone ⟶ Bloqueado: el dado no lo toca
Open a scene from its Atmosphere URI. ⟶ Abrir una escena desde su URI de Atmosphere.
Open the fragment source in a new tab ⟶ Abrir el fragmento en una pestaña nueva
Optional caption drawn under the knot ⟶ Texto opcional bajo el nudo
Save the current gradient as a preset ⟶ Guardar el degradado actual
Surprise me (open sections, undoable) ⟶ Sorpréndeme (secciones abiertas, se puede deshacer)
The scene’s text, to paste somewhere. ⟶ El texto de la escena, para pegarlo en otro sitio.
Top edge of the rectangular wind area ⟶ Borde superior de la zona de viento
Vertical center of the magnetic field ⟶ Centro vertical del campo magnético
What is here now is downloaded first. ⟶ Lo que hay ahora se descarga antes.
Wrap selected text with a font family ⟶ Dar una fuente al texto seleccionado
Copied every setting of this paragraph ⟶ Copiados todos los ajustes de este párrafo
Delay before the target letter unlocks ⟶ Espera antes de que se suelte la letra
Delete Tirita localStorage and reload. ⟶ Borrar el almacenamiento local de Tirita y recargar.
How this event changes the force field ⟶ Cómo cambia este evento el campo de fuerza
Left edge of the rectangular wind area ⟶ Borde izquierdo de la zona de viento
Put the line back to its default shape ⟶ Devolver la línea a su forma original
Sound, ambient, or physics object name ⟶ Nombre del sonido, ambiente u objeto físico
Type this paragraph’s text on the page ⟶ Escribir el texto de este párrafo en la página
Vertical wave amount added per letter. ⟶ Onda vertical añadida por letra.
Wrap selected text in underline BBCode ⟶ Subrayar el texto seleccionado
Add a bow that comes undone when pulled ⟶ Añadir un lazo que se deshace al tirar
Horizontal center of the magnetic field ⟶ Centro horizontal del campo magnético
Open every editor group in both panels. ⟶ Abrir todos los grupos en ambos paneles.
Open the raw JSON box under the editor. ⟶ Abrir la caja de JSON bajo el editor.
Panels you can’t see the scene through. ⟶ Paneles que no dejan ver la escena detrás.
Rotate the shape constraint in degrees. ⟶ Girar la forma contenedora en grados.
The illustration has no picture chosen. ⟶ La ilustración no tiene imagen elegida.
This share link is broken or cut short. ⟶ Este enlace está roto o cortado.
Add a rectangular directional wind field ⟶ Añadir un viento rectangular con dirección
Add a thicker cable link with little sag ⟶ Añadir un cable más grueso y poco caído
Add an incoming message after this block ⟶ Añadir un mensaje entrante después de este bloque
Add an outgoing message after this block ⟶ Añadir un mensaje saliente después de este bloque
Turn your latest posts into a new scene. ⟶ Convierte tus últimos posts en una escena nueva.
Wrap selected text with the picked color ⟶ Dar el color elegido al texto seleccionado
the words that guide you out of the maze ⟶ las palabras que te sacan del laberinto
-90 = top of circle (default). 0 = right. ⟶ -90 = arriba del círculo (por defecto). 0 = derecha.
Block id to anchor this strand's endpoint ⟶ Id del bloque donde se ancla el extremo de esta hebra
Copy the selected block's ID to clipboard ⟶ Copiar el ID del bloque seleccionado
Open the illustration source in a new tab ⟶ Abrir la ilustración en una pestaña nueva
Remove the telephone mast from this scene ⟶ Quitar el poste de teléfono de esta escena
The little tab on the bubble's top corner ⟶ La pestañita en la esquina de la burbuja
Toggle between visual editor and raw JSON ⟶ Cambiar entre el editor visual y el JSON
paragraphs selected: changes apply to all ⟶ párrafos seleccionados: los cambios se aplican a todos
what was here before was downloaded first ⟶ lo que había antes se descargó primero
A note for yourself (readers never see it) ⟶ Una nota para ti (los lectores nunca la ven)
Extra spacing added between drawn letters. ⟶ Espacio extra entre las letras dibujadas.
Global configuration for the current scene ⟶ Configuración general de la escena actual
How firmly the knot holds while tied (0–1) ⟶ Cuánto aguanta el nudo atado (0–1)
Insert a new paragraph after the selection ⟶ Insertar un párrafo nuevo después del seleccionado
Switch between available translation files ⟶ Cambiar entre los archivos de traducción
What happens when the knot is slipped free ⟶ Qué pasa cuando el nudo se suelta
Which peel point should the hint point to? ⟶ ¿A qué punto de despegue apunta la pista?
A snippet for scenes.js, for the developer. ⟶ Un fragmento para scenes.js, para el desarrollador.
Apply changes and reload physics simulation ⟶ Aplicar cambios y recargar la simulación
Bury everything again, from the first round ⟶ Enterrarlo todo otra vez, desde la primera ronda
Click any paragraph on the page to edit it. ⟶ Haz clic en cualquier párrafo de la página para editarlo.
Collapse every editor group in both panels. ⟶ Plegar todos los grupos en ambos paneles.
Direction a wind field pushes loose letters ⟶ Dirección en que el viento empuja las letras sueltas
How big the editor’s text and controls are. ⟶ El tamaño del texto y los controles del editor.
Page background colour for the whole scene. ⟶ Color de fondo de la página para toda la escena.
Text repeated along every wall of the maze. ⟶ Texto repetido por todos los muros del laberinto.
Change the base typeface for this paragraph. ⟶ Cambiar la fuente base de este párrafo.
Copies that were reset, replaced or removed. ⟶ Copias restablecidas, reemplazadas o eliminadas.
Edit only the selected paragraph again (Esc) ⟶ Volver a editar solo el párrafo seleccionado (Esc)
Fixed starter count for all imported blocks. ⟶ Letras iniciales fijas para todos los bloques importados.
How long replaced versions stay recoverable. ⟶ Cuánto tiempo se pueden recuperar las versiones reemplazadas.
Letter target used by before-unlock triggers ⟶ Letra que usan los eventos «antes de soltar»
Publish the scene you are currently editing. ⟶ Publicar la escena que estás editando.
Save and start the piece again from the top. ⟶ Guardar y empezar la pieza de nuevo desde arriba.
Strength of the random HSL jitter per letter ⟶ Fuerza de la variación de color por letra
The colours of the editor (never the scene). ⟶ Los colores del editor (nunca de la escena).
The same in English. Empty = the main words. ⟶ Lo mismo en inglés. Vacío = las palabras principales.
URL opened when the timed button is pressed. ⟶ URL que se abre al pulsar el botón temporizado.
All scenes, History and settings in one file. ⟶ Todas las escenas, el historial y los ajustes en un archivo.
Apply this style to the selected paragraph(s) ⟶ Aplicar este estilo a los párrafos seleccionados
Choose an image from the illustrations folder ⟶ Elegir una imagen de la carpeta de ilustraciones
Choose the effect to run when the event fires ⟶ Elige el efecto que se ejecuta con el evento
Frames per second for “Record a playthrough”. ⟶ Imágenes por segundo para «Grabar una partida».
Help mode: click anything to see what it does ⟶ Modo ayuda: haz clic en cualquier cosa para ver qué hace
Opacity of the whole illustration attachment. ⟶ Opacidad de toda la ilustración.
Run this trigger only once for this paragraph ⟶ Ejecutar este evento solo una vez en este párrafo
Scale the shape constraint around its center. ⟶ Escalar la forma contenedora desde su centro.
What happens the moment the knot comes undone ⟶ Qué pasa en cuanto se deshace el nudo
Add a new tangle group (2 strands, 1 crossing) ⟶ Añadir un grupo de enredo (2 hebras, 1 cruce)
Auto-snapshots at the interval set in Options. ⟶ Instantáneas automáticas cada el intervalo de Opciones.
Baseline upward pull applied to loose letters. ⟶ Empuje hacia arriba base de las letras sueltas.
Gradient preset used by the Grad BBCode button ⟶ Degradado que usa el botón Degr. de BBCode
How many physics nodes are used per peel line. ⟶ Cuántos nodos físicos usa cada línea de despegue.
How many uncompleted blocks are shown at once. ⟶ Cuántos bloques sin terminar se muestran a la vez.
Rendered width of the illustration attachment. ⟶ Ancho de la ilustración.
Settings: looks, keys, help, language, saving… ⟶ Ajustes: aspecto, teclas, ayuda, idioma, guardado…
Vertical center of the orbit, in scene pixels. ⟶ Centro vertical de la órbita, en píxeles de la escena.
What happens when the timed button is pressed. ⟶ Qué pasa al pulsar el botón temporizado.
Which end of the block this strand attaches to ⟶ A qué extremo del bloque se ata esta hebra
Which side handles are added to during import. ⟶ A qué lado se añaden las asas al importar.
Download current configuration as a .json file. ⟶ Descargar la configuración actual como archivo .json.
Extra spacing between letters along the thread. ⟶ Espacio extra entre letras a lo largo del hilo.
How ambient audio blends with the current layer ⟶ Cómo se mezcla el ambiente con la capa actual
How many letters start detached for this handle ⟶ Cuántas letras empiezan sueltas en esta asa
How strongly letters follow the movement angle. ⟶ Cuánto siguen las letras el ángulo del movimiento.
Make selected letters subtly shake until peeled ⟶ Hacer temblar las letras seleccionadas hasta que se despeguen
Milliseconds to wait before the button appears. ⟶ Milisegundos antes de que aparezca el botón.
Rendered height of the illustration attachment. ⟶ Alto de la ilustración.
Sideways wave amount added while letters float. ⟶ Onda lateral mientras las letras flotan.
Step back to the previous saved state (Ctrl+Z). ⟶ Volver al estado guardado anterior (Ctrl+Z).
Vertical distance between paragraphs in pixels. ⟶ Distancia vertical entre párrafos en píxeles.
Vertical position of the hole, in scene pixels. ⟶ Posición vertical del agujero, en píxeles de la escena.
Whether handle lengths are fixed or randomized. ⟶ Si el largo de las asas es fijo o aleatorio.
Wrap selected text with a saved gradient preset ⟶ Dar un degradado guardado al texto seleccionado
Automatically reload when core properties change ⟶ Recargar solo cuando cambian propiedades básicas
Block id, flag, sound, particle preset or colour ⟶ Id de bloque, marca, sonido, partículas o color
Hidden at the start, and no event ever shows it. ⟶ Oculto al principio, y ningún evento lo muestra.
Horizontal center of the orbit, in scene pixels. ⟶ Centro horizontal de la órbita, en píxeles de la escena.
How quickly the buoyancy wave changes over time. ⟶ Qué tan rápido cambia la onda de flotación.
Replace this scene with a .json file (undoable). ⟶ Reemplazar esta escena con un archivo .json (se puede deshacer).
The small fps / memory badge at the bottom left. ⟶ El pequeño indicador de fps / memoria abajo a la izquierda.
Type a command, a setting, a scene, a paragraph… ⟶ Escribe un comando, un ajuste, una escena, un párrafo…
Vertical center of the radial gradient (0–100%). ⟶ Centro vertical del degradado radial (0–100%).
Vertical offset for the illustration attachment. ⟶ Desplazamiento vertical de la ilustración.
Word that must complete before the trigger fires ⟶ Palabra que tiene que completarse para que salte el evento
Y of ring center from block top. Blank = radius. ⟶ Y del centro del anillo desde arriba del bloque. Vacío = radio.
Add a new event trigger to the selected paragraph ⟶ Añadir un evento al párrafo seleccionado
Also drop the loose letters this scene remembers. ⟶ Olvidar también las letras sueltas que recuerda esta escena.
Append a generated maze after the current blocks. ⟶ Añadir un laberinto generado después de los bloques actuales.
Canvas width in pixels (used to center the maze). ⟶ Ancho del lienzo en píxeles (para centrar el laberinto).
Horizontal position of the hole, in scene pixels. ⟶ Posición horizontal del agujero, en píxeles de la escena.
Peel every paragraph to see the end of the piece. ⟶ Despegar todos los párrafos para ver el final de la pieza.
Show them as icons, as words with a box, or both. ⟶ Mostrarlos como iconos, como palabras con casilla, o ambos.
Stroke width multiplier for generated peel lines. ⟶ Multiplicador del grosor de las líneas generadas.
Horizontal center of the radial gradient (0–100%). ⟶ Centro horizontal del degradado radial (0–100%).
Horizontal offset for the illustration attachment. ⟶ Desplazamiento horizontal de la ilustración.
Peel the next paragraph that is still on the page. ⟶ Despegar el siguiente párrafo que sigue en la página.
Record only the scene, without buttons and panels. ⟶ Grabar solo la escena, sin botones ni paneles.
Soft edge distance where the field fades in or out ⟶ Borde suave donde el campo aparece o se desvanece
The guiding message carried by the correct thread. ⟶ El mensaje guía que lleva el hilo correcto.
A faint bar shows where a number sits in its range. ⟶ Una barra tenue muestra dónde está un número dentro de su rango.
Alt-text or placeholder label for the illustration. ⟶ Texto alternativo o marcador de la ilustración.
How many nodes start already peelable on each line. ⟶ Cuántos nodos empiezan ya despegables en cada línea.
ID of the force field to enable, disable, or toggle ⟶ ID del campo de fuerza a encender, apagar o alternar
Overall force multiplier for lift, wave, and drift. ⟶ Multiplicador general de elevación, onda y deriva.
Shows a button after a delay on the selected block. ⟶ Muestra un botón tras una espera en el bloque seleccionado.
one strange thread per line (empty = auto-scramble) ⟶ un hilo extraño por línea (vacío = revolver solo)
Affect the whole scene instead of a rectangular area ⟶ Afectar a toda la escena en vez de a una zona rectangular
Choose an SVG fragment from the illustrations folder ⟶ Elegir un fragmento SVG de la carpeta de ilustraciones
How strongly letters are pulled into the orbit band. ⟶ Con cuánta fuerza entran las letras en la banda de la órbita.
Index of the first strand at this crossing (0-based) ⟶ Índice de la primera hebra de este cruce (desde 0)
Minimum corridors (rows) each thread weaves through. ⟶ Pasillos mínimos (filas) que atraviesa cada hilo.
One file with all your scenes, History and settings. ⟶ Un archivo con todas tus escenas, el historial y los ajustes.
Random-feeling wind variation over time and position ⟶ Variación del viento que parece aleatoria en el tiempo y el espacio
Start the piece again from the top. Your edits stay. ⟶ Empezar la pieza de nuevo desde arriba. Tus cambios se quedan.
Step forward to the next saved state (Ctrl+Shift+Z). ⟶ Avanzar al siguiente estado guardado (Ctrl+Mayús+Z).
The scene in a phone-sized frame next to the editor. ⟶ La escena en un marco del tamaño de un móvil junto al editor.
Total interwoven threads, including the correct one. ⟶ Total de hilos entrelazados, incluido el correcto.
Index of the second strand at this crossing (0-based) ⟶ Índice de la segunda hebra de este cruce (desde 0)
Marks the fields that restart the piece when changed. ⟶ Marca los campos que reinician la pieza al cambiarlos.
Optional comma-separated block ids this field affects ⟶ Ids de bloque (separados por comas) a los que afecta este campo
Append a generated labyrinth after the current blocks. ⟶ Añadir un laberinto generado después de los bloques actuales.
Bugs per second at rest; 8× faster while being pulled. ⟶ Bichos por segundo en reposo; 8× más rápido al tirar.
Every action, setting, scene and paragraph, by typing. ⟶ Todas las acciones, ajustes, escenas y párrafos, escribiendo.
Freeze the physics simulation while the editor is open ⟶ Congelar la simulación física con el editor abierto
Line number (shown on the page while Move lines is on) ⟶ Número de línea (se ve en la página con Mover líneas)
Max number of loose letters for mobile/narrow screens. ⟶ Máximo de letras sueltas en móvil o pantallas estrechas.
Nothing copied yet: right-click a section title → Copy ⟶ Aún no has copiado nada: clic derecho en el título de una sección → Copiar
A count of problems found in the scene, in the top bar. ⟶ Cuántos problemas hay en la escena, en la barra superior.
Hovering a peel mode draws its path over the paragraph. ⟶ Al pasar sobre un modo de despegue se dibuja su recorrido sobre el párrafo.
Put this copy back (what is there now is kept here too) ⟶ Recuperar esta copia (lo que hay ahora también se guarda aquí)
your previous “My scene” is in Export → Recover deleted ⟶ tu «Mi escena» anterior está en Exportar → Recuperar borradas
Add a tapeworm that starts once this last one has fallen ⟶ Añadir una tenia que empieza cuando cae esta última
Drops per second at rest; ~4× faster while being pulled. ⟶ Gotas por segundo en reposo; ~4× más rápido al tirar.
General tools for the selected paragraph and scene edits ⟶ Herramientas generales para el párrafo seleccionado y la escena
Incoming messages sit on the left, outgoing on the right ⟶ Los mensajes entrantes van a la izquierda, los salientes a la derecha
Number of letters transitioning through partial opacity. ⟶ Número de letras que pasan por una opacidad parcial.
Opacity of the original SVG image behind peelable lines. ⟶ Opacidad de la imagen SVG original bajo las líneas despegables.
A small mark next to paragraphs that have an author note. ⟶ Una marquita junto a los párrafos que tienen nota de autor.
Add the paragraphs above to the end of the current piece. ⟶ Añadir los párrafos de arriba al final de la pieza actual.
Distance in px beyond rest length needed to snap the seam ⟶ Distancia en px más allá del reposo para romper la costura
Little movements: menus, flashes, the found-setting glow. ⟶ Pequeños movimientos: menús, destellos, el brillo del ajuste encontrado.
Replace all current blocks with a freshly generated maze. ⟶ Reemplazar todos los bloques por un laberinto recién generado.
The colour of the active tab, switches, dots and handles. ⟶ El color de la pestaña activa, interruptores, puntos y asas.
Where the button is positioned relative to the paragraph. ⟶ Dónde se coloca el botón respecto al párrafo.
Attach an image or a peelable SVG drawing below this block ⟶ Añadir una imagen o un dibujo SVG despegable bajo este bloque
Delete all current blocks and replace with the text above. ⟶ Eliminar todos los bloques y reemplazarlos con el texto de arriba.
Enable or disable this field without deleting its settings ⟶ Encender o apagar este campo sin borrar sus ajustes
The scene as a .json file: send it, keep it, load it back. ⟶ La escena como archivo .json: envíalo, guárdalo, vuelve a cargarlo.
The text is the same colour as the page: it can’t be seen. ⟶ El texto es del mismo color que la página: no se ve.
Help mode: click anything to see what it does. Esc to stop. ⟶ Modo ayuda: haz clic en cualquier cosa para ver qué hace. Esc para salir.
This scene’s picture in the gallery, from what you see now. ⟶ La imagen de esta escena en la galería, a partir de lo que ves ahora.
Add a pointer field that repels loose letters while dragging ⟶ Añadir un campo en el puntero que aparta las letras sueltas al arrastrar
Draw a path on the canvas, then refine with Edit/Add/Delete. ⟶ Dibuja un trazo en el lienzo y ajústalo con Editar/Añadir/Eliminar.
Horizontal velocity damping while the letter is line-locked. ⟶ Freno horizontal mientras la letra está sujeta a su línea.
How strongly each loose letter returns to its original line. ⟶ Con cuánta fuerza vuelve cada letra suelta a su línea.
Line colour for this bubble. Empty = the block's text colour ⟶ Color de línea de esta burbuja. Vacío = el color del texto del bloque
Scenes and versions you replaced or reset, kept for a while. ⟶ Escenas y versiones que reemplazaste o restableciste, guardadas un tiempo.
The mathematical pattern used to order the chain of letters. ⟶ El patrón matemático que ordena la cadena de letras.
A dot when something in the section is on for this paragraph. ⟶ Un punto cuando algo de la sección está activo en este párrafo.
Anyone who opens it gets this exact scene (no server needed). ⟶ Quien lo abra recibe esta escena exacta (sin servidor).
Faint numbers show the order the selected paragraph peels in. ⟶ Números tenues muestran el orden en que se despega el párrafo seleccionado.
How far along strand A the crossing sits (0 = start, 1 = end) ⟶ Dónde está el cruce en la hebra A (0 = inicio, 1 = final)
How far along strand B the crossing sits (0 = start, 1 = end) ⟶ Dónde está el cruce en la hebra B (0 = inicio, 1 = final)
Keeps the active paragraph centered vertically on the screen. ⟶ Mantiene el párrafo activo centrado en la pantalla.
Make selected letters hover in a per-letter wave until peeled ⟶ Hacer flotar las letras seleccionadas en una onda hasta que se despeguen
Prevents vertical scrolling while the cable camera is active. ⟶ Impide el desplazamiento vertical con la cámara de cable activa.
Text appended below the paragraph when the button is pressed. ⟶ Texto que se añade bajo el párrafo al pulsar el botón.
When you pick a paragraph, sections it doesn’t use fold away. ⟶ Al elegir un párrafo, se pliegan las secciones que no usa.
A ? button: click it, then click anything to see what it does. ⟶ Un botón ?: púlsalo y luego haz clic en cualquier cosa para ver qué hace.
Bring back a backup file (what’s here now is backed up first). ⟶ Recuperar un archivo de copia (antes se guarda una copia de lo que hay).
Click, then press the new keys (Backspace: none, Esc: cancel). ⟶ Haz clic y pulsa las teclas nuevas (Retroceso: ninguna, Esc: cancelar).
Double-click a paragraph to type its text right where it sits. ⟶ Doble clic en un párrafo para escribir su texto ahí mismo.
Fine vertical nudge for optical alignment of the illustration. ⟶ Ajuste vertical fino para alinear ópticamente la ilustración.
Hides future paragraphs until the previous ones are completed. ⟶ Oculta los párrafos siguientes hasta terminar los anteriores.
How much still-attached letters visually bend under this field ⟶ Cuánto se doblan las letras aún pegadas bajo este campo
Number of letters fully visible behind the active peel handle. ⟶ Número de letras totalmente visibles tras el asa activa.
Put “Find a setting” next to Freeze instead of above the tabs. ⟶ Poner «Buscar un ajuste» junto a Congelar en vez de encima de las pestañas.
Replace all current blocks with a freshly generated labyrinth. ⟶ Reemplazar todos los bloques por un laberinto recién generado.
Add a knot binding the end of one block to the start of another ⟶ Añadir un nudo que ata el final de un bloque al inicio de otro
Every setting back to how it was (your scenes are not touched). ⟶ Todos los ajustes como al principio (tus escenas no se tocan).
How far a peel line must be dragged before more of it releases. ⟶ Cuánto hay que arrastrar una línea antes de que se suelte más.
Max number of paragraphs that can have active handles on start. ⟶ Máximo de párrafos con asas activas al empezar.
Time shown in the corner of the bubble (peelable). Empty = none ⟶ Hora en la esquina de la burbuja (despegable). Vacío = ninguna
Choose whether cursor repel runs on hover or only while dragging ⟶ Elige si el cursor aparta al pasar o solo al arrastrar
Distance from the magnet or cursor where the field has influence ⟶ Distancia del imán o cursor a la que el campo tiene efecto
Turn pasted text into one paragraph block per double-line-break. ⟶ Convertir el texto pegado en un párrafo por cada línea en blanco.
Brush size for drawing or erasing peel lines on the illustration. ⟶ Tamaño del pincel para dibujar o borrar líneas en la ilustración.
Place text on a path: hand-drawn Bézier curve or a computed ring. ⟶ Poner el texto en un trazo: una curva Bézier dibujada o un anillo.
Choose a predefined shape or 'Custom' to define your own SVG path. ⟶ Elige una forma o «Propia» para definir tu trazo SVG.
Icons next to tabs, sections and buttons that already have a name. ⟶ Iconos junto a pestañas, secciones y botones que ya tienen nombre.
Reactions under the bubble, each drawn in peelable lines (up to 4) ⟶ Reacciones bajo la burbuja, dibujadas con líneas despegables (hasta 4)
Some tooltips show a tiny moving picture of what the setting does. ⟶ Algunas explicaciones muestran una pequeña animación de lo que hace el ajuste.
Turn your feed into a scene, or publish the scene you are editing. ⟶ Convierte tu feed en una escena, o publica la escena que editas.
Horizontal randomness for a looser, more tangled weave (0 = clean). ⟶ Aleatoriedad horizontal para un tejido más suelto y enredado (0 = limpio).
Index of the grapheme that acts as the seam (0-based reading order) ⟶ Grafema que hace de costura (orden de lectura, desde 0)
Paste long text here. Double line breaks create separate paragraphs. ⟶ Pega aquí un texto largo. Las líneas en blanco separan párrafos.
Shows an arrow pointing to the handle of the first active paragraph. ⟶ Muestra una flecha hacia el asa del primer párrafo activo.
Tangential push around the orbit. Negative values reverse direction. ⟶ Empuje alrededor de la órbita. Los valores negativos invierten el sentido.
The editor’s own words (the scene’s text has its own language menu). ⟶ Las palabras del propio editor (el texto de la escena tiene su propio menú de idioma).
Minutes between automatic history snapshots while the editor is open. ⟶ Minutos entre instantáneas automáticas con el editor abierto.
Scale the rendered illustration around its measured width and height. ⟶ Escalar la ilustración desde su ancho y alto medidos.
Space in pixels between paragraph text and the illustration below it. ⟶ Espacio en píxeles entre el texto y la ilustración de debajo.
The buttons at the top of the page: icons, icons with words, or words. ⟶ Los botones de arriba de la página: iconos, iconos con palabras, o palabras.
Add a seam at a specific grapheme index — peel halts there until forced ⟶ Añadir una costura en un grafema: el despegue se para ahí hasta forzarlo
Cover selected text with a black bar that peels away to reveal the text ⟶ Tapar el texto seleccionado con una barra negra que se despega para revelarlo
Invisible fields that push loose letters during the physics simulation. ⟶ Campos invisibles que empujan las letras sueltas en la simulación.
Letters alone (R, M, [, ]…). They never fire while you type in a field. ⟶ Letras solas (R, M, [, ]…). Nunca saltan mientras escribes en un campo.
Only reveal letters within a certain distance of the active peel point. ⟶ Revelar solo las letras cerca del punto de despegue activo.
Put every letter back and start the reading again (your settings stay). ⟶ Poner cada letra en su sitio y empezar la lectura de nuevo (tus ajustes se quedan).
The link is very long: some apps may cut it. A file (Download) is safer. ⟶ El enlace es muy largo: algunas apps pueden cortarlo. Un archivo (Descargar) es más seguro.
Trigger visual, audio, color, and physics effects from paragraph events. ⟶ Lanzar efectos visuales, de sonido, de color y físicos desde eventos del párrafo.
Overall force applied to loose letters; negative values reverse the effect ⟶ Fuerza general sobre las letras sueltas; los valores negativos invierten el efecto
Wake the starter strip automatically when wind reaches a visible paragraph ⟶ Despertar la tira inicial cuando el viento llega a un párrafo visible
Extra distance the strands must be pulled apart for the knot to come undone ⟶ Distancia extra que hay que separar las hebras para deshacer el nudo
No letter starts loose (starters = 0): the reader may have nothing to grab. ⟶ Ninguna letra empieza suelta (iniciales = 0): puede que el lector no tenga nada que agarrar.
Stores the loose letter positions in local storage to resume after refresh. ⟶ Guarda las posiciones de las letras sueltas para seguir tras recargar.
Unlocks the whole block as a grid and cascades letters above a popped cell. ⟶ Suelta todo el bloque como una rejilla y hace caer las letras sobre una celda vacía.
All paragraphs: reorder by dragging, see what each one has, paragraph styles ⟶ Todos los párrafos: reordénalos arrastrando, mira qué tiene cada uno, estilos de párrafo
Shift-click paragraphs (on the page or in the list) to change them together. ⟶ Mayús-clic en párrafos (en la página o en la lista) para cambiarlos juntos.
Target orbit size. Higher values keep loose letters farther from the center. ⟶ Tamaño de la órbita. Más alto aleja las letras sueltas del centro.
Loose letters float upward with a small per-letter wave and horizontal drift. ⟶ Las letras sueltas flotan hacia arriba con una pequeña onda y deriva lateral.
Max number of loose letters allowed on screen before they start disappearing. ⟶ Máximo de letras sueltas en pantalla antes de que empiecen a desaparecer.
Restrict letters to a specific geometric container using physics constraints. ⟶ Encerrar las letras en una forma geométrica con restricciones físicas.
Seams, peel starts, orbit centre, drain hole, magnets: drag them on the page. ⟶ Costuras, inicios de despegue, centro de órbita, sumidero, imanes: arrástralos en la página.
Seed for reproducible generation. Change it to reshuffle the strange threads. ⟶ Semilla para generar siempre lo mismo. Cámbiala para revolver los hilos extraños.
Target of the on-untangle action: a block id, flag name, sound name, or color ⟶ Objetivo de la acción al desenredar: id de bloque, marca, sonido o color
Create the scene. A scene you made before with New is kept in Tools → History. ⟶ Crear la escena. Una escena hecha antes con Nueva queda en Herramientas → Historial.
Everything lives in this browser only. A gentle reminder to download a backup. ⟶ Todo vive solo en este navegador. Un recordatorio amable para descargar una copia.
Only fire if this flag is set. Prefix ! to require NOT set (e.g. !chose-left). ⟶ Solo si esta marca está puesta. Con ! delante, si NO lo está (p. ej. !chose-left).
Each round is a set of buried lines. When all are out, the next round grows in. ⟶ Cada ronda es un grupo de líneas enterradas. Cuando salen todas, crece la siguiente.
Optional visible-block count while this paragraph is the active incomplete one. ⟶ Bloques visibles (opcional) mientras este párrafo es el activo sin terminar.
The scene as it was bundled. Your version goes to History; Undo brings it back. ⟶ La escena tal como venía. Tu versión va al Historial; Deshacer la recupera.
Anchor words gradually slide together as you peel, closing the gaps left behind. ⟶ Las palabras ancla se juntan poco a poco al despegar, cerrando los huecos.
Change only the rendered texture of the peel lines; SVG geometry stays the same. ⟶ Cambia solo la textura de las líneas; la geometría del SVG no cambia.
How many pixels of the cable stay visible ahead of the camera's target position. ⟶ Cuántos píxeles del cable se ven por delante del objetivo de la cámara.
How quickly the camera catches up to its target (0.02 = sluggish, 0.4 = snappy). ⟶ Qué tan rápido alcanza la cámara su objetivo (0.02 = lenta, 0.4 = rápida).
Save the selected paragraph’s look (colour, font, peel, motion, size) as a style ⟶ Guardar el aspecto del párrafo seleccionado (color, fuente, despegue, movimiento, tamaño) como estilo
Your scenes live only in this browser. Export → Back up everything keeps a copy. ⟶ Tus escenas viven solo en este navegador. Exportar → Copia de todo guarda una copia.
Custom: hand-draw a Bézier path on the canvas. Ring: text follows a circular arc. ⟶ Propio: dibuja una curva Bézier en el lienzo. Anillo: el texto sigue un arco.
Choose whether a magnetic or cursor field pulls letters inward or pushes them away ⟶ Elige si un campo magnético o de cursor atrae las letras o las aparta
Export & share: the scene as a file, a link, a backup of everything, the raw JSON… ⟶ Exportar y compartir: la escena como archivo, un enlace, una copia de todo, el JSON…
How many letters are already loose (the handle you grab) when a paragraph appears. ⟶ Cuántas letras están ya sueltas (el asa que agarras) cuando aparece un párrafo.
Draw new peelable lines directly on the illustration, or erase existing peel lines. ⟶ Dibujar líneas despegables sobre la ilustración, o borrar las que hay.
Forget set positions and angles in this round so its lines are placed automatically ⟶ Olvidar posiciones y ángulos de esta ronda para que se coloquen solas
A gold dot after a label that differs from the original; right-click to put it back. ⟶ Un punto dorado tras una etiqueta distinta del original; clic derecho para devolverla.
Moving a paragraph snaps to the others’ edges and centres (hold Alt to move freely). ⟶ Al mover un párrafo se imanta a los bordes y centros de los otros (Alt para moverlo libre).
Orbit band tightness relative to radius. Lower values pull letters closer to center. ⟶ Estrechez de la banda respecto al radio. Más bajo acerca las letras al centro.
Restart → Back to the original asks first (your version goes to History either way). ⟶ Reiniciar → Volver al original pregunta antes (tu versión va al Historial igualmente).
Scene copies that were reset, replaced or removed in this browser. They are kept for ⟶ Copias de escenas restablecidas, reemplazadas o eliminadas en este navegador. Se guardan durante
Maximum horizontal pan in pixels. 0 = auto (derived from the rightmost cable letter). ⟶ Desplazamiento horizontal máximo en píxeles. 0 = auto (según la letra de cable más a la derecha).
Default seconds to wait after a completed paragraph before revealing the next paragraph. ⟶ Segundos de espera tras terminar un párrafo antes de mostrar el siguiente.
Keep working on your copy; this message won't come back until the original changes again. ⟶ Sigue con tu copia; este aviso no vuelve hasta que el original cambie otra vez.
Only fire if this block is completed. Prefix ! to require NOT completed (e.g. !choice-b). ⟶ Solo si este bloque está terminado. Con ! delante, si NO lo está (p. ej. !choice-b).
A hill with a telephone mast; its line is the poem. Rip it off the mast and a phone rings. ⟶ Una colina con un poste de teléfono; su línea es el poema. Arráncala del poste y suena un teléfono.
Target of the on-untie action: a block id, flag name, particle preset, sound name or color ⟶ Objetivo de la acción al desatar: id de bloque, marca, partículas, sonido o color
Help mode: click this, then click anything in the editor to see what it does (Esc to stop). ⟶ Modo ayuda: pulsa esto y luego cualquier cosa del editor para ver qué hace (Esc para salir).
Load the new original. Your copy is saved in Tools → History first, so you can get it back. ⟶ Cargar el original nuevo. Tu copia se guarda antes en Herramientas → Historial, para recuperarla.
Loose letters can move sideways, but are pulled back to their original text line vertically. ⟶ Las letras sueltas se mueven de lado, pero vuelven a su línea en vertical.
Motion applied to loose letters after they peel. Multiple supported motions can be combined. ⟶ Movimiento de las letras sueltas tras despegarse. Se pueden combinar varios.
Optional seconds to wait after this paragraph completes before revealing the next paragraph. ⟶ Segundos (opcional) tras terminar este párrafo antes de mostrar el siguiente.
Type a word (hole, orbit, gap, colour…) to find the setting; Enter jumps to the first match. ⟶ Escribe una palabra (agujero, órbita, hueco, color…) para encontrar el ajuste; Intro salta al primero.
The buried text. Its first letters are the dark tip in the pore; the rest comes out in order. ⟶ El texto enterrado. Sus primeras letras son la punta oscura en el poro; el resto sale en orden.
A few words. Plucking the hair adds them to the tapeworm, at the crack, so they come out next. ⟶ Unas palabras. Al arrancar el pelo se suman a la tenia, en la grieta, y salen después.
Checked: the loose end is at the first letter of the paragraph. Unchecked: at the last letter. ⟶ Marcado: el extremo suelto está en la primera letra del párrafo. Sin marcar: en la última.
Default: each [peel] group or peel point gets its own independent handle, all visible at once. ⟶ Por defecto: cada grupo [peel] o punto de despegue tiene su propia asa, todas visibles a la vez.
The page and how the paragraphs come in: background, spacing, step-by-step reveal, the camera. ⟶ La página y cómo entran los párrafos: fondo, espacios, revelado por pasos, la cámara.
Bury lines of text under this scene's page: rub a dark tip open, then pull the line out slowly. ⟶ Enterrar líneas de texto bajo la página: frota una punta oscura y saca la línea despacio.
Use an App Password, never your main password. It is exchanged for a session and is not stored. ⟶ Usa una contraseña de app, nunca la principal. Se cambia por una sesión y no se guarda.
A note for yourself about this paragraph. It is saved with the scene but never shown to readers. ⟶ Una nota para ti sobre este párrafo. Se guarda con la escena pero los lectores nunca la ven.
Block starts invisible and cannot be interacted with until a revealBlock trigger makes it appear. ⟶ El bloque empieza invisible y no se puede tocar hasta que un evento «mostrar bloque» lo hace aparecer.
Hide text that no longer fits inside the shape instead of flowing it below as a normal paragraph. ⟶ Ocultar el texto que no cabe en la forma en vez de seguir debajo como párrafo normal.
Manual peel points replace 'Peel from the beginning'. Drag their markers on the page to move them. ⟶ Los puntos de despegue manuales reemplazan «Despegar desde el principio». Arrastra sus marcas en la página.
Optional guiding message threaded along the solution path (the way out). Leave empty for walls only. ⟶ Mensaje guía opcional por el camino de salida. Déjalo vacío para solo muros.
Click to select, Shift-click to add to the selection, drag to reorder. Every change is one undo step. ⟶ Clic para seleccionar, Mayús-clic para añadir a la selección, arrastra para reordenar. Cada cambio es un paso de deshacer.
Every change you made, newest first. Click one to go back to just before it (Redo goes forward again). ⟶ Cada cambio que hiciste, el más nuevo primero. Haz clic en uno para volver justo antes (Rehacer avanza de nuevo).
Paragraphs from top to bottom, each with its events in the order they can happen. Click one to edit it. ⟶ Los párrafos de arriba abajo, cada uno con sus eventos en el orden en que pueden pasar. Haz clic en uno para editarlo.
How anchor words travel to their closed-gap positions. Pathfind moves sideways first, then changes lines. ⟶ Cómo viajan las palabras ancla para cerrar huecos. Buscar camino va de lado primero y luego cambia de línea.
Jump to any point of the reading without peeling by hand: see how the piece looks half-way or at the end. ⟶ Saltar a cualquier punto de la lectura sin despegar a mano: mira cómo queda la pieza a la mitad o al final.
Seam positions: normal peel stops here. A hard yank past the threshold snaps the chain in two permanently. ⟶ Costuras: el despegue normal se para aquí. Un tirón fuerte rompe la cadena en dos para siempre.
Surprise me: new random values for this section (fields you Alt-click stay as they are). One step to undo. ⟶ Sorpréndeme: valores al azar para esta sección (los campos con Alt-clic se quedan igual). Un paso para deshacer.
Drag lines on the page to move them; drag a line's numbered tip to turn it. Click a line to select it here. ⟶ Arrastra las líneas en la página para moverlas; arrastra la punta numerada para girarlas. Haz clic en una para elegirla aquí.
Problems found in this scene (an event pointing nowhere, a word that isn’t in the text…). Click to see them. ⟶ Problemas de esta escena (un evento que no apunta a nada, una palabra que no está en el texto…). Haz clic para verlos.
Paste an SVG path 'd' attribute for a custom shape. Coordinates should be relative to a 0-W, 0-H bounding box. ⟶ Pega el atributo «d» de un trazo SVG para una forma propia. Coordenadas relativas a una caja 0-W, 0-H.
Go back to the original version of this scene. Your edited version is kept in History, and Undo brings it back. ⟶ Volver a la versión original de esta escena. Tu versión queda en el Historial y Deshacer la recupera.
Main language owns shared editor properties. Other languages inherit these values unless a field is overridden. ⟶ El idioma principal manda en las propiedades compartidas. Los demás las heredan salvo que cambies un campo.
Freeze the camera once all cable letters are fully peeled. Prevents dragging loose letters from moving the camera. ⟶ Congelar la cámara cuando todas las letras de cable están despegadas. Así arrastrar letras sueltas no la mueve.
Gradually tightens large gaps in the peel strip over time — works for any peel mode or shape-constrained paragraph. ⟶ Cierra poco a poco los huecos grandes de la tira — funciona con cualquier modo o párrafo con forma.
Content of the selected block. Supports BBCode: [b], [i], [color=#hex], [nopeel], [censor], [peel], [shake], [float] ⟶ Contenido del bloque seleccionado. Admite BBCode: [b], [i], [color=#hex], [nopeel], [censor], [peel], [shake], [float]
How much of the piece is peeled. Drag right to peel, left to go back (going back restarts the scene and peels again). ⟶ Cuánto de la pieza está despegado. Arrastra a la derecha para despegar, a la izquierda para volver (volver reinicia la escena y vuelve a despegar).
Generation algorithm. Each produces mazes with a different character. Binary tree and sidewinder are rectangular-only. ⟶ Algoritmo de generación. Cada uno da laberintos con otro carácter. Árbol binario y sidewinder solo rectangulares.
Loose letters are pulled into a rotating band around a center point. Combine with buoyancy for softer satellite motion. ⟶ Las letras sueltas entran en una banda que gira alrededor de un centro. Combínalo con flotación para un movimiento más suave.
Optional strange texts for the other threads, one per line. Leave empty to auto-scramble the true thread into nonsense. ⟶ Textos extraños opcionales para los otros hilos, uno por línea. Vacío = revolver el hilo verdadero.
Restart the piece by itself after you change a setting marked ↻ (those rebuild the letters). Everything else applies live. ⟶ Reiniciar la pieza sola al cambiar un ajuste marcado con ↻ (esos rehacen las letras). Lo demás se aplica en vivo.
The order the letters come off. Each picture shows a paragraph as dots and the path the peel takes: it starts at the big dot. ⟶ El orden en que salen las letras. Cada dibujo muestra un párrafo como puntos y el recorrido del despegue: empieza en el punto grande.
Works with [peel] tags and multiple peel points. Handles activate one at a time — finish peeling one group to reveal the next. ⟶ Funciona con etiquetas [peel] y varios puntos de despegue. Las asas se activan de una en una: termina un grupo para revelar el siguiente.
A separate SVG file for a piece (like a leaf or band-aid) that is pinned to the illustration but can be torn off or dragged away. ⟶ Un SVG aparte para una pieza (una hoja, una tirita) clavada a la ilustración que se puede arrancar o arrastrar.
Ghost opacity starts faint and increases as you peel the active block — the deeper layer bleeds through as you strip the surface. ⟶ La opacidad fantasma empieza tenue y sube al despegar el bloque activo: la capa de abajo se transparenta.
Pans the camera horizontally as letters are peeled along cable blocks, turning the scene into a pull-to-reveal horizontal scroll. ⟶ Mueve la cámara en horizontal al despegar letras de los cables: la escena se vuelve un desplazamiento lateral al tirar.
Only works with [peel] tagged text. All [peel] groups merge into one continuous chain — one handle peels everything, anchors stay. ⟶ Solo con texto [peel]. Todos los grupos [peel] se unen en una cadena: un asa lo despega todo, las anclas se quedan.
Stacks every letter on a plughole so the text pulls out like a strand of hair. Drops and bugs appear from the hole while you pull. ⟶ Apila todas las letras en un desagüe y el texto sale como un pelo. Salen gotas y bichos del agujero mientras tiras.
When enabled, this block's letters fade out when the block is fully peeled. Without this, peeled letters stay visible permanently. ⟶ Si está activo, las letras de este bloque se desvanecen al terminar. Si no, las letras despegadas se quedan a la vista.
The main background image or SVG that represents the illustration. For lineart, changing this will clear existing peelable strokes. ⟶ La imagen o SVG principal de la ilustración. En dibujo lineal, cambiarla borra los trazos despegables.
Base ghost opacity for the immediately next block in the group. Further ghost layers get progressively lower opacity. Default: 0.15. ⟶ Opacidad fantasma del siguiente bloque del grupo. Las capas siguientes son cada vez más tenues. Por defecto: 0.15.
Settings for the whole scene: the page, how paragraphs appear, the camera, and scene-wide mechanics (force fields, ties, tapeworm, mast…). ⟶ Ajustes de toda la escena: la página, cómo aparecen los párrafos, la cámara y las mecánicas de escena (campos de fuerza, nudos, tenia, poste…).
Transversal links between lines that the reader unties instead of peeling. Pull two strands apart to loosen the knot until it comes undone. ⟶ Uniones entre líneas que el lector desata en vez de despegar. Separa dos hebras para aflojar el nudo hasta que se deshaga.
Comma-separated block IDs to follow as cables, in peel order. Camera follows each cable in sequence until complete, then advances to the next. ⟶ IDs de bloque (separados por comas) que se siguen como cables, en orden. La cámara sigue cada cable hasta terminarlo y pasa al siguiente.
Scene-wide mechanics: force fields, ties, tangles, ingrown lines, the tapeworm, the telephone mast… Pick one to add it; its section shows up below. ⟶ Mecánicas de escena: campos de fuerza, nudos, enredos, líneas encarnadas, la tenia, el poste… Elige una para añadirla; su sección aparece debajo.
A hill with a telephone mast; its line is the poem, from the mast to the right edge of the page. Rip it off the mast and, a moment later, a phone rings. ⟶ Una colina con un poste de teléfono; su línea es el poema, del poste al borde derecho. Arráncala del poste y, al momento, suena un teléfono.
Frontier: camera follows the most-recently-peeled letter in order (sequential per cable). Progress: camera advances proportionally to total peel progress. ⟶ Frontera: la cámara sigue la última letra despegada (en orden por cable). Progreso: avanza según el despegue total.
How many upcoming blocks in the group to show as ghosts simultaneously. 1 = only the next block; 2 = next two blocks at decreasing opacity; etc. Default: 1. ⟶ Cuántos bloques siguientes del grupo se ven como fantasmas a la vez. 1 = solo el siguiente; 2 = los dos siguientes cada vez más tenues; etc. Por defecto: 1.
Generate a real perfect maze whose walls are drawn as text, like a labyrinth on paper. Optionally thread the solution path through the corridors as a guiding message. ⟶ Generar un laberinto perfecto con muros de texto, como en papel. Opcionalmente, un mensaje guía por el camino de salida.
Loose rope strands anchored at block endpoints and knotted together. Pull one end while keeping the other slack to slip the knot, or fidget the knot centre to loosen it. ⟶ Hebras sueltas ancladas a los extremos de los bloques y anudadas. Tira de un extremo con el otro flojo para soltar el nudo, o juega con el centro para aflojarlo.
A line with a strand of text hidden inside it, the tapeworm. Each hair you pluck joins the tapeworm and lets it out further; pluck them all and the whole piece comes down. ⟶ Una línea con una hebra de texto escondida dentro, la tenia. Cada pelo que arrancas se une a la tenia y la saca más; arráncalos todos y la pieza entera se cae.
A line with a strand of text hanging from it — the tapeworm. Hairs along the line are made of its letters; pluck enough of them and it lets go, and the whole piece comes down. ⟶ Una línea con una hebra de texto colgando: la tenia. Los pelos de la línea son sus letras; arranca suficientes y se suelta, y la pieza entera se cae.
Lay text out as a bundle of interwoven serpentine threads. One thread reads as the guiding message; the rest carry strange, scrambled fragments. Pull the right thread to unwind it. ⟶ Poner el texto como un manojo de hilos entrelazados. Un hilo lleva el mensaje guía; los demás, fragmentos extraños y revueltos. Tira del hilo correcto para deshacerlo.
Turn this block into a chat message: its text sits in a bubble made of peelable lines, with the time, read ticks and reactions — all peelable. Use the buttons to add ready-made messages. ⟶ Convertir este bloque en un mensaje de chat: el texto va en una burbuja de líneas despegables, con hora, marcas de leído y reacciones, todo despegable. Usa los botones para añadir mensajes hechos.
Extras for this paragraph, in one menu (events and effects…). Pick one to add it; its section shows up below. Scene-wide mechanics (force fields, ties, the tapeworm…) are in the Scene tab. ⟶ Extras para este párrafo, en un menú (eventos y efectos…). Elige uno para añadirlo; su sección aparece debajo. Las mecánicas de escena (campos de fuerza, nudos, la tenia…) están en la pestaña Escena.
Group the next N blocks with this one. All share the same page position. Use the numbered handles above the bounding box to select individual blocks; numbered handles navigate between them. ⟶ Agrupar los N bloques siguientes con este. Todos comparten la misma posición. Usa las asas numeradas sobre la caja para elegir cada bloque y moverte entre ellos.
One tapeworm after another, sharing the hairs: the plucks are split evenly between them; when one is all out it falls and the next starts inside. Pick whose text to edit (the page shows it). ⟶ Una tenia tras otra, compartiendo los pelos: los tirones se reparten entre ellas; cuando una sale entera cae y empieza la siguiente. Elige cuál editar (la página la muestra).
Mark selected words as peelable — everything outside [peel] tags becomes an anchor (stays in place). Multi mode (default): each group gets its own handle. Single peel sequence mode: groups activate one at a time. ⟶ Marcar las palabras seleccionadas como despegables: lo que queda fuera de [peel] hace de ancla. Modo múltiple (por defecto): cada grupo con su asa. Modo secuencia: los grupos se activan de uno en uno.
Lines of text buried under the page. Rub a line's dark tip to open its pore, then pull it out slowly: too fast and it snaps; go back toward the pore to grip lower and reel the rest in. What comes out is a physical strand of letters. ⟶ Líneas de texto enterradas bajo la página. Frota la punta oscura para abrir el poro y sácala despacio: si vas rápido se rompe; vuelve hacia el poro para agarrar más abajo. Lo que sale es una hebra física de letras.
My Scene ⟶ Mi escena
Theme ⟶ Tema
Accent colour ⟶ Color de acento
Editor theme ⟶ Tema del editor
Text size ⟶ Tamaño del texto
Small ⟶ Pequeño
Medium ⟶ Mediano
Large ⟶ Grande
Words ⟶ Palabras
Both ⟶ Ambos
Editing ⟶ Editando
Action ⟶ Acción
Field ⟶ Campo
Scene ⟶ Escena
Paragraph ⟶ Párrafo
Export ⟶ Exportar
Note ⟶ Nota
Notes ⟶ Notas
event ⟶ evento
events ⟶ eventos
paragraph ⟶ párrafo
letters ⟶ letras
Style ⟶ Estilo
removed ⟶ eliminado
replaced ⟶ reemplazado
From ⟶ Desde
Paste ⟶ Pegar
Copy ⟶ Copiar
Problems ⟶ Problemas
Go ⟶ Ir
Done ⟶ Listo
Shortcut ⟶ Atajo
Peel mode ⟶ Modo de despegue
Hidden at the start ⟶ Oculto al principio
Timed button ⟶ Botón temporizado
Text on a path ⟶ Texto en un trazo
Shape ⟶ Forma
General ⟶ General
Playing ⟶ Jugando
Editor ⟶ Editor
Paragraphs ⟶ Párrafos
Turn on ⟶ Activar
Theme: ⟶ Tema:
Peel the next paragraph ⟶ Despegar el siguiente párrafo
Move paragraph up ⟶ Subir párrafo
Paragraph list ⟶ Lista de párrafos
No explanation for this one yet. ⟶ Esto todavía no tiene explicación.
Chat message ⟶ Mensaje de chat
Unknown script ⟶ Escritura desconocida
unknown script ⟶ escritura desconocida
Write this paragraph in an invented alphabet: each word becomes one peelable line. Its meaning stays in the Text field, where you can change it. ⟶ Escribe este párrafo en un alfabeto inventado: cada palabra es una sola línea despegable. Lo que significa sigue en el campo Texto, donde puedes cambiarlo.
The paragraph is written in an invented alphabet, each word one peelable line. ⟶ El párrafo se escribe en un alfabeto inventado, cada palabra una línea despegable.
Alphabet ⟶ Alfabeto
Which invented alphabet the sentence is written in. Random picks a new one from the pool each time the page loads. ⟶ En qué alfabeto inventado se escribe la frase. Al azar elige uno nuevo de la lista cada vez que se carga la página.
0 is the alphabet as it comes; any other number deals its signs to different letters and changes its proportions. ⟶ 0 es el alfabeto tal cual; cualquier otro número reparte sus signos entre otras letras y cambia sus proporciones.
Height of a small sign, in px when the drawing is 900px tall. ⟶ Altura de un signo pequeño, en px cuando el dibujo mide 900px de alto.
Line thickness, in px when the drawing is 900px tall. ⟶ Grosor de la línea, en px cuando el dibujo mide 900px de alto.
Wobble ⟶ Temblor
How unsteady the hand is: 0 draws a letter exactly the same every time. ⟶ Cuánto tiembla la mano: 0 dibuja cada letra exactamente igual todas las veces.
Where the lines of writing sit inside the paragraph's width. ⟶ Dónde se colocan los renglones dentro del ancho del párrafo.
New sentence ⟶ Otra frase
Write another sentence in the Text field, made up from a small list of words, in Spanish and English. ⟶ Escribe otra frase en el campo Texto, inventada con una lista corta de palabras, en español e inglés.
New alphabet ⟶ Otro alfabeto
Pick another alphabet from the pool, with a new variation. ⟶ Elige otro alfabeto de la lista, con una variación nueva.
Note for yourself (readers never see it) ⟶ Nota para ti (los lectores nunca la ven)
More text tools ⟶ Más herramientas de texto
Fewer text tools ⟶ Menos herramientas de texto
How the selected paragraph comes off: where the loose end starts, the order of the letters (peel mode), peel points and seams, and how loose letters move. ⟶ Cómo se despega el párrafo seleccionado: dónde empieza el extremo suelto, el orden de las letras (modo de despegue), puntos de despegue y costuras, y cómo se mueven las letras sueltas.
What happens around the peeling: a drag hint, letters fading when done, starting hidden, grouping with the next paragraphs, a timed button. ⟶ Lo que pasa alrededor del despegue: una pista de arrastre, letras que se desvanecen, empezar oculto, agrupar con los siguientes párrafos, un botón temporizado.
The colour of the selected paragraph’s letters: one colour, a gradient, or a per-letter variation. ⟶ El color de las letras del párrafo seleccionado: un color, un degradado o una variación por letra.
A picture or a peelable line drawing under the selected paragraph. ⟶ Una imagen o un dibujo de líneas despegables bajo el párrafo seleccionado.
Change the paragraph’s shape: text inside a shape, text on a path or ring, or a chat message bubble. ⟶ Cambia la forma del párrafo: texto dentro de una forma, en un trazo o anillo, o una burbuja de chat.
Position, size and opacity of the selected paragraph, plus undo, redo, add and remove. ⟶ Posición, tamaño y opacidad del párrafo seleccionado, y deshacer, rehacer, añadir y quitar.
Performance limits and how often History takes a snapshot. ⟶ Límites de rendimiento y cada cuánto el Historial guarda una instantánea.
Paste a long text to split it into paragraphs, or generate a maze or labyrinth of text. ⟶ Pega un texto largo para dividirlo en párrafos, o genera un laberinto de texto.
Content: the selected paragraph’s words, its note, and how it peels. ⟶ Contenido: las palabras del párrafo seleccionado, su nota y cómo se despega.
Design: how the selected paragraph looks — colour, font, illustration, shape, text on a path, chat message. ⟶ Diseño: cómo se ve el párrafo seleccionado — color, fuente, ilustración, forma, texto en un trazo, mensaje de chat.
Behavior: what the selected paragraph does — dynamics, events, timed button, and everything you can add to it. ⟶ Comportamiento: qué hace el párrafo seleccionado — dinámica, eventos, botón temporizado y todo lo que le puedes añadir.
Scene: the whole page (colour, spacing, how paragraphs come in) and scene-wide mechanics. ⟶ Escena: toda la página (color, espacios, cómo entran los párrafos) y las mecánicas de escena.
Water & heat ⟶ Agua y calor
How the faucet fills the pot and how the knob heats it. ⟶ Cómo llena el grifo la olla y cómo la calienta el mando.
Knob clicks ⟶ Clics del mando
How many clicks the knob makes over its whole turn (0 = it turns silently). ⟶ Cuántos clics hace el mando en toda su vuelta (0 = gira en silencio).
Bubbles & steam ⟶ Burbujas y vapor
How hard the water boils: its bubbles, its waves and its steam. ⟶ Cuánto hierve el agua: sus burbujas, sus olas y su vapor.
Boil strength ⟶ Fuerza del hervor
How much harder the water boils at full heat than just past the boiling point. ⟶ Cuánto más fuerte hierve el agua con el fuego al máximo que justo al empezar a hervir.
Bubbles a second ⟶ Burbujas por segundo
How many bubbles form a second at a full boil (as many as fit). ⟶ Cuántas burbujas se forman por segundo en pleno hervor (las que quepan).
Bubbles that fit ⟶ Burbujas que caben
How many bubbles fit at a full boil, per letter of the pot's width. ⟶ Cuántas burbujas caben en pleno hervor, por cada letra de ancho de la olla.
Bubble grows ⟶ La burbuja crece
Seconds a bubble takes to spread out of its point. ⟶ Segundos que tarda una burbuja en abrirse desde su punto.
Bubble pops ⟶ La burbuja explota
Seconds a bubble takes to fold back into its point when it reaches the surface. ⟶ Segundos que tarda una burbuja en cerrarse en su punto al llegar a la superficie.
Bubble speed ⟶ Velocidad de las burbujas
How fast the bubbles rise (×). ⟶ Lo rápido que suben las burbujas (×).
Waves ⟶ Olas
How high the surface rolls, and how much it churns when it boils (×). ⟶ Cuánto se ondula la superficie, y cuánto se agita al hervir (×).
Wave speed ⟶ Velocidad de las olas
How quickly the surface rolls (×). ⟶ Lo deprisa que se ondula la superficie (×).
Steam ⟶ Vapor
Letters of steam a second at a full boil (hot water lets off a few wisps too). ⟶ Letras de vapor por segundo en pleno hervor (el agua caliente también suelta algunos hilos).
Steam lasts ⟶ Duración del vapor
Seconds a letter of steam lasts as it rises and fades. ⟶ Segundos que dura una letra de vapor mientras sube y se desvanece.
Stream & spill ⟶ Chorro y derrame
How the water leaves the faucet and runs over the rim. ⟶ Cómo sale el agua del grifo y cómo rebosa por el borde.
Stream speed ⟶ Velocidad del chorro
How fast the water falls with the tap fully open, where it runs as one column of text (× the tap's pour). ⟶ Lo rápido que cae el agua con el grifo abierto del todo, cuando sale como una columna de texto (× lo que vierte el grifo).
Spill speed ⟶ Velocidad del derrame
How fast water from a full pot runs over the rim before it falls (×). ⟶ Lo rápido que el agua de una olla llena pasa por el borde antes de caer (×).
World ⟶ Mundo
Things that apply to the whole kitchen. ⟶ Lo que vale para toda la cocina.
Gravity ⟶ Gravedad
Hand strength ⟶ Fuerza de la mano
How much one hand can hold up; each material multiplies it with its own Hand. ⟶ Cuánto puede sostener una mano; cada material la multiplica con su propia Mano.
Font size ⟶ Tamaño de letra
Letter size, px when the drawing is 900px tall (it scales with the screen). ⟶ Tamaño de las letras, px con el dibujo a 900px de alto (escala con la pantalla).
Line width ⟶ Grosor de línea
Parallax ⟶ Parallax
Dance ⟶ Baile
In the dark ⟶ A oscuras
In the dark EN ⟶ A oscuras EN
A sentence in white, left on the black page when the lights go out. It peels off. Empty: just black. ⟶ Una frase en blanco que queda en la página negra al apagarse la luz. Se despega. Vacía: solo negro.
The sentence in the dark in English (empty: the same text). ⟶ La frase a oscuras en inglés (vacía: el mismo texto).
Head tilt ⟶ Giro de las cabezas
How far each face tilts towards the cursor, or the finger (degrees; 0 = still). ⟶ Cuánto se inclina cada cara hacia el cursor, o el dedo (grados; 0 = quietas).
Texts ⟶ Textos
Every text in the kitchen, in Spanish and in English. ⟶ Todos los textos de la cocina, en español y en inglés.
Materials ⟶ Materiales
How each thing in the kitchen behaves when you handle it. ⟶ Cómo se comporta cada cosa de la cocina cuando la tocas.
Grab ⟶ Agarre
Hand ⟶ Mano
Mass ⟶ Masa
Weight ⟶ Peso
Bend ⟶ Doblez
Tear ⟶ Rasgado
Toughness ⟶ Aguante
Friction ⟶ Rozamiento
Flow ⟶ Fluidez
Slosh ⟶ Vaivén
Viscosity ⟶ Viscosidad
Drag ⟶ Arrastre
Evaporate ⟶ Evaporación
Clump ⟶ Grumo
Snap ⟶ Rotura
Stiffness ⟶ Rigidez
Cooked ⟶ Cocidos
Buoyancy ⟶ Flotación
How far from it a touch still grabs it (letters). Spaghetti: every strand within it comes along, a handful. ⟶ Desde qué distancia lo agarra un toque (letras). Espaguetis: vienen todos los que estén a esa distancia, un puñado.
How hard you can push or pull it while you hold it (× a hand; the pot takes both hands). ⟶ Con cuánta fuerza puedes empujarlo o tirar de él mientras lo sostienes (× una mano; la olla necesita las dos).
How heavy it is to move (spaghetti, packet, water: per letter / point; pot, plate: all of it, empty). ⟶ Lo que pesa al moverlo (espaguetis, paquete, agua: por letra / punto; olla, plato: entero, vacío).
How heavy it falls (× gravity). ⟶ Con cuánto peso cae (× gravedad).
How stiff it is, 0–1 (spaghetti: raw, 1 = a rigid rod; packet: how little the film stretches). ⟶ Lo rígido que es, 0–1 (espaguetis: crudos, 1 = una varilla rígida; paquete: lo poco que se estira el film).
How much cooked spaghetti resist bending, 0–1 (low = limp). ⟶ Cuánto se resisten a doblarse los espaguetis cocidos, 0–1 (bajo = blandos).
How much the film resists bending, 0–1 (low = a loose bag). ⟶ Cuánto se resiste el film a doblarse, 0–1 (bajo = una bolsa floja).
How much pull each stitch of the strip holds before it tears (× the full packet's weight). ⟶ Cuánto tirón aguanta cada puntada de la tira antes de rasgarse (× el peso del paquete lleno).
How long a row of stitches holds under too much pull before it tears (0 = at once; a harder pull tears faster). ⟶ Cuánto aguanta una fila de puntadas un tirón excesivo antes de rasgarse (0 = al instante; cuanto más fuerte el tirón, antes se rasga).
How much it grips what it touches, 0–1. ⟶ Cuánto se agarra a lo que toca, 0–1.
How much the water holds it up (1 = weightless in water). ⟶ Cuánto lo sostiene el agua (1 = no pesa en el agua).
How fast the water levels out and how quick its waves are. ⟶ Lo rápido que se nivela el agua y lo rápidas que son sus olas.
How long its waves keep going (closer to 1 = longer). ⟶ Cuánto duran sus olas (más cerca de 1 = más tiempo).
How thick it is: how fast bumps in the surface even out. ⟶ Lo espesa que es: lo rápido que se alisan los bultos de la superficie.
How much a thin layer drags on the pot's bottom (px). ⟶ Cuánto frena el fondo de la olla una capa fina de agua (px).
Letters of water that boil off as steam per second, at full boil. ⟶ Letras de agua que se van como vapor por segundo, en pleno hervor.
Most letters of water that hold together in one drop (they split when they hit something hard). ⟶ Máximo de letras de agua que van juntas en una gota (se separan al chocar con algo duro).
Knocks (clicks in quick succession on one spot) that snap a raw strand in two. ⟶ Golpes (clics seguidos en un mismo punto) que parten en dos un espagueti crudo.
How the spaghetti behaves. ⟶ Cómo se comportan los espaguetis.
How the packet behaves. ⟶ Cómo se comporta el paquete.
How the easy rip behaves. ⟶ Cómo se comporta el abre fácil.
How the water behaves. ⟶ Cómo se comporta el agua.
How the pot behaves. ⟶ Cómo se comporta la olla.
How the plate behaves. ⟶ Cómo se comporta el plato.
How the faucet behaves. ⟶ Cómo se comporta el grifo.
How the knob behaves. ⟶ Cómo se comporta el mando.
Sound ⟶ Sonido
Lettering ⟶ Letras
The letters the scene's drawing is written in: font, bold and ink. ⟶ Las letras con las que está escrito el dibujo de la escena: fuente, negrita y tinta.
Font of the scene's drawing: a font name, or a CSS stack like ui-monospace, Menlo, monospace. Empty = the page font. ⟶ Fuente del dibujo de la escena: el nombre de una fuente, o una lista CSS como ui-monospace, Menlo, monospace. Vacío = la fuente de la página.
Bold letters in the scene's drawing. ⟶ Letras en negrita en el dibujo de la escena.
Ink colour of the scene's drawing. ⟶ Color de la tinta del dibujo de la escena.
Page font ⟶ Fuente de la página
Bold ⟶ Negrita
Objects ⟶ Objetos
Where each object of the scene sits on each screen. Turn on the handles, then drag an object on the page. ⟶ Dónde está cada objeto de la escena en cada pantalla. Activa los tiradores y arrastra un objeto en la página.
Screen ⟶ Pantalla
Which screen you are placing: the scene keeps a place for each object on wide screens, upright phones and phones on their side. ⟶ Qué pantalla estás colocando: la escena guarda un sitio para cada objeto en pantallas anchas, móviles de pie y móviles tumbados.
This screen ⟶ Esta pantalla
Wide ⟶ Ancha
Phone ⟶ Móvil
Phone on its side ⟶ Móvil tumbado
Handles ⟶ Tiradores
Handles on the page: drag an object to move it, the corner to resize it, the dot above to turn it. Right-click to undo what you placed. The scene doesn't take the mouse while they're on. ⟶ Tiradores en la página: arrastra un objeto para moverlo, la esquina para cambiar su tamaño y el punto de arriba para girarlo. Clic derecho para deshacer lo que colocaste. Mientras están activos, la escena no recibe el ratón.
Select it on the page (turns the handles on). Right-click to undo what you placed. ⟶ Selecciónalo en la página (activa los tiradores). Clic derecho para deshacer lo que colocaste.
Placed by hand on this screen. ⟶ Colocado a mano en esta pantalla.
Show on this screen ⟶ Mostrar en esta pantalla
Hide on this screen ⟶ Ocultar en esta pantalla
Reset on this screen ⟶ Restablecer en esta pantalla
Reset on every screen ⟶ Restablecer en todas las pantallas
Back to where the scene had it on this screen. ⟶ Vuelve a donde lo tenía la escena en esta pantalla.
Forget every move, turn and resize of this object. ⟶ Olvida cada movimiento, giro y cambio de tamaño de este objeto.
Drag to resize it. Shift: width and height separately. ⟶ Arrastra para cambiar su tamaño. Mayús: ancho y alto por separado.
Drag to turn it. Shift: in steps of 15°. ⟶ Arrastra para girarlo. Mayús: de 15° en 15°.
Select ⟶ Seleccionar
Play ⟶ Probar
Click a paragraph or an object to pick it, and drag its handles to move it. ⟶ Haz clic en un párrafo o en un objeto para elegirlo, y arrastra sus tiradores para moverlo.
Use the scene as a reader would, with the editor still open: no handles or gizmos on the page. ⟶ Usa la escena como lo haría un lector, con el editor abierto: sin tiradores ni gizmos en la página.
Drag to move the toolbar. Let go near an edge of the window to dock it there. ⟶ Arrastra para mover la barra. Suéltala cerca de un borde de la ventana para pegarla ahí.
Step back to the previous saved state. ⟶ Volver al estado guardado anterior.
Step forward to the next saved state. ⟶ Avanzar al siguiente estado guardado.
Objects tab ⟶ Pestaña Objetos
Changed on this object. Right-click to go back to its own text. ⟶ Cambiado en este objeto. Clic derecho para volver a su propio texto.
What this object lets you change. Changes stay on this object; the object itself is untouched. ⟶ Lo que este objeto te deja cambiar. Los cambios se quedan en este objeto; el objeto original no se toca.
Nothing to change on this object yet. ⟶ Todavía no hay nada que cambiar en este objeto.
Back to the object’s own text ⟶ Volver al texto propio del objeto
Material ⟶ Material
How this part behaves when you handle it, on this object only. Right-click a number to go back to the material. ⟶ Cómo se comporta esta parte al manipularla, solo en este objeto. Clic derecho en un número para volver al material.
Back to the material’s value ⟶ Volver al valor del material
Back to the material ⟶ Volver al material
Forget every change made to this part’s material on this object. ⟶ Olvida todos los cambios hechos al material de esta parte en este objeto.
Place ⟶ Colocar
Place tool (the object library, in games) ⟶ Herramienta Colocar (la biblioteca de objetos, en juegos)
Open the library of objects; pick one and click the page to put it there. In games. ⟶ Abre la biblioteca de objetos; elige uno y haz clic en la página para ponerlo ahí. En juegos.
Pick it, then click the page where it should stand. ⟶ Elígelo y haz clic en la página donde debe quedar.
Objects you can put in this scene: the game’s own and the ones you saved. ⟶ Objetos que puedes poner en esta escena: los del juego y los que guardaste.
Library ⟶ Biblioteca
Close ⟶ Cerrar
Close the library (Esc). ⟶ Cierra la biblioteca (Esc).
In this game ⟶ En este juego
The objects this game is made of. A new one starts as the game has it. ⟶ Los objetos de los que está hecho este juego. Uno nuevo empieza tal como lo tiene el juego.
This game has no objects to place. ⟶ Este juego no tiene objetos que colocar.
Mine ⟶ Míos
Objects you saved: right-click an object on the page and choose Save as prefab. Right-click one here to rename or delete it. ⟶ Objetos que guardaste: clic derecho en un objeto de la página → Guardar como prefab. Clic derecho en uno de aquí para renombrarlo o borrarlo.
Nothing saved yet. Right-click an object on the page → Save as prefab. ⟶ Aún no has guardado nada. Clic derecho en un objeto de la página → Guardar como prefab.
Click the page to place it. Esc to stop. ⟶ Haz clic en la página para colocarlo. Esc para dejarlo.
Pick an object. ⟶ Elige un objeto.
Rename ⟶ Renombrar
Give it another name in your library. ⟶ Ponle otro nombre en tu biblioteca.
Delete from my library ⟶ Borrar de mi biblioteca
Objects already placed in scenes stay as they are. ⟶ Los que ya están colocados en escenas se quedan como están.
Its name in your library. Enter to keep it, Esc to cancel. ⟶ Su nombre en tu biblioteca. Intro para guardarlo, Esc para cancelar.
Saved in your library ⟶ Guardado en tu biblioteca
Your library is full: delete something from it first. ⟶ Tu biblioteca está llena: borra algo de ella primero.
Save as prefab ⟶ Guardar como prefab
Keep this object, as it is here (its texts and materials), in your library to place it again. ⟶ Guarda este objeto tal como está aquí (sus textos y materiales) en tu biblioteca para colocarlo otra vez.
Remove from the scene ⟶ Quitar de la escena
Take away this object you placed. ⟶ Quita este objeto que colocaste.
Edit prefab ⟶ Editar prefab
Open this object alone to draw its parts, pick their materials and write their texts (double-click it too). ⟶ Abre este objeto solo para dibujar sus partes, elegir sus materiales y escribir sus textos (también con doble clic).
Coming later: the game can’t make a second one of these yet. ⟶ Más adelante: el juego aún no sabe hacer otro de estos.
Show on the object ⟶ Mostrar en el objeto
Show this text on the object, so it can be changed there (Objects → the object) without opening the prefab. ⟶ Muestra este texto en el objeto, para cambiarlo ahí (Objetos → el objeto) sin abrir el prefab.
The text this part writes. One per line where it takes several. ⟶ El texto que escribe esta parte. Uno por línea donde lleva varios.
Back to the scene. The change goes to every object made from this prefab here (Esc). ⟶ Volver a la escena. El cambio llega a todos los objetos hechos con este prefab aquí (Esc).
Back to the scene ⟶ Volver a la escena
Prefab name ⟶ Nombre del prefab
The prefab’s name, as the library and the objects list show it. ⟶ El nombre del prefab, tal como lo muestran la biblioteca y la lista de objetos.
How many objects in this scene are made from this prefab: they all change. ⟶ Cuántos objetos de esta escena están hechos con este prefab: cambian todos.
object ⟶ objeto
objects ⟶ objetos
Close without keeping what you changed here. ⟶ Cierra sin guardar lo que cambiaste aquí.
Discard changes ⟶ Descartar cambios
Click a part to choose it. ⟶ Haz clic en una parte para elegirla.
Drag to draw a line on the chosen part (or on a new one). ⟶ Arrastra para dibujar una línea en la parte elegida (o en una nueva).
The parts this prefab is made of. ⟶ Las partes de las que está hecho este prefab.
Parts ⟶ Partes
Choose this part. Right-click to remove it. ⟶ Elige esta parte. Clic derecho para quitarla.
A new part with nothing in it yet: draw its shape with Draw. ⟶ Una parte nueva, aún vacía: dibuja su forma con Dibujar.
New part ⟶ Parte nueva
What this part is made of: how it grabs, weighs and grips. ⟶ De qué está hecha esta parte: cómo se agarra, cuánto pesa y cuánto agarra.
Pick the material this part is made of. ⟶ Elige el material del que está hecha esta parte.
Lines drawn on this part. ⟶ Líneas dibujadas en esta parte.
Remove every line of this part. ⟶ Quita todas las líneas de esta parte.
The texts this part writes. The eye shows a text on the object, so it can be changed there. ⟶ Los textos que escribe esta parte. El ojo muestra un texto en el objeto, para cambiarlo ahí.
This part is made of nothing in particular. ⟶ Esta parte no está hecha de nada en particular.
Remove this part ⟶ Quitar esta parte
Take this part out of the prefab (and whatever shows it on the object). ⟶ Saca esta parte del prefab (y lo que la muestra en el objeto).
Import a draw scene… ⟶ Importar una escena draw…
A scene.json from the draw editor, or one of its PNGs with the scene inside. It joins your objects as it is, to place in an object scene; its scripts are not run. You can also drop the file here. ⟶ Un scene.json del editor draw, o uno de sus PNG con la escena dentro. Se une a tus objetos tal cual, para colocarlo en una escena de objetos; sus scripts no se ejecutan. También puedes soltar el archivo aquí.
Imported ⟶ Importado
That image has no scene inside. ⟶ Esa imagen no lleva ninguna escena dentro.
That file is not a scene from the draw editor. ⟶ Ese archivo no es una escena del editor draw.
What the import left out or changed (in English, from the importer). ⟶ Lo que la importación dejó fuera o cambió (en inglés, del importador).
Forget the change made on this object. ⟶ Olvida el cambio hecho en este objeto.
One per line. ⟶ Uno por línea.
Reset ⟶ Restablecer
Text tab ⟶ Pestaña Texto
Scene: the page and its lettering, how paragraphs come in, the camera, and scene-wide mechanics. Where a new scene starts. ⟶ Escena: la página y sus letras, cómo entran los párrafos, la cámara y las mecánicas de toda la escena. Por aquí empieza una escena nueva.
Objects: what stands in a game scene, where it sits on each screen, and what each one says and is made of. ⟶ Objetos: lo que hay en una escena de juego, dónde está en cada pantalla, qué dice cada uno y de qué está hecho.
Text: the selected paragraph — its words, how it peels, its font, colour, illustration and modifiers. ⟶ Texto: el párrafo seleccionado — sus palabras, cómo se despega, su fuente, color, ilustración y modificadores.
What stands in the scene and where it sits on each screen. With the Select tool, drag an object on the page: the corner resizes it, the dot above turns it, right-click undoes what you placed. ⟶ Lo que hay en la escena y dónde está en cada pantalla. Con la herramienta Seleccionar, arrastra un objeto en la página: la esquina cambia su tamaño, el punto de arriba lo gira y el clic derecho deshace lo que colocaste.
Select tool ⟶ Herramienta Seleccionar
Play tool (use the scene as a reader) ⟶ Herramienta Probar (usar la escena como un lector)
Draw tool (ink lines on the page) ⟶ Herramienta Dibujar (líneas de tinta en la página)
Erase tool (remove drawn lines) ⟶ Herramienta Borrar (quitar líneas dibujadas)
Drag on the page to draw a line in ink. The lines are kept in Scene → Ink drawing. ⟶ Arrastra sobre la página para dibujar una línea de tinta. Las líneas se guardan en Escena → Dibujo a tinta.
Click a drawn line, or drag across lines, to remove them. ⟶ Haz clic en una línea dibujada, o arrastra por encima de varias, para quitarlas.
Ink drawing ⟶ Dibujo a tinta
Add ink drawing ⟶ Añadir dibujo a tinta
Draw lines on the page by hand, in the game scenes' ink style (black, uneven corners), in any scene. ⟶ Dibuja líneas a mano sobre la página, con la tinta de las escenas de juego (negra, con esquinas irregulares), en cualquier escena.
Lines drawn by hand on the page, in the game scenes' ink style (black, straight strokes between uneven corners). Draw: drag on the page; Erase: click a line, or drag across lines. ⟶ Líneas dibujadas a mano sobre la página, con la tinta de las escenas de juego (trazos rectos entre esquinas irregulares). Dibujar: arrastra sobre la página; Borrar: haz clic en una línea o arrastra por encima.
Draw: drag on the page to draw a line. Erase: click a line, or drag across lines, to remove them. ⟶ Dibujar: arrastra sobre la página para trazar una línea. Borrar: haz clic en una línea, o arrastra por encima de varias, para quitarlas.
Drag on the page to draw a line. ⟶ Arrastra sobre la página para trazar una línea.
Click a line on the page, or drag across lines, to remove them. ⟶ Haz clic en una línea de la página, o arrastra por encima de varias, para quitarlas.
Undo line ⟶ Deshacer línea
Remove the last line drawn ⟶ Quita la última línea dibujada
Remove the ink drawing from this scene ⟶ Quita el dibujo a tinta de esta escena
How many lines are drawn ⟶ Cuántas líneas hay dibujadas
Thickness, px when the drawing is 900 px tall (2.2 = the game scenes). ⟶ Grosor, en px cuando el dibujo mide 900 px de alto (2,2 = las escenas de juego).
How uneven the lines are (0 = smooth curves). ⟶ Lo irregulares que son las líneas (0 = curvas suaves).
Corner spacing ⟶ Separación de esquinas
How far apart the corners are (px at a 900-px drawing): smaller = more corners. ⟶ Distancia entre esquinas (px en un dibujo de 900 px): menos = más esquinas.
Colour ⟶ Color
Ink colour. Empty = the text colour of the scene. ⟶ Color de la tinta. Vacío = el color del texto de la escena.
The drawing sways a little against the cursor (px; 0 = still). ⟶ El dibujo se mece un poco con el cursor (px; 0 = quieto).
Where each object of the scene sits on each screen. With the Select tool, drag an object on the page: the corner resizes it, the dot above turns it, right-click undoes what you placed. ⟶ Dónde está cada objeto de la escena en cada pantalla. Con la herramienta Seleccionar, arrastra un objeto en la página: la esquina cambia su tamaño, el punto de arriba lo gira y el clic derecho deshace lo que colocaste.
Select it on the page (switches to the Select tool). Right-click to undo what you placed. ⟶ Selecciónalo en la página (pasa a la herramienta Seleccionar). Clic derecho para deshacer lo que colocaste.
+ Add to the scene… ⟶ + Añadir a la escena…
+ Add to this paragraph… ⟶ + Añadir a este párrafo…
Freeze: stop the physics while you edit (the letters stay where they are). ⟶ Congelar: para la física mientras editas (las letras se quedan donde están).
Auto update: a change that needs a restart (↻) restarts the piece by itself. ⟶ Actualizar solo: un cambio que necesita reinicio (↻) reinicia la pieza por sí solo.
Scene-wide mechanics: force fields, ties, tangles, ingrown lines, the tapeworm, the telephone mast… ⟶ Mecánicas de toda la escena: campos de fuerza, lazos, enredos, líneas encarnadas, la tenia, el poste de teléfono…
Everything this paragraph can have: peel points, seams, orbit, drain, illustration, shape, chat bubble, events… Picking one switches it on and takes you to its settings. ⟶ Todo lo que puede tener este párrafo: puntos de despegue, costuras, órbita, sumidero, ilustración, forma, globo de chat, eventos… Al elegir uno se activa y te lleva a sus ajustes.
Save translations to locales/es.js ⟶ Guardar las traducciones en locales/es.js
Add a new language file ⟶ Añadir un archivo de idioma nuevo
Set main language ⟶ Elegir el idioma principal
Changing this restarts the piece (with Auto update on) ⟶ Cambiar esto reinicia la pieza (con Actualizar solo activado)
The colour of the paragraph’s letters. ⟶ El color de las letras del párrafo.
The colours that Letters and Random pick from. Click one to change it. ⟶ Los colores entre los que eligen Letras y Aleatorio. Haz clic en uno para cambiarlo.
One colour for every letter of the paragraph. ⟶ Un color para todas las letras del párrafo.
A gradient across the paragraph, from one side to the other. ⟶ Un degradado a lo ancho del párrafo, de un lado al otro.
A gradient from the centre of the paragraph outwards. ⟶ Un degradado desde el centro del párrafo hacia fuera.
The palette’s colours one after another, letter by letter. ⟶ Los colores de la paleta uno tras otro, letra a letra.
Each letter takes a random colour from the palette. ⟶ Cada letra toma un color al azar de la paleta.
One colour, each letter shifted a little at random. ⟶ Un color, cada letra un poco desviada al azar.
Edit this tapeworm's text (the page shows it) ⟶ Editar el texto de esta tenia (la página la muestra)
One strand ⟶ Un hilo
Drawing ⟶ Dibujo
Reset shape ⟶ Restablecer la forma
Strand ⟶ Hilo
Strand EN ⟶ Hilo EN
Cord ⟶ Cordón
Cord EN ⟶ Cordón EN
Plucks ⟶ Pellizcos
Pluck at ⟶ Pellizco a
Close at ⟶ Cerca a
Pull at ⟶ Tirón a
Swallow ⟶ Tragar
Start sag ⟶ Comba al empezar
End sag ⟶ Comba al final
Gape ⟶ Abertura
Gape width ⟶ Ancho de la abertura
Tremble ⟶ Temblor
Tremble speed ⟶ Velocidad del temblor
Tremble time ⟶ Duración del temblor
When… ⟶ Cuando…
Strand plucked ⟶ Hilo pellizcado
They are close ⟶ Están cerca
Cord pulled ⟶ Cordón tirado
Two faces in profile share one strand of spaghetti that is a line of poetry. Pluck it like a guitar string to bring them closer; once they are close a pull-cord falls from the sky, and pulling it turns the lights out. ⟶ Dos caras de perfil comparten un espagueti que es un verso. Pellízcalo como una cuerda de guitarra para acercarlas; cuando están cerca cae del cielo un cordón, y al tirar de él se apaga la luz.
Back to the start: faces apart, no cord, lights on ⟶ Volver al principio: caras separadas, sin cordón, luz encendida
Remove One strand from this scene ⟶ Quitar Un hilo de esta escena
Shape: drag the points of the faces, the mouths and the ears on the page to redraw them. ⟶ Forma: arrastra en la página los puntos de las caras, las bocas y las orejas para redibujarlas.
Drag the points of the faces, the mouths and the ears on the page. Moving a mouth starts the strand again. ⟶ Arrastra en la página los puntos de las caras, las bocas y las orejas. Mover una boca empieza el hilo de nuevo.
Back to the faces of the original sketch ⟶ Volver a las caras del boceto original
The strand between their mouths: a line of poetry. If it is shorter than the gap, the faces start closer. ⟶ El hilo entre sus bocas: un verso. Si es más corto que la distancia, las caras empiezan más cerca.
The strand in English (empty: the same text). ⟶ El hilo en inglés (vacío: el mismo texto).
The pull-cord that falls from the sky once the faces are close; its knob hangs at the end. ⟶ El cordón que cae del cielo cuando las caras están cerca; su tirador cuelga al final.
The cord in English (empty: the same text). ⟶ El cordón en inglés (vacío: el mismo texto).
How many plucks bring the faces close. ⟶ Cuántos pellizcos acercan las caras.
How far (letters) to pull the strand aside before letting go counts as a pluck. ⟶ Cuánto (en letras) hay que apartar el hilo antes de soltarlo para que cuente como pellizco.
Mouth to mouth when they are close, px when the drawing is 900 px tall (96 ≈ an inch). ⟶ De boca a boca cuando están cerca, en px con el dibujo de 900 px de alto (96 ≈ una pulgada).
How hard (letters of stretch) to pull the cord to turn the lights out. ⟶ Con qué fuerza (letras de estiramiento) hay que tirar del cordón para apagar la luz.
How much of the strand they have swallowed by the end, both together (0–0.9). ⟶ Cuánto del hilo se han tragado al final, entre los dos (0–0,9).
How low the middle of the strand hangs at the start, px when the drawing is 900 px tall. They eat the rest. ⟶ Lo que cuelga el centro del hilo al empezar, en px con el dibujo de 900 px de alto. El resto se lo comen.
How low the middle of the strand hangs when they are close, px when the drawing is 900 px tall (0 = straight). ⟶ Lo que cuelga el centro del hilo cuando están cerca, en px con el dibujo de 900 px de alto (0 = recto).
How far the line parts (× the letter size), like the crack opening or lips swallowing. 0 = never. ⟶ Cuánto se separa la línea (× el tamaño de letra), como la grieta al abrirse o los labios al tragar. 0 = nunca.
How far along the lips the opening reaches (px when the drawing is 900 px tall). ⟶ Hasta dónde llega la abertura a lo largo de los labios (px con el dibujo de 900 px de alto).
How strongly it trembles when hit (0 = never). ⟶ Cuánto tiembla al golpearlo (0 = nunca).
Shivers per second. ⟶ Sacudidas por segundo.
Seconds until a tremble calms down. ⟶ Segundos hasta que un temblor se calma.
Letter size, px when the drawing is 900 px tall. ⟶ Tamaño de letra, en px con el dibujo de 900 px de alto.
Thickness of the lines of the faces, px when the drawing is 900 px tall. ⟶ Grosor de las líneas de las caras, en px con el dibujo de 900 px de alto.
How uneven the ink lines are (0 = smooth). ⟶ Lo irregulares que son las líneas de tinta (0 = lisas).
The page sways a little against the cursor (px; 0 = still). ⟶ La página se mece un poco contra el cursor (px; 0 = quieta).
The two faces drift against each other with the cursor's height: up, the left one sinks and the right one rises (px when the drawing is 900 px tall; 0 = still). Mouse only. ⟶ Las dos caras se mecen una contra otra con la altura del cursor: arriba, la izquierda baja y la derecha sube (px con el dibujo de 900 px de alto; 0 = quietas). Solo con ratón.
How heavy the letters are. ⟶ Lo que pesan las letras.
Bold letters. ⟶ Letras en negrita.
The twang and the light switch. ⟶ El tañido y el interruptor de la luz.
What happens at each moment of this scene: the same actions as paragraph events, plus the game sounds and finales. ⟶ Lo que pasa en cada momento de esta escena: las mismas acciones que los eventos de párrafo, más los sonidos y finales del juego.
Each time the strand is plucked. ⟶ Cada vez que se pellizca el hilo.
When the faces are close and the cord falls. ⟶ Cuando las caras están cerca y cae el cordón.
When the cord is pulled. With nothing set, the page goes black. ⟶ Cuando se tira del cordón. Sin nada elegido, la página se queda a oscuras.
Hill ⟶ Colina
Reset hill ⟶ Restablecer la colina
Text EN ⟶ Texto EN
Mast height ⟶ Altura del poste
Mast at least at ⟶ Poste como mínimo en
Sag ⟶ Comba
Rip at ⟶ Arranque a
Ring after ⟶ Suena tras
Line ripped ⟶ Línea arrancada
Phone rings ⟶ Suena el teléfono
Hill: drag the points of the hill on the page to redraw it. The mast stands on it again when you let go. ⟶ Colina: arrastra en la página los puntos de la colina para redibujarla. El poste vuelve a plantarse en ella al soltar.
Drag the points of the hill on the page. ⟶ Arrastra en la página los puntos de la colina.
Back to the original hill ⟶ Volver a la colina original
The poem: the telephone line, from the mast to the right edge of the page. The mast moves so the poem ends at the edge. ⟶ El poema: la línea de teléfono, del poste al borde derecho de la página. El poste se mueve para que el poema termine en el borde.
The poem in English (empty: the same text). ⟶ El poema en inglés (vacío: el mismo texto).
Thickness of the hill and the mast, px when the drawing is 900px tall. ⟶ Grosor de la colina y el poste, en px con el dibujo de 900 px de alto.
How tall the mast is (× the drawing's height). ⟶ Lo alto que es el poste (× la altura del dibujo).
The mast never stands further left than this (× the page width); a poem too long to fit runs off the edge. ⟶ El poste nunca queda más a la izquierda que esto (× el ancho de la página); un poema demasiado largo se sale por el borde.
How much longer the line is than straight (0 = taut). ⟶ Cuánto más larga es la línea que en recto (0 = tensa).
How hard you have to pull to rip it off the mast (letters of stretch). ⟶ Con qué fuerza hay que tirar para arrancarla del poste (letras de estiramiento).
Seconds of silence between the rip and the first ring. ⟶ Segundos de silencio entre el arranque y el primer timbre.
How many times the phone rings (0 = it never rings). ⟶ Cuántas veces suena el teléfono (0 = nunca suena).
The snap and the ring. ⟶ El chasquido y el timbre.
When the line is ripped off the mast. ⟶ Cuando la línea se arranca del poste.
When the phone starts ringing. ⟶ Cuando el teléfono empieza a sonar.
Curve ⟶ Curva
Hairs ⟶ Pelos
Anchor ⟶ Ancla
Next ⟶ Siguiente
Collapse after ⟶ Se derrumba tras
All out with ⟶ Toda fuera con
Hair size ⟶ Tamaño del pelo
Area height ⟶ Altura del área
Hole ⟶ Agujero
Hole width ⟶ Ancho del agujero
Grow to fit ⟶ Crecer para caber
Face left ⟶ Mirar a la izquierda
Tracking ⟶ Espaciado
Add plucked ⟶ Sumar lo arrancado
Pointy crack ⟶ Grieta en punta
Whip fail ⟶ Fallo de latigazo
Static after whip ⟶ Estática tras el latigazo
Scream sound ⟶ Sonido del grito
On collapse ⟶ Al derrumbarse
Along ⟶ A lo largo
Lean ⟶ Inclinación
Sink ⟶ Hundido
Curl ⟶ Rizo
Hair ⟶ Pelo
Hair plucked ⟶ Pelo arrancado
Last hair ⟶ Último pelo
Whip ⟶ Latigazo
Collapse ⟶ Derrumbe
Drag the line's points. Click the line to add a point; double-click a point to remove it. ⟶ Arrastra los puntos de la línea. Clic en la línea para añadir un punto; doble clic en un punto para quitarlo.
Slide hairs along the line. Click one to select it here. ⟶ Desliza los pelos a lo largo de la línea. Haz clic en uno para seleccionarlo aquí.
Click the line where the tapeworm should hang from. ⟶ Haz clic en la línea donde debe colgar la tenia.
This tapeworm's own text, hidden inside at first and let out a share per plucked hair. Can be empty: then the tapeworm is only what you pluck. ⟶ El texto propio de esta tenia, escondido dentro al principio y que sale a trozos con cada pelo arrancado. Puede estar vacío: entonces la tenia es solo lo que arrancas.
English version (shown when the page is in English). Empty = the main text. ⟶ Versión en inglés (se ve cuando la página está en inglés). Vacío = el texto principal.
How many hairs are still left when the tapeworm has slid all the way out (each pluck before that lets out an equal share). ⟶ Cuántos pelos quedan cuando la tenia ha salido del todo (cada arranque antes de eso saca una parte igual).
Font of the tapeworm and its hairs: a family name, or a CSS stack like ui-monospace, Menlo, monospace. Empty = the page font. ⟶ Fuente de la tenia y sus pelos: un nombre de familia o una lista CSS como ui-monospace, Menlo, monospace. Vacío = la fuente de la página.
Size of the tapeworm's letters (px, adapts to the screen). ⟶ Tamaño de las letras de la tenia (px, se adapta a la pantalla).
Hair letters relative to the tapeworm's (×). ⟶ Letras de los pelos respecto a las de la tenia (×).
Gravity on the letters (× PeelType letters). ⟶ Gravedad sobre las letras (× las letras de PeelType).
Height of the area in px. 0 = one screen. ⟶ Altura del área en px. 0 = una pantalla.
A hole in the floor under the crack: whatever falls over it drops in. ⟶ Un agujero en el suelo bajo la grieta: lo que cae encima se cuela dentro.
Width of the hole (× the page width). ⟶ Ancho del agujero (× el ancho de la página).
Make the area taller than the screen so the whole tapeworm hangs free (page scrolls). Off: one screen. ⟶ Hace el área más alta que la pantalla para que la tenia entera cuelgue libre (la página se desplaza). Apagado: una pantalla.
Bold letters for the tapeworm and the hairs. ⟶ Letras en negrita para la tenia y los pelos.
Mirror the tapeworm: its letters face left and it reads from the bottom up, so its text comes out of the crack in reading order. ⟶ Refleja la tenia: sus letras miran a la izquierda y se lee de abajo arriba, así su texto sale de la grieta en orden de lectura.
Letter spacing of the tapeworm and the hairs (× normal; lower = tighter). ⟶ Espaciado de letras de la tenia y los pelos (× normal; menos = más apretado).
Plucked words join the tapeworm at the crack (so it ends up a remix of everything you plucked). Off: plucking only lets more of its own text out. ⟶ Las palabras arrancadas se unen a la tenia en la grieta (así acaba siendo una mezcla de todo lo que arrancaste). Apagado: arrancar solo saca más de su propio texto.
The line comes to a sharp point where the tapeworm comes out (the highest point in the middle, or the control point at the anchor). ⟶ La línea termina en punta donde sale la tenia (el punto más alto del centro, o el punto de control en el ancla).
A slight cartoon wave along the line, in px (0 = smooth). ⟶ Una ligera onda de dibujo animado a lo largo de la línea, en px (0 = lisa).
How far along the line the crack opens (line samples). ⟶ Cuánto se abre la grieta a lo largo de la línea (muestras de línea).
How thick the butt line is, in px. ⟶ Lo gruesa que es la línea del trasero, en px.
Plucks, knocks and the collapse. ⟶ Arranques, golpes y el derrumbe.
Pull the tapeworm hard and let go: it whips the butt and a scream plays. ⟶ Tira fuerte de la tenia y suelta: azota el trasero y suena un grito.
After the whip: a second of static snow, and the poem starts over. ⟶ Tras el latigazo: un segundo de nieve estática, y el poema empieza de nuevo.
The sound file played after the whip (path from the page, e.g. sounds/tapeworm-grunt.mp3). ⟶ El archivo de sonido que suena tras el latigazo (ruta desde la página, p. ej. sounds/tapeworm-grunt.mp3).
What happens when everything comes down. ⟶ Lo que pasa cuando todo se viene abajo.
Where on the line it grows (0 = left end, 1 = right end). Or drag it with the Hairs tool. ⟶ Dónde crece en la línea (0 = extremo izquierdo, 1 = extremo derecho). O arrástralo con la herramienta Pelos.
Which side of the line it grows from. ⟶ De qué lado de la línea crece.
How far the hair leans away from standing straight out of the line, in degrees (−80…80). Empty = almost straight out. ⟶ Cuánto se inclina el pelo respecto a salir recto de la línea, en grados (−80…80). Vacío = casi recto.
Positive: how much of the hair starts past the line (0.5 = half), so its word crosses it. Negative: it sits that much away from the line, on the skin. ⟶ Positivo: cuánto del pelo empieza al otro lado de la línea (0,5 = la mitad), así su palabra la cruza. Negativo: queda así de lejos de la línea, sobre la piel.
A fixed direction on the page, in degrees (-90 = straight up, 0 = right, 90 = down), for hairs on the skin away from the line. Empty = straight out of the line (plus Lean). ⟶ Una dirección fija en la página, en grados (-90 = hacia arriba, 0 = derecha, 90 = abajo), para pelos sobre la piel lejos de la línea. Vacío = recto desde la línea (más Inclinación).
How much the hair bends along its length, in degrees (negative = the other way, 0 = straight). Empty = a little curl of its own. ⟶ Cuánto se curva el pelo a lo largo, en grados (negativo = hacia el otro lado, 0 = recto). Vacío = un pequeño rizo propio.
Each time a hair is plucked. ⟶ Cada vez que se arranca un pelo.
When the last hair is plucked. ⟶ Cuando se arranca el último pelo.
When a hard pull makes the tapeworm whip the butt. ⟶ Cuando un tirón fuerte hace que la tenia azote el trasero.
When the butt comes down. ⟶ Cuando el trasero se viene abajo.
Snap at ⟶ Rompe a
Open effort ⟶ Esfuerzo para abrir
Pain ⟶ Dolor
Pores ⟶ Poros
Pale ink ⟶ Tinta pálida
Black & white ⟶ Blanco y negro
Pore reach ⟶ Alcance del poro
Pore reach (touch) ⟶ Alcance del poro (táctil)
Red scratches ⟶ Arañazos rojos
Meaty pores ⟶ Poros carnosos
Camera ⟶ Cámara
Pan time ⟶ Tiempo de paneo
Endless ⟶ Sin fin
On complete ⟶ Al completar
Text pool ⟶ Reserva de texto
Pool EN ⟶ Reserva EN
Fuzz ⟶ Pelusa
Fuzz words ⟶ Palabras de pelusa
Fuzz EN ⟶ Pelusa EN
On clear ⟶ Al vaciar
Depth ⟶ Profundidad
Snags ⟶ Enganches
Hidden ⟶ Oculta
Pale ⟶ Pálida
Chain ⟶ Cadena
Twin ⟶ Gemela
Twin EN ⟶ Gemela EN
On extract ⟶ Al sacarla
Size of the letters (px, adapts to the screen). ⟶ Tamaño de las letras (px, se adapta a la pantalla).
Height of the buried area in px. 0 = one screen. ⟶ Altura del área enterrada en px. 0 = una pantalla.
How hard lines are to draw out (×). Higher = slower. ⟶ Lo que cuesta sacar las líneas (×). Más = más lento.
How much stretch a line takes before it snaps (×). ⟶ Cuánto estiramiento aguanta una línea antes de romperse (×).
How much rubbing opens a pore (×). ⟶ Cuánto frotar abre un poro (×).
How fast rubbing bare page makes it flinch (×). 0 = never. ⟶ Lo rápido que se estremece al frotar la página desnuda (×). 0 = nunca.
Gravity on pulled text (× PeelType letters). ⟶ Gravedad sobre el texto sacado (× las letras de PeelType).
Density of the page’s pores. 0 = none. ⟶ Densidad de los poros de la página. 0 = ninguno.
Colour of the lines. Empty = the scene’s text colour. ⟶ Color de las líneas. Vacío = el color del texto de la escena.
Colour of pale lines. ⟶ Color de las líneas pálidas.
Font family. Empty = the scene’s font. ⟶ Familia de fuente. Vacío = la fuente de la escena.
Scratches and dust in ink instead of red. ⟶ Arañazos y polvo en tinta en vez de rojo.
How far from a pore you can rub it open or grab its line (×). ⟶ Desde qué distancia de un poro puedes abrirlo frotando o agarrar su línea (×).
Extra reach on touch screens, on top of Pore reach (×). ⟶ Alcance extra en pantallas táctiles, además del Alcance del poro (×).
Scratch lines keep their red, even in black & white. ⟶ Los arañazos conservan su rojo, incluso en blanco y negro.
Pores keep their red (even in black & white) and are a little bigger and stronger, so they read better. ⟶ Los poros conservan su rojo (incluso en blanco y negro) y son algo más grandes y marcados, para que se lean mejor.
Scraping, sliding, strain and pop sounds. ⟶ Sonidos de raspado, deslizamiento, tensión y chasquido.
Where the next set of lines is. right/left/down/up: the rounds lie side by side across a wider page, and when one is cleared the view pans to the next. none: the next round grows in where you are. ⟶ Dónde está la siguiente tanda de líneas. right/left/down/up: las rondas están una junto a otra en una página más grande, y al vaciar una la vista se desplaza a la siguiente. none: la siguiente ronda crece donde estás.
Seconds the camera takes to glide to the next set. ⟶ Segundos que tarda la cámara en deslizarse a la siguiente tanda.
After the last round (or for rounds with no lines), keep growing random lines from the text pool. ⟶ Tras la última ronda (o en rondas sin líneas), seguir creando líneas al azar de la reserva de texto.
What happens when the last round is cleared. ⟶ Lo que pasa al vaciar la última ronda.
One line per row. Endless mode grows random lines from these. ⟶ Una línea por fila. El modo sin fin crea líneas al azar con estas.
English text pool, one line per row. Empty = the main pool. ⟶ Reserva de texto en inglés, una línea por fila. Vacío = la reserva principal.
Short words already standing out of pores (pinch and pluck). ⟶ Palabras cortas que ya asoman de los poros (pellizca y arranca).
Words for the fuzz, separated by spaces. ⟶ Palabras para la pelusa, separadas por espacios.
English fuzz words. Empty = the main ones. ⟶ Palabras de pelusa en inglés. Vacío = las principales.
yes no so… ⟶ sí no ya…
Where this round lies, in screens across (camera mode only). Empty = next along the camera direction. ⟶ Dónde está esta ronda, en pantallas a lo ancho (solo con cámara). Vacío = la siguiente en la dirección de la cámara.
Where this round lies, in screens down (camera mode only). Empty = next along the camera direction. ⟶ Dónde está esta ronda, en pantallas hacia abajo (solo con cámara). Vacío = la siguiente en la dirección de la cámara.
What happens when this round’s lines are all out. ⟶ Lo que pasa cuando todas las líneas de esta ronda están fuera.
buried text… ⟶ texto enterrado…
arc: a gentle curve · wave: curly · hook: curls at the root · pin: doubles back on itself · loop: crosses itself once · knot: tangled · coil: a spiral · giant: a big deep spiral · spring: a run of curls, twisting on itself · eight: twisted into a figure eight · fold: zig-zags back and forth · bridge: a curve of text already out, going in through two pores close together — pull the curve and it comes out of both sides ⟶ arc: una curva suave · wave: rizada · hook: se riza en la raíz · pin: vuelve sobre sí misma · loop: se cruza una vez · knot: enredada · coil: una espiral · giant: una espiral grande y honda · spring: una serie de rizos que se retuercen · eight: retorcida en forma de ocho · fold: va y viene en zigzag · bridge: una curva de texto ya fuera que entra por dos poros cercanos; tira de la curva y sale por los dos lados
How deep it lies (0–1): deeper = more rubbing to open, slower and heavier to pull, fainter. Empty = random for its shape. ⟶ A qué profundidad está (0–1): más honda = más frotar para abrir, más lenta y pesada de sacar, más tenue. Vacío = al azar según su forma.
Gaps between words where it catches; a firm tug gets it through. ⟶ Huecos entre palabras donde se engancha; un tirón firme la hace pasar.
Fraction of the text that runs deeper than you can see (0–0.9): longer than it looks. ⟶ Parte del texto que sigue más hondo de lo que se ve (0–0,9): más larga de lo que parece.
Pale ink, like a white hair. ⟶ Tinta pálida, como una cana.
Pulling it out drags the tips of nearby buried lines out too. ⟶ Al sacarla arrastra también las puntas de las líneas enterradas cercanas.
English version of the text (used when the page is in English). Empty = the main text. ⟶ Versión en inglés del texto (se usa cuando la página está en inglés). Vacío = el texto principal.
A second line joined to the root of this one: as you pull, it follows the first out. ⟶ Una segunda línea unida a la raíz de esta: al tirar, sale detrás de la primera.
English version of the twin. ⟶ Versión en inglés de la gemela.
Centre across the page (0–1). Empty = placed automatically. Drag it with Move lines. ⟶ Centro a lo ancho de la página (0–1). Vacío = colocada automáticamente. Arrástrala con Mover líneas.
Centre down the buried area (0–1). Empty = automatic. ⟶ Centro a lo alto del área enterrada (0–1). Vacío = automático.
Direction it grows from the tip (degrees). Empty = random. With Move lines, drag the numbered tip to turn it. ⟶ Dirección en que crece desde la punta (grados). Vacío = al azar. Con Mover líneas, arrastra la punta numerada para girarla.
What happens when this line comes out whole. ⟶ Lo que pasa cuando esta línea sale entera.
How many hairs must be plucked before everything comes down (with several tapeworms, the plucks are split evenly between them). Empty = all of them (# here). ⟶ Cuántos pelos hay que arrancar antes de que todo se venga abajo (con varias tenias, los arranques se reparten por igual). Vacío = todos (# aquí).
Wind ⟶ Viento
Blows loose letters one way, over the whole page or inside an area. ⟶ Sopla las letras sueltas hacia un lado, en toda la página o dentro de un área.
Magnet ⟶ Imán
Pulls (or pushes) loose letters toward a point you can drag on the page. ⟶ Atrae (o empuja) las letras sueltas hacia un punto que puedes arrastrar en la página.
Cursor repel ⟶ Repeler el cursor
Loose letters get out of the way of the pointer. ⟶ Las letras sueltas se apartan del puntero.
Ties & knots ⟶ Lazos y nudos
Knot ⟶ Nudo
Two lines tied together; the reader pulls them apart to undo the knot. ⟶ Dos líneas atadas; quien lee tira de ellas para deshacer el nudo.
Cable ⟶ Cable
A cable joining two lines, to loosen until it lets go. ⟶ Un cable que une dos líneas, para aflojar hasta que se suelte.
Bow ⟶ Lazo
A bow tying two lines; pull an end to undo it. ⟶ Un lazo que ata dos líneas; tira de un extremo para deshacerlo.
Tangle ⟶ Enredo
Loose strands knotted together; slip or fidget the knot to free them. ⟶ Hebras sueltas anudadas; desliza o trastea el nudo para liberarlas.
Lines buried under the page: rub a pore open, then pull them out slowly. ⟶ Líneas enterradas bajo la página: frota un poro para abrirlo y sácalas despacio.
A line with a tapeworm of text inside; pluck its hairs to let it out. ⟶ Una línea con una tenia de texto dentro; arráncale los pelos para que salga.
A mast whose telephone line is the poem; rip it off and a phone rings. ⟶ Un poste cuya línea de teléfono es el poema; arráncala y suena un teléfono.
Two faces share one strand of text: pluck it to bring them closer, then pull the cord. ⟶ Dos caras comparten un hilo de texto: pellízcalo para acercarlas y luego tira del cordón.
Draw lines on the page by hand, in the game scenes' ink style. ⟶ Dibuja líneas a mano en la página, con la tinta de las escenas de juego.
Floor hole ⟶ Agujero en el suelo
A dark hole in the floor: loose letters that fall over it drop through and are gone. ⟶ Un agujero oscuro en el suelo: las letras sueltas que caen encima se cuelan y desaparecen.
The page sways a little against the cursor, for depth. ⟶ La página se mece un poco contra el cursor, para dar profundidad.
Add to the scene… type to filter ⟶ Añadir a la escena… escribe para filtrar
Add to this paragraph… type to filter ⟶ Añadir a este párrafo… escribe para filtrar
Peeling ⟶ Despegue
Another place this paragraph starts peeling from, going left. ⟶ Otro sitio desde el que este párrafo empieza a despegarse, hacia la izquierda.
Another place this paragraph starts peeling from, going right. ⟶ Otro sitio desde el que este párrafo empieza a despegarse, hacia la derecha.
The strip stops at a letter until you pull hard enough to rip past it. ⟶ La tira se detiene en una letra hasta que tiras lo bastante fuerte para pasarla.
Every letter is loose from the start; popping one makes the ones above fall. ⟶ Todas las letras están sueltas desde el principio; al sacar una, caen las de encima.
Big gaps in the peeled strip slowly close up. ⟶ Los huecos grandes de la tira despegada se cierran poco a poco.
Once the paragraph is peeled, its letters fade away. ⟶ Cuando el párrafo está despegado, sus letras se desvanecen.
Movement ⟶ Movimiento
Loose letters circle around a centre (drag its handle on the page). ⟶ Las letras sueltas giran alrededor de un centro (arrastra su asa en la página).
Loose letters float up, swaying a little. ⟶ Las letras sueltas flotan hacia arriba, meciéndose un poco.
Loose letters slide sideways but are pulled back to their line. ⟶ Las letras sueltas se deslizan de lado pero vuelven a su línea.
The text comes out of a plughole like a strand of hair. ⟶ El texto sale de un desagüe como un pelo.
Shape & pictures ⟶ Forma e imágenes
A picture or a peelable line drawing under the paragraph. ⟶ Una imagen o un dibujo de líneas despegable bajo el párrafo.
The letters fill a circle, heart, star… instead of lines. ⟶ Las letras llenan un círculo, un corazón, una estrella… en vez de líneas.
The text follows a curve you draw, or a ring. ⟶ El texto sigue una curva que dibujas, o un anillo.
The paragraph becomes a chat message, bubble and ticks included. ⟶ El párrafo se vuelve un mensaje de chat, con globo y marcas incluidos.
Story ⟶ Historia
When something happens here (a word peeled, the paragraph done…), do something: sound, colour, reveal… ⟶ Cuando pasa algo aquí (una palabra despegada, el párrafo terminado…), hacer algo: sonido, color, mostrar…
A button shows up after a while (to go on, or to choose). ⟶ Aparece un botón al cabo de un rato (para seguir o para elegir).
The paragraph is invisible until an event reveals it. ⟶ El párrafo es invisible hasta que un evento lo muestra.
An arrow points at where to start pulling. ⟶ Una flecha señala dónde empezar a tirar.
Line effects ⟶ Efectos de línea
Add line effects ⟶ Añadir efectos de línea
Add one strand ⟶ Añadir un hilo
Add floor hole ⟶ Añadir agujero en el suelo
Add parallax ⟶ Añadir parallax
The paragraph's line drawing (illustration or chat bubble) trembles as its lines come loose and opens around the tear while you pull. ⟶ El dibujo de líneas del párrafo (ilustración o globo de chat) tiembla cuando se sueltan sus líneas y se abre alrededor del desgarro mientras tiras.
The paragraph's line drawing (illustration or chat bubble) trembles each time a bit of a line comes loose, and opens around the tear while you pull. ⟶ El dibujo de líneas del párrafo (ilustración o globo de chat) tiembla cada vez que se suelta un trozo de línea, y se abre alrededor del desgarro mientras tiras.
Two faces sharing one strand of spaghetti that is a line of poetry. Pluck it like a guitar string to bring them closer; then a cord falls, and pulling it turns the lights out. ⟶ Dos caras que comparten un espagueti que es un verso. Pellízcalo como una cuerda de guitarra para acercarlas; luego cae un cordón, y al tirar de él se apaga la luz.
Across ⟶ Posición
Amount ⟶ Cantidad
Remove the floor hole from this scene ⟶ Quitar el agujero del suelo de esta escena
How wide the hole is (× the drawing width). ⟶ Lo ancho que es el agujero (× el ancho del dibujo).
Where it sits across the page (0 = left, 1 = right). ⟶ Dónde está a lo ancho de la página (0 = izquierda, 1 = derecha).
Its colour. ⟶ Su color.
The page sways a little against the cursor, for depth (mouse only). ⟶ La página se mece un poco contra el cursor, para dar profundidad (solo con ratón).
Remove the parallax from this scene ⟶ Quitar el parallax de esta escena
How far the page sways against the cursor (px). ⟶ Cuánto se mece la página contra el cursor (px).
Apply gradient preset: Warm pulse ⟶ Aplicar el degradado guardado: Warm pulse
Apply gradient preset: Leaf shadow ⟶ Aplicar el degradado guardado: Leaf shadow
Apply gradient preset: Bruise ⟶ Aplicar el degradado guardado: Bruise
Apply gradient preset: Paper ash ⟶ Aplicar el degradado guardado: Paper ash
heart ⟶ corazón
laugh ⟶ risa
wow ⟶ asombro
sad ⟶ tristeza
smile ⟶ sonrisa
star ⟶ estrella
nothing ⟶ nada
play a sound ⟶ un sonido
lights out (page goes black) ⟶ apagar la luz (la página se queda a oscuras)
lights back on ⟶ encender la luz
static snow ⟶ nieve estática
shake the page ⟶ sacudir la página
go to the next scene ⟶ ir a la escena siguiente
reveal a paragraph ⟶ mostrar un párrafo
hide a paragraph ⟶ ocultar un párrafo
page colour ⟶ color de la página
set a flag ⟶ activar una marca
twang, snap, ring… or sounds/file.mp3 ⟶ twang, snap, ring… o sounds/archivo.mp3
seconds (1) ⟶ segundos (1)
strength (1) ⟶ fuerza (1)
scene key (empty: next in its group) ⟶ clave de la escena (vacío: la siguiente de su grupo)
paragraph id ⟶ id del párrafo
flag name ⟶ nombre de la marca
parts without collision, or in collision sets, are approximate ⟶ las piezas sin colisión, o en grupos de colisión, son aproximadas
heavy: # moving parts, it can slow the page down ⟶ pesado: # piezas móviles, puede ralentizar la página
Object scene ⟶ Escena de objetos
Add object scene ⟶ Añadir escena de objetos
A page for solid objects with joints, motors and controls. Empty until you open a scene file or place objects on it. ⟶ Una página para objetos sólidos con articulaciones, motores y mandos. Vacía hasta que abres un archivo de escena o colocas objetos en ella.
A page for solid objects with joints, motors and controls. Empty until you open a scene file from the draw editor (its scene.json, or one of its pictures) or place objects on it. ⟶ Una página para objetos sólidos con articulaciones, motores y mandos. Vacía hasta que abres un archivo de escena del editor draw (su scene.json o una de sus imágenes) o colocas objetos en ella.
A page for solid objects with joints, motors and controls; scene files from the draw editor open in it. ⟶ Una página para objetos sólidos con articulaciones, motores y mandos; en ella se abren los archivos de escena del editor draw.
Put every object back where it starts ⟶ Devuelve cada objeto a donde empieza
Remove the object scene from this scene ⟶ Quita la escena de objetos de esta escena
Scene file ⟶ Archivo de escena
The scene file this page plays: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside). You can also drop the file anywhere on the page. ⟶ El archivo de escena que reproduce esta página: un scene.json del editor draw, o una de sus imágenes (un PNG con la escena dentro). También puedes soltar el archivo en cualquier parte de la página.
Open a file ⟶ Abrir un archivo
Choose a scene file from this computer: a scene.json from the draw editor, or one of its pictures (a PNG with the scene inside). ⟶ Elige un archivo de escena de este ordenador: un scene.json del editor draw, o una de sus imágenes (un PNG con la escena dentro).
Close the file and go back to an empty page ⟶ Cierra el archivo y vuelve a una página vacía
Empty page ⟶ Página vacía
Page with parts ⟶ Página con piezas
On this computer ⟶ En este ordenador
Scene files kept beside the page on this computer. They are not part of the published site. ⟶ Archivos de escena guardados junto a la página en este ordenador. No forman parte del sitio publicado.
Look ⟶ Aspecto
Original: the file’s own colours, fills and background. Ink: the page’s ink, each shape as one line. ⟶ Original: los colores, rellenos y fondo del propio archivo. Tinta: la tinta de la página, cada forma como una sola línea.
Original ⟶ Original
Thickness of the lines in the Ink look, px when the drawing is 900 px tall. ⟶ Grosor de las líneas en el aspecto Tinta, en px cuando el dibujo mide 900 px de alto.
The sounds the scene file carries (hits, loops). ⟶ Los sonidos que trae el archivo de escena (golpes, bucles).
That file has no scene inside. ⟶ Ese archivo no lleva una escena dentro.
This file is not in this browser. Open it again: the changes made to it are kept. ⟶ Este archivo no está en este navegador. Ábrelo otra vez: los cambios hechos en él se conservan.
This file holds scripts: code written by whoever made it. If you run them, that code can do anything this page can do, including reading and changing everything this site keeps in this browser, and sending it elsewhere. Run them only if you trust the file. ⟶ Este archivo lleva scripts: código escrito por quien lo hizo. Si los ejecutas, ese código puede hacer todo lo que puede hacer esta página, incluido leer y cambiar todo lo que este sitio guarda en este navegador, y enviarlo a otra parte. Ejecútalos solo si te fías del archivo.
Run them ⟶ Ejecutarlos
Not now ⟶ Ahora no
Last time these scripts did not finish starting, so they were turned off. ⟶ La última vez estos scripts no terminaron de arrancar, así que se desactivaron.
This file has scripts. They are running. ⟶ Este archivo tiene scripts. Se están ejecutando.
This file has scripts. They are not running. ⟶ Este archivo tiene scripts. No se están ejecutando.
This file has scripts. They could not be run. ⟶ Este archivo tiene scripts. No se han podido ejecutar.
Run scripts ⟶ Ejecutar scripts
Stop scripts ⟶ Detener scripts
Restarts the scene without the file’s code, and forgets that you allowed it. ⟶ Reinicia la escena sin el código del archivo y olvida que lo permitiste.
Asks you, then runs the code that comes inside this file and restarts the scene with it. ⟶ Te pregunta y, si aceptas, ejecuta el código que viene dentro de este archivo y reinicia la escena con él.
Save a copy ⟶ Guardar una copia
Downloads the page’s own scene as a file (copies of scenes placed on it are not included). ⟶ Descarga la escena propia de la página como archivo (las copias de escenas colocadas en ella no van incluidas).
Scene file (scene.json) ⟶ Archivo de escena (scene.json)
Downloads the page’s own scene, with your changes, as a scene.json the draw editor reads. ⟶ Descarga la escena propia de la página, con tus cambios, como un scene.json que lee el editor draw.
Picture with the scene inside (PNG) ⟶ Imagen con la escena dentro (PNG)
Downloads a picture of the scene as it is now, which can be opened again as the scene itself. ⟶ Descarga una imagen de la escena tal como está ahora, que se puede volver a abrir como la propia escena.
Nothing to save yet ⟶ Todavía no hay nada que guardar
The copy could not be saved. ⟶ No se ha podido guardar la copia.
A sound of this scene is not in this browser. Add it again, then save. ⟶ Un sonido de esta escena no está en este navegador. Añádelo otra vez y vuelve a guardar.
Zipper ⟶ Cremallera
Add zipper ⟶ Añadir cremallera
Two lines of poetry zipped together so neither can be read. Pull the slider up and they part, showing a text underneath; then pull the lines off. ⟶ Dos versos cerrados con cremallera, uno sobre otro, para que no se lea ninguno. Sube el cursor y se separan, dejando ver un texto debajo; luego arranca los versos.
Two lines of poetry zipped together so neither can be read. Pull the slider up and they part, showing a text underneath; with the zip open, the lines can be pulled off. ⟶ Dos versos cerrados con cremallera, uno sobre otro, para que no se lea ninguno. Sube el cursor y se separan, dejando ver un texto debajo; con la cremallera abierta, los versos se pueden arrancar.
Two lines of poetry zipped together: pull the slider up to part them and see the text underneath. ⟶ Dos versos cerrados con cremallera: sube el cursor para separarlos y ver el texto de debajo.
Zip it closed again, with both lines back in place ⟶ Cerrar otra vez la cremallera, con los dos versos en su sitio
Remove the zipper from this scene ⟶ Quitar la cremallera de esta escena
Left line ⟶ Verso izquierdo
Left line EN ⟶ Verso izquierdo EN
Right line ⟶ Verso derecho
Right line EN ⟶ Verso derecho EN
Underneath ⟶ Debajo
Underneath EN ⟶ Debajo EN
Opening ⟶ Apertura
Glide ⟶ Inercia
Swing ⟶ Balanceo
How far the slider runs on when you throw it up or down (0 = it stops at once, 1 = it hardly slows). ⟶ Hasta dónde sigue el cursor cuando lo lanzas arriba o abajo (0 = se para al instante, 1 = casi no frena).
How far the slider can tilt when you pull it sideways or it knocks against an end (degrees; 0 = never). ⟶ Cuánto se inclina el cursor al tirar de él de lado o al chocar con un extremo (grados; 0 = nunca).
Slider speed ⟶ Velocidad del cursor
The line that opens to the left. It works best about as long as the right one: the shorter one is spaced out to match. ⟶ El verso que se abre a la izquierda. Funciona mejor si mide más o menos como el derecho: el más corto se espacia para igualarlo.
The left line in English (empty: the same text). ⟶ El verso izquierdo en inglés (vacío: el mismo texto).
The line that opens to the right. ⟶ El verso que se abre a la derecha.
The right line in English (empty: the same text). ⟶ El verso derecho en inglés (vacío: el mismo texto).
The text hidden behind the zip, seen only through the opening. Its letters get smaller if it is long. Empty: nothing. ⟶ El texto escondido tras la cremallera, que solo se ve por la abertura. Si es largo, la letra se hace más pequeña. Vacío: nada.
The hidden text in English (empty: the same text). ⟶ El texto escondido en inglés (vacío: el mismo texto).
How far each line opens to its side (degrees). ⟶ Cuánto se abre cada verso hacia su lado (grados).
How closely the slider follows the hand (1 = at once; lower is stiffer). ⟶ Con qué rapidez sigue el cursor a la mano (1 = al instante; menos es más duro).
How far (letters) you pull before the next letter comes off. ⟶ Cuánto (letras) hay que tirar para que se suelte la siguiente letra.
Thickness of the slider, px when the drawing is 900 px tall. ⟶ Grosor del cursor, px cuando el dibujo mide 900 px de alto.
The teeth of the zip and the ticks of the letters. ⟶ Los dientes de la cremallera y los chasquidos de las letras.
Zip open ⟶ Cremallera abierta
When the slider reaches the top. ⟶ Cuando el cursor llega arriba.
Line off ⟶ Verso fuera
Each time a whole line comes off. ⟶ Cada vez que se suelta un verso entero.
Both lines off ⟶ Los dos versos fuera
When both lines are off and only the hidden text is left. ⟶ Cuando los dos versos están fuera y solo queda el texto escondido.
Staircase ⟶ Escalera
A staircase with pictures hung on its wall, each made of lines of poetry under a nail. Peel a line off the wall and something comes tumbling down the stairs; the baggage stays where it lands. ⟶ Una escalera con cuadros colgados en la pared, cada uno hecho de versos bajo un clavo. Despega un verso de la pared y algo baja rodando por la escalera; el equipaje se queda donde cae.
Pictures made of lines of poetry on a staircase wall: peel a line off and baggage tumbles down. ⟶ Cuadros hechos de versos en la pared de una escalera: despega un verso y cae equipaje rodando.
Add staircase ⟶ Añadir escalera
A staircase with pictures on its wall, each made of lines of poetry. Peel a line off and something comes tumbling down the stairs. ⟶ Una escalera con cuadros en la pared, cada uno hecho de versos. Despega un verso y algo baja rodando por la escalera.
Hang the pictures back on the wall and clear the baggage away ⟶ Volver a colgar los cuadros y retirar el equipaje
Remove the staircase from this scene ⟶ Quitar la escalera de esta escena
A picture on the wall: each row of its text hangs as one line under the nail. ⟶ Un cuadro en la pared: cada renglón de su texto cuelga como un verso bajo el clavo.
Picture 1 ⟶ Cuadro 1
Picture 2 ⟶ Cuadro 2
Picture 3 ⟶ Cuadro 3
Picture 4 ⟶ Cuadro 4
Picture 5 ⟶ Cuadro 5
Picture 6 ⟶ Cuadro 6
Picture 7 ⟶ Cuadro 7
Picture 8 ⟶ Cuadro 8
Take this picture (and its nail) off the wall ⟶ Quitar este cuadro (y su clavo) de la pared
The lines of this picture, one per row: each row hangs side by side under the nail and peels off on its own. ⟶ Los versos de este cuadro, uno por renglón: cada renglón cuelga junto a los demás bajo el clavo y se despega por separado.
The lines of this picture in English, one per row (empty: the same text). ⟶ Los versos de este cuadro en inglés, uno por renglón (vacío: el mismo texto).
Nail at ⟶ Clavo en
Where its nail is on the wall: across and down, in the sketch's own px (the drawing is 1150 wide, 1147 tall). The lines hang under it. ⟶ Dónde está su clavo en la pared: a lo ancho y a lo alto, en px del boceto (el dibujo mide 1150 de ancho y 1147 de alto). Los versos cuelgan debajo.
Add picture ⟶ Añadir cuadro
Hang one more picture on the wall, with its own nail ⟶ Colgar otro cuadro en la pared, con su clavo
Baggage ⟶ Equipaje
What comes down the stairs, in this order, round and round: suitcase, box, sack, briefcase, trunk, hatbox, backpack, duffel. ⟶ Lo que baja por la escalera, en este orden, una y otra vez: suitcase (maleta), box (caja), sack (saco), briefcase (maletín), trunk (baúl), hatbox (sombrerera), backpack (mochila), duffel (petate).
Baggage size ⟶ Tamaño del equipaje
How big the baggage is (1 = as it fits the sketch's steps). ⟶ Cómo de grande es el equipaje (1 = a la medida de los escalones del boceto).
Baggage weight ⟶ Peso del equipaje
How heavy the baggage is (1 = a suitcase weighs 30 and the trunk 55; a letter 0.25). ⟶ Cuánto pesa el equipaje (1 = una maleta pesa 30 y el baúl 55; una letra 0,25).
Grip ⟶ Agarre
How much the baggage grips the steps, the floor and each other (0 = ice; more and it gets stuck on the stairs). ⟶ Cuánto se agarra el equipaje a los escalones, al suelo y entre sí (0 = hielo; con más se queda atascado en la escalera).
Air ⟶ Aire
How much of its speed the baggage keeps each tick (1 = nothing slows it; lower and it floats down and stops on the steps). ⟶ Cuánta velocidad conserva el equipaje en cada paso (1 = nada lo frena; con menos baja flotando y se para en los escalones).
Push ⟶ Empujón
How fast the baggage comes in sideways (px a tick when the drawing is 900 px tall). ⟶ Con qué velocidad lateral entra el equipaje (px por paso cuando el dibujo mide 900 px de alto).
Falls after ⟶ Cae tras
Seconds between a line coming off the wall and the baggage coming in. ⟶ Segundos entre que un verso se despega de la pared y entra el equipaje.
Peel at ⟶ Despega a
How far (letters) past the loose part you pull before the next letter comes off the wall. ⟶ Cuánto (en letras) hay que tirar más allá de la parte suelta para que se despegue la siguiente letra.
Peel speed ⟶ Velocidad de despegue
The most letters that come off the wall in a second, however hard you pull. ⟶ El máximo de letras que se despegan de la pared en un segundo, por fuerte que tires.
How much the hand can lift (a suitcase weighs 30, the trunk 55): heavier than this it only drags. ⟶ Cuánto puede levantar la mano (una maleta pesa 30, el baúl 55): lo que pese más solo se arrastra.
Thickness of the staircase and the baggage, px when the drawing is 900 px tall. ⟶ Grosor de la escalera y del equipaje, en px cuando el dibujo mide 900 px de alto.
Nail size ⟶ Tamaño del clavo
How wide the nails are (× the line width; 0 = no nails). ⟶ Cómo de anchos son los clavos (× el grosor de línea; 0 = sin clavos).
The ticks of a line peeling and the knocks of the baggage on the steps. ⟶ Los chasquidos de un verso al despegarse y los golpes del equipaje en los escalones.
Line peeled ⟶ Verso despegado
Each time a whole line comes off the wall. ⟶ Cada vez que un verso entero se despega de la pared.
Baggage falls ⟶ Cae equipaje
Each time a piece of baggage comes in at the top of the stairs. ⟶ Cada vez que una pieza de equipaje entra por lo alto de la escalera.
Wall bare ⟶ Pared vacía
When the last line comes off the wall. ⟶ Cuando se despega el último verso de la pared.
Add… ⟶ Añadir…
The part selected. Its name in the file: ⟶ La pieza seleccionada. Su nombre en el archivo:
Delete this part from the scene. ⟶ Elimina esta pieza de la escena.
Forget every change made to this part and use what the file says. ⟶ Olvida todos los cambios de esta pieza y usa lo que dice el archivo.
Back to the file’s own ⟶ Volver a lo del archivo
Remove this from the part. ⟶ Quita esto de la pieza.
It cannot be removed while these need it: ⟶ No se puede quitar mientras lo necesiten:
This part comes from a script in the file. Not editable here. ⟶ Esto viene de un guion del archivo. No se puede editar aquí.
Give this part something new. What it needs comes with it; greyed ones need a shape first. ⟶ Dale a esta pieza algo nuevo. Lo que necesita viene con ello; lo atenuado pide antes una forma.
Select a part to see what it is made of. ⟶ Selecciona una pieza para ver de qué está hecha.
new ⟶ nuevo
edited ⟶ editado
missing ⟶ falta
Show or hide the values that are seldom needed. ⟶ Muestra u oculta los valores que casi nunca hacen falta.
More ⟶ Más
Click a part on the page to choose it. ⟶ Haz clic en una pieza de la página para elegirla.
Pick ⟶ Elegir
Take it out of this list. ⟶ Sácalo de esta lista.
It only stays once it names the parts it joins. ⟶ Solo se conserva cuando indica qué piezas une.
Remove this item from the list. ⟶ Quita este elemento de la lista.
Add an item to the list. ⟶ Añade un elemento a la lista.
A pin holds two parts at most. ⟶ Un pasador sujeta como mucho dos piezas.
Item ⟶ Elemento
Part ⟶ Pieza
Drive ⟶ Mando
Stop ⟶ Parada
Value ⟶ Valor
set ⟶ fijar
Write this value in the file; unticked, it is left out. ⟶ Escribe este valor en el archivo; sin marcar, se omite.
How solid the colour is, from 0 to 1. ⟶ La solidez del color, de 0 a 1.
Drag them on the page. ⟶ Arrástralas en la página.
Not editable here. ⟶ No se puede editar aquí.
# corners ⟶ # esquinas
1 corner ⟶ 1 esquina
# values ⟶ # valores
1 value ⟶ 1 valor
x ⟶ x
y ⟶ y
Which scene you are editing: this page’s own, or one placed on it. ⟶ Qué escena estás editando: la propia de la página o una colocada en ella.
This page ⟶ Esta página
Choose something to place on the page. ⟶ Elige algo para colocarlo en la página.
Click the page to place: ⟶ Haz clic en la página para colocar:
Stop placing. ⟶ Deja de colocar.
Select this part. Shift-click to select several. ⟶ Selecciona esta pieza. Con Mayús y clic seleccionas varias.
All parts ⟶ Todas las piezas
No parts yet. ⟶ Todavía no hay piezas.
How hard things fall, in m/s² — Earth is 9.81 and zero is off ⟶ Con qué fuerza caen las cosas, en m/s²: en la Tierra es 9,81 y con cero no hay gravedad
Joints and ropes ⟶ Articulaciones y cuerdas
A round solid. Click the page to place it. ⟶ Un sólido redondo. Haz clic en la página para colocarlo.
A rectangle. Click the page to place it. ⟶ Un rectángulo. Haz clic en la página para colocarlo.
A bar with round ends. Click the page to place it. ⟶ Una barra con los extremos redondos. Haz clic en la página para colocarla.
A solid with corners of your own. Click the page to place it. ⟶ Un sólido con las esquinas que quieras. Haz clic en la página para colocarlo.
A run of straight segments, such as a floor or a wall. Click the page to place it. ⟶ Una serie de tramos rectos, como un suelo o una pared. Haz clic en la página para colocarla.
A place with nothing on it yet. Click the page to place it. ⟶ Un lugar que aún no tiene nada. Haz clic en la página para colocarlo.
Holds two parts together at one spot. Click the page where they meet. ⟶ Sujeta dos piezas en un mismo sitio. Haz clic en la página donde se juntan.
Keeps two parts at a distance. Click the parts on the page. ⟶ Mantiene dos piezas a una distancia. Haz clic en las piezas de la página.
A rope that bends and hangs. Click the page to place it. ⟶ Una cuerda que se dobla y cuelga. Haz clic en la página para colocarla.
Shapes ⟶ Formas
Bodies ⟶ Cuerpos
Joints ⟶ Articulaciones
Drives ⟶ Motores
Input and controls ⟶ Entrada y mandos
Forces ⟶ Fuerzas
Sensors ⟶ Sensores
Structure ⟶ Estructura
Transforms ⟶ Posición
Transform ⟶ Colocación
Box ⟶ Caja
Capsule ⟶ Cápsula
Polygon ⟶ Polígono
Collision ⟶ Colisión
Collision group ⟶ Grupo de colisión
Collision set ⟶ Conjunto de colisión
Boundary ⟶ Límite
Dynamic body ⟶ Cuerpo móvil
Rope ⟶ Cuerda
World friction ⟶ Rozamiento con el suelo
Pin joint ⟶ Pasador
Joint ⟶ Articulación
Link ⟶ Barra
Point on line ⟶ Punto sobre línea
Deformable ⟶ Deformable
Motor ⟶ Motor
Motor pin ⟶ Pasador con motor
Link drive ⟶ Motor de barra
Link friction ⟶ Freno de barra
Lerp to target ⟶ Acercarse a un objetivo
Copy position ⟶ Copiar posición
Follow ⟶ Seguir
Input mapping ⟶ Asignación de entrada
On press ⟶ Al pulsar
Draggable ⟶ Se puede arrastrar
Follows mouse ⟶ Sigue al ratón
Avoids pointer ⟶ Esquiva el puntero
Instantiator ⟶ Generador de copias
Force source ⟶ Fuente de fuerza
Force on press ⟶ Fuerza al pulsar
Sensor ⟶ Sensor
Graphic ⟶ Gráfico
Filled ⟶ Relleno
Rope line ⟶ Trazo de la cuerda
Sound player ⟶ Reproductor de sonido
Collision sound ⟶ Sonido al chocar
Group ⟶ Grupo
Instance ⟶ Copia
Viewport ⟶ Encuadre
Nested demo ⟶ Prueba anidada
pos ⟶ posición
Where it is, in metres; y points up. ⟶ Dónde está, en metros; la y apunta hacia arriba.
rotation ⟶ giro
How far it is turned, in degrees ⟶ Cuánto está girado, en grados
scale ⟶ escala
How big it is — 1 is as drawn ⟶ Su tamaño: con 1 es como se dibujó
radius ⟶ radio
The disc's radius, in metres ⟶ El radio del disco, en metros
offset ⟶ desplazamiento
Where the disc sits on this object, in its own frame ⟶ Dónde queda el disco en este objeto, en sus propios ejes
How wide the box is, in metres, across the shape's own +x ⟶ El ancho de la caja, en metros, a lo largo del eje +x de la forma
How tall the box is, in metres, across the shape's own +y ⟶ El alto de la caja, en metros, a lo largo del eje +y de la forma
Where the box sits on this object, in its own frame ⟶ Dónde queda la caja en este objeto, en sus propios ejes
How far the box is turned inside this object, in degrees ⟶ Cuánto está girada la caja dentro del objeto, en grados
length ⟶ longitud
The segment's length, in metres; the caps stand a radius beyond each end ⟶ La longitud del tramo, en metros; las puntas sobresalen un radio por cada extremo
How far the segment is swept, in metres ⟶ El grosor alrededor del tramo, en metros
Where the capsule sits on this object, in its own frame ⟶ Dónde queda la cápsula en este objeto, en sus propios ejes
How far the capsule is turned inside this object, in degrees ⟶ Cuánto está girada la cápsula dentro del objeto, en grados
points ⟶ puntos
The corners, in order, measured from the position ⟶ Las esquinas, en orden, medidas desde la posición
starts ⟶ comienzos
Where each outline after the first starts ⟶ Dónde empieza cada contorno después del primero
The corners, in order, measured from the position — from the origin with none ⟶ Las esquinas, en orden, medidas desde la posición; desde el origen si no la hay
closed ⟶ cerrada
Whether the last point joins the first ⟶ Si el último punto se une con el primero
How thick the run of segments is, in metres ⟶ El grosor de la serie de tramos, en metros
friction ⟶ rozamiento
0 is ice; a slope holds while tan θ ≤ this ⟶ 0 es hielo; en una pendiente se sujeta mientras tan θ ≤ este valor
bounce ⟶ rebote
0 lands dead; 1 comes back as fast as it arrived ⟶ Con 0 cae muerto; con 1 vuelve tan rápido como llegó
softness ⟶ blandura
0 is rigid; 1 gives everything the shape has — half of it under its own weight, more under load ⟶ Con 0 es rígida; con 1 cede todo lo que puede: la mitad por su propio peso y más con carga
layers ⟶ capas
Which layers this shape is on — two shapes touch where their layers overlap ⟶ En qué capas está esta forma: dos formas se tocan cuando comparten capa
collision group ⟶ grupo de colisión
The sets this object passes through the rest of — it collides with everything else ⟶ Los conjuntos cuyos demás miembros atraviesa; choca con todo lo demás
Let things run into this shape — off, it is still drawn, still weighs what it weighs and still swings where it swings ⟶ Deja que las cosas choquen con esta forma; si la quitas, se sigue dibujando, pesa lo mismo y se balancea igual
name ⟶ nombre
What this set is called, which is what the row on an object shows ⟶ Cómo se llama este conjunto, que es lo que se ve en la fila de cada objeto
Things collide with the inside of the frame, so what plays cannot leave it ⟶ Las cosas chocan con el interior del encuadre, así que nada en juego puede salirse
bottom ⟶ abajo
Whether the bottom of the frame stops things ⟶ Si el borde de abajo del encuadre detiene las cosas
top ⟶ arriba
Whether the top of the frame stops things ⟶ Si el borde de arriba del encuadre detiene las cosas
Whether the left of the frame stops things ⟶ Si el borde izquierdo del encuadre detiene las cosas
Whether the right of the frame stops things ⟶ Si el borde derecho del encuadre detiene las cosas
lock position ⟶ fijar posición
Hold it where it is — a step takes it nowhere, though it may still turn ⟶ Lo mantiene donde está: no se desplaza, aunque sí puede girar
lock rotation ⟶ fijar giro
Stop it turning — a disc then slides instead of rolling ⟶ Impide que gire: un disco resbala en vez de rodar
auto mass ⟶ masa automática
Weigh the collider's area rather than using the mass below ⟶ Pesa según el área de la forma en lugar de usar la masa de abajo
mass ⟶ masa
How much it weighs, used when the mass is not worked out from the shape. ⟶ Cuánto pesa; se usa cuando la masa no se calcula a partir de la forma.
drag ⟶ freno del aire
0 coasts forever; larger stops it sooner ⟶ Con 0 sigue sin parar; cuanto mayor, antes se detiene
angular drag ⟶ freno del giro
0 spins forever; larger settles it sooner ⟶ Con 0 gira sin parar; cuanto mayor, antes se calma
The corners the rope runs through, in order, measured from the position ⟶ Las esquinas por las que pasa la cuerda, en orden, medidas desde la posición
segment ⟶ tramo
How long each capsule is cut to, in metres — the run takes a whole number of them ⟶ La longitud de cada tramo, en metros: el recorrido lleva un número entero de ellos
How thick the rope is, in metres ⟶ El grosor de la cuerda, en metros
The give in the joint between two segments; 0 is a rope that cannot stretch ⟶ La holgura de la unión entre dos tramos; con 0 la cuerda no se estira
damping ⟶ amortiguación
How that give settles: 1 is critical ⟶ Cómo se calma esa holgura: 1 es el valor crítico
stiff ⟶ rígida
Whether the rope springs back at all; off is the free end of the bend slider ⟶ Si la cuerda recupera la forma; desactivado es el extremo libre del control de doblez
bend softness ⟶ blandura al doblar
How hard it springs back once it is stiff; 0 is a rope that cannot bend at all ⟶ Con qué fuerza recupera la forma cuando es rígida; con 0 la cuerda no se dobla
bend damping ⟶ amortiguación del doblez
How that spring settles: 1 is critical ⟶ Cómo se calma ese muelle: 1 es el valor crítico
bends back to ⟶ vuelve a
Where a stiff rope wants to be: the run you drew, or straight ⟶ La forma que busca una cuerda rígida: el recorrido que dibujaste o la línea recta
the shape it was drawn in ⟶ la forma en que se dibujó
a straight line ⟶ una línea recta
self collide ⟶ choca consigo misma
Whether the rope collides with itself, so it can pile and knot ⟶ Si la cuerda choca consigo misma, para que pueda amontonarse y anudarse
0 coasts forever; larger stops each segment sooner ⟶ Con 0 sigue sin parar; cuanto mayor, antes se detiene cada tramo
0 spins forever; larger settles each segment's turning sooner ⟶ Con 0 gira sin parar; cuanto mayor, antes se calma el giro de cada tramo
Play only: rest it on a rough floor, so a shove slides it and it stops rather than coasting ⟶ Solo al jugar: lo apoya en un suelo áspero, así un empujón lo desliza y se para en vez de seguir
sliding ⟶ deslizamiento
The force it takes to get this moving, in N ⟶ La fuerza necesaria para moverlo, en N
turning ⟶ giro sobre el suelo
The torque it takes to get this turning, in N·m ⟶ El par necesario para hacerlo girar, en N·m
The parts held together here ⟶ Las piezas que se sujetan aquí
body ⟶ cuerpo
A part the joint holds — the world, where it names none ⟶ Una pieza que sujeta la articulación; el mundo si no indica ninguna
at ⟶ en
Where the joint is on it, in that part's own frame — in the world's, for the world ⟶ Dónde está la articulación en la pieza, en sus ejes; en los del mundo si es el mundo
along the rope ⟶ a lo largo de la cuerda
How far along the rope this member holds it, 0 at one end and 1 at the other ⟶ En qué punto de la cuerda la sujeta: 0 en un extremo y 1 en el otro
angle ⟶ ángulo
Which way the joint points out of it, in its own frame — in the world's, for the world — the zero every range about it is measured from ⟶ Hacia dónde apunta la articulación desde la pieza, en sus ejes (en los del mundo si es el mundo): el cero desde el que se miden los márgenes
Play behaviour: the parts held exactly together → drifting off each other ⟶ Al jugar: las piezas sujetas con exactitud → separándose entre sí
How the parts settle back together: 0 springs past the pin, 1 arrives without overshooting ⟶ Cómo vuelven a juntarse las piezas: con 0 rebotan más allá del pasador; con 1 llegan sin pasarse
one way ⟶ en un solo sentido
Play only: the second part is held to the first and the first feels none of it — a decoration carried by a rig without loading it ⟶ Solo al jugar: la segunda pieza va sujeta a la primera sin que esta lo note, como un adorno que no le pesa
turn friction ⟶ rozamiento al girar
Play only: the torque it takes to turn the parts against each other, in N·m ⟶ Solo al jugar: el par necesario para girar una pieza contra otra, en N·m
slide friction ⟶ rozamiento al separarse
Play only: the force it takes to pull the parts apart where the joint gives, in N ⟶ Solo al jugar: la fuerza necesaria para separar las piezas donde la articulación cede, en N
The part at the first end of the link. ⟶ La pieza del primer extremo de la barra.
The part at the other end of the link. ⟶ La pieza del otro extremo de la barra.
a ⟶ a
b ⟶ b
p ⟶ p
t ⟶ t
a at ⟶ punto en a
Where the first end is attached on its part, in metres. ⟶ Dónde se sujeta el primer extremo en su pieza, en metros.
b at ⟶ punto en b
Where the other end is attached on its part, in metres. ⟶ Dónde se sujeta el otro extremo en su pieza, en metros.
How long the link is, in metres. ⟶ La longitud de la barra, en metros.
Play behaviour at the ends of the range: rigid rod → loose spring ⟶ Al jugar, en los extremos del margen: varilla rígida → muelle suelto
How the give in the link settles. ⟶ Cómo se calma la holgura de la barra.
mode ⟶ modo
The edit mode of the link: "authored" or "dynamic". ⟶ El modo de edición de la barra: «authored» (fijado) o «dynamic» (dinámico).
use min ⟶ usar mínimo
Whether the link has a shortest length. ⟶ Si la barra tiene una longitud mínima.
min ⟶ mínimo
The shortest the link may get, in metres. ⟶ Lo más corta que puede quedar la barra, en metros.
use max ⟶ usar máximo
Whether the link has a longest length. ⟶ Si la barra tiene una longitud máxima.
max ⟶ máximo
The longest the link may get, in metres. ⟶ Lo más larga que puede quedar la barra, en metros.
The part at the corner of the angle. ⟶ La pieza del vértice del ángulo.
The part at the end of the first arm. ⟶ La pieza del final del primer lado.
The part at the end of the other arm. ⟶ La pieza del final del otro lado.
limit ⟶ limitar
Whether the angle is held inside a range. ⟶ Si el ángulo se mantiene dentro de un margen.
The smallest angle allowed, in degrees. ⟶ El ángulo más pequeño permitido, en grados.
The largest angle allowed, in degrees. ⟶ El ángulo más grande permitido, en grados.
The edit mode of the angle: "authored" or "dynamic". ⟶ El modo de edición del ángulo: «authored» (fijado) o «dynamic» (dinámico).
Play behaviour at the limit: hard stop → springy ⟶ Al jugar, en el límite: tope seco → elástico
How the angle settles at its limit. ⟶ Cómo se calma el ángulo en su límite.
The point that stays on the line. ⟶ El punto que se queda sobre la línea.
The part where the line starts. ⟶ La pieza donde empieza la línea.
The part where the line ends. ⟶ La pieza donde acaba la línea.
Where on the line the point sits: 0 is the start, 1 is the end. ⟶ En qué punto de la línea está: 0 es el principio y 1 el final.
Whether there is a lowest place on the line. ⟶ Si hay un punto mínimo en la línea.
t min ⟶ t mínima
The lowest place on the line the point may reach. ⟶ Lo más atrás de la línea que puede llegar el punto.
Whether there is a highest place on the line. ⟶ Si hay un punto máximo en la línea.
t max ⟶ t máxima
The highest place on the line the point may reach. ⟶ Lo más adelante de la línea que puede llegar el punto.
Hold the bend inside the range below ⟶ Mantiene el doblez dentro del margen de abajo
How far it may bend one way, in degrees ⟶ Cuánto se puede doblar hacia un lado, en grados
And the other ⟶ Y hacia el otro
Added to both ends of the range, in degrees — what a driver moves to swing the bend without changing its width ⟶ Se suma a los dos extremos del margen, en grados: es lo que mueve un mando para balancear el doblez sin cambiar su amplitud
edit mode ⟶ modo de edición
While editing: dynamic — the range follows the bend · authored — the numbers are yours, and the pose tool holds the bend to them ⟶ Al editar: dinámico, el margen sigue al doblez · fijado, los números son tuyos y la herramienta de postura los respeta
dynamic ⟶ dinámico
authored ⟶ fijado
Play behaviour at the ends of the bend: hard stop → springy ⟶ Al jugar, en los extremos del doblez: tope seco → elástico
How the bend settles at a limit: 0 bounces off it, 1 stops without overshooting ⟶ Cómo se calma el doblez en un límite: con 0 rebota; con 1 se para sin pasarse
anchors ⟶ anclajes
What holds this drawing, and bends it ⟶ Lo que sujeta este dibujo y lo dobla
id ⟶ identificador
The name of this anchor. ⟶ El nombre de este anclaje.
rest ⟶ reposo
Where this anchor attaches on the picture ⟶ Dónde se sujeta este anclaje en el dibujo
target ⟶ objetivo
Where it pulls to, when it is held by nothing ⟶ Hacia dónde tira cuando nada lo sujeta
point id ⟶ pieza que sujeta
The entity this anchor is held by — nothing means it stays where it was put ⟶ La pieza que sujeta este anclaje; si no hay ninguna, se queda donde se puso
Which end of the connection holds it ⟶ Qué extremo de la unión lo sujeta
speed ⟶ velocidad
How fast it turns the parts against the reference, in degrees a second — 360 is one turn a second, and a minus sign is the other way ⟶ A qué velocidad gira las piezas respecto a la de referencia, en grados por segundo: 360 es una vuelta por segundo y con el signo menos gira al revés
Play only: turn the parts this pin holds against the first of them, a turn a second to start with ⟶ Solo al jugar: gira las piezas que sujeta este pasador respecto a la primera, de entrada una vuelta por segundo
torque ⟶ par
How hard it may push to get there: strains and stalls → simply at the speed ⟶ Cuánto puede empujar para lograrlo: se esfuerza y se atasca → va sin más a la velocidad
Play only: drive this connection's ends apart at a rate, a fifth of a metre a second to start with ⟶ Solo al jugar: separa los extremos de esta unión a un ritmo, de entrada un quinto de metro por segundo
How fast it drives the ends apart, in metres a second — a minus sign pulls them together ⟶ A qué velocidad separa los extremos, en metros por segundo; con el signo menos los junta
force ⟶ fuerza
Play only: make this connection hard to lengthen or shorten, whatever is pulling on it ⟶ Solo al jugar: cuesta alargar o acortar esta unión, tire lo que tire de ella
The force it takes to lengthen or shorten it, in N ⟶ La fuerza necesaria para alargarla o acortarla, en N
The entity to ease towards ⟶ La pieza a la que se va acercando
amount ⟶ cantidad
How much of the gap it closes each frame: 0 never moves, 1 arrives at once ⟶ Qué parte de la distancia recorre en cada fotograma: con 0 no se mueve y con 1 llega de golpe
from ⟶ desde
Where to copy from — wire this to another entity's position ⟶ De dónde copiar: conéctalo a la posición de otra pieza
Added to what was copied, so the two need not sit on top of each other ⟶ Se suma a lo copiado, para que las dos no tengan que quedar una encima de otra
Play only: the frame springs to a point on a body, so a run follows a character or a car through the world ⟶ Solo al jugar: el encuadre va como con un muelle hacia un punto de un cuerpo, para seguir a un personaje o un coche por el mundo
The body to follow — drag the frame's cross onto one to pick it, and the point on it ⟶ El cuerpo que se sigue: arrastra la cruz del encuadre sobre uno para elegirlo, y el punto en él
point on target ⟶ punto en el objetivo
Where on that body the frame follows, in the body's own frame — so it turns and scales with the body ⟶ Qué punto del cuerpo sigue el encuadre, en los ejes del cuerpo: gira y cambia de tamaño con él
point in frame ⟶ punto en el encuadre
Where in the frame that point sits, across the rectangle: 0.5, 0.5 is the middle and 0, 0 the bottom left corner ⟶ Dónde queda ese punto dentro del rectángulo: 0,5 y 0,5 es el centro; 0 y 0, la esquina inferior izquierda
frequency ⟶ frecuencia
How fast the frame catches up, in wobbles a second — 0 is the spring off ⟶ Lo rápido que alcanza el encuadre, en oscilaciones por segundo; con 0 no hay muelle
1 arrives without overshooting, 0 wobbles forever, above 1 is slower ⟶ Con 1 llega sin pasarse, con 0 oscila sin parar y por encima de 1 va más lento
The values that pressing changes, one per row. ⟶ Los valores que cambian al pulsar, uno por fila.
drives ⟶ mandos
source ⟶ origen
The object whose shape has to be pressed — nothing means any press anywhere ⟶ El objeto cuya forma hay que pulsar; si no hay ninguno, vale pulsar en cualquier sitio
component ⟶ componente
Which component on this object it drives ⟶ Qué componente de este objeto acciona
prop ⟶ propiedad
And which of that component's values ⟶ Y cuál de los valores de ese componente
off ⟶ sin pulsar
What it holds while nothing is pressed ⟶ Lo que vale mientras no se pulsa nada
on ⟶ al pulsar
And while something is ⟶ Y mientras se pulsa
Where it sits while nothing is pressed ⟶ Dónde está mientras no se pulsa nada
to ⟶ hasta
invert ⟶ invertir
Off while something is pressed, rather than on ⟶ Se apaga al pulsar, en lugar de encenderse
travel ⟶ recorrido
move — it travels at the speed below · jump — it is there at once ⟶ mover: avanza a la velocidad de abajo · saltar: llega de golpe
jump ⟶ saltar
How fast it travels, in units a second — zero leaves it where it stands ⟶ Lo rápido que avanza, en unidades por segundo; con cero se queda donde está
hold facing ⟶ mantener orientación
Hold the facing it was picked up at, with a spring — off, a grab leaves the turn alone ⟶ Mantiene con un muelle la orientación que tenía al cogerlo; desactivado, al agarrarlo no se toca el giro
facing softness ⟶ blandura de la orientación
How much the held facing gives — 0 holds it exactly, 1 barely holds it at all ⟶ Cuánto cede la orientación: con 0 se mantiene exacta y con 1 casi nada
facing damping ⟶ amortiguación de la orientación
How the held facing settles: 0 wobbles about it, 1 comes back without overshooting ⟶ Cómo se calma la orientación: con 0 oscila a su alrededor y con 1 vuelve sin pasarse
Pick this up by hand while the scene plays ⟶ Se puede coger con la mano mientras la escena está en marcha
This can be pressed — drag from its dot to say what that works ⟶ Se puede pulsar: arrastra desde su punto para decir qué acciona
Play only: this point goes wherever the cursor is ⟶ Solo al jugar: este punto va donde esté el cursor
Play only: this backs away from any pointer that comes near it ⟶ Solo al jugar: se aparta de cualquier puntero que se acerque
How close a pointer comes before it pushes, in metres — 0 is off ⟶ A qué distancia del puntero empieza a apartarse, en metros; con 0 está desactivado
center ⟶ centro
Where the circle sits on this object, in its own frame ⟶ Dónde queda el círculo en este objeto, en sus propios ejes
Play only: something wired to this puts a copy of a scene into the world here ⟶ Solo al jugar: algo conectado a esto pone aquí una copia de una escena
scene ⟶ escena
Which scene a copy is made of ⟶ De qué escena se hace la copia
Where the copy lands, measured from this object and turned with it ⟶ Dónde aparece la copia, medido desde este objeto y girando con él
What fires it — drag a wire here from a button's dot ⟶ Lo que lo dispara: arrastra hasta aquí un cable desde el punto de un botón
What starts the run over — drag a wire here from a sensor's or a button's dot ⟶ Lo que vuelve a empezar la partida: arrastra hasta aquí un cable desde el punto de un sensor o de un botón
Play only: push while a finger is held on this — one gravity of lift to start with ⟶ Solo al jugar: empuja mientras un dedo lo mantiene pulsado; de entrada, una gravedad hacia arriba
The push added every tick this is held, in gravity's units — +y is up, so lift is positive ⟶ El empujón que se suma en cada paso mientras se mantiene pulsado, en unidades de gravedad: +y es hacia arriba, así que elevar es positivo
What the push lands on — nothing means this object itself ⟶ Sobre qué cae el empujón; si no hay nada, sobre este mismo objeto
What has to be pressed — nothing means this object's own shape, or any press at all when it has none ⟶ Qué hay que pulsar; si no se indica, la forma de este objeto, o cualquier sitio si no tiene
The body this pushes — drag the arrow's tail onto one to pick it, and the point on it ⟶ El cuerpo al que empuja: arrastra la cola de la flecha sobre uno para elegirlo, y el punto en él
Where the push acts: on the body it is aimed at, from where its mass is and in the body's own axes — or a place in the world while it is aimed at nothing ⟶ Dónde actúa el empujón: en el cuerpo al que apunta, desde su centro de masa y en sus ejes; o en un lugar del mundo si no apunta a nada
The same push added every tick, in gravity's units — +y is up, so lift is positive ⟶ El mismo empujón sumado en cada paso, en unidades de gravedad: +y es hacia arriba, así que elevar es positivo
space ⟶ ejes
Which axes the push is read in: the world's, or the target's own, which turns with it ⟶ En qué ejes se lee el empujón: los del mundo o los del objetivo, que giran con él
Local ⟶ Propios
Notice what stands in this shape — drag from its dot to say what that works ⟶ Detecta lo que hay dentro de esta forma: arrastra desde su punto para decir qué acciona
watches ⟶ vigila
Which layers this sensor watches — it notices a shape whose layers overlap it ⟶ Qué capas vigila este sensor: detecta las formas que comparten alguna
order ⟶ orden
Which drawings go on top: a higher number is drawn later. ⟶ Qué dibujos quedan encima: el número más alto se dibuja después.
visible ⟶ visible
Draw this — off, it is still here and still does everything else it does ⟶ Dibújalo; si lo desactivas, sigue ahí y hace todo lo demás igual
opacity ⟶ opacidad
How solid it is — 0 fades it away without hiding it ⟶ Su solidez: con 0 se desvanece sin ocultarse
tint ⟶ tinte
Multiplied into everything this draws — white leaves it alone ⟶ Tiñe todo lo que dibuja; con blanco queda igual
asset ⟶ recurso
Which drawing of this file it shows. ⟶ Qué dibujo de este archivo muestra.
color ⟶ color
What the shape is filled with ⟶ El color con que se rellena la forma
Draw this shape in the scene, so it is there with no editor too — off, it is an outline the editor draws and nothing a player sees ⟶ Dibuja esta forma en la escena para que se vea también sin editor; desactivado, es un contorno que solo dibuja el editor y el jugador no ve
What the rope is drawn in ⟶ El color con que se dibuja la cuerda
padding ⟶ margen
How far out from the rope's own skin it is drawn, in metres — 0 is exactly the thickness it collides at, and below 0 draws it inside the collider ⟶ A qué distancia del borde de la cuerda se dibuja, en metros: 0 es justo el grosor con el que choca y por debajo de 0 se dibuja por dentro
smooth ⟶ suavizado
0 draws the chain's own corners; 1 rounds them into a curve through the joints ⟶ Con 0 se dibujan las esquinas de la cadena; con 1 se redondean en una curva que pasa por las uniones
The audio event this plays, out of the ones this document has ⟶ El sonido que reproduce, de entre los que tiene este documento
volume ⟶ volumen
How loud, from silent to the event's own level ⟶ El volumen, desde el silencio hasta el nivel propio del sonido
rate ⟶ velocidad de reproducción
How fast it plays, in octaves — the pitch goes with it, and 0 is as recorded ⟶ La velocidad a la que suena, en octavas: el tono cambia con ella y 0 es como se grabó
Whether the sound starts again when it ends. ⟶ Si el sonido vuelve a empezar al acabar.
Play a sound when this hits something, louder the harder it hits ⟶ Suena cuando golpea algo, más fuerte cuanto más fuerte es el golpe
The audio event a hit plays, out of the ones this document has ⟶ El sonido que se oye al golpear, de entre los que tiene este documento
quiet ⟶ golpe suave
The impact speed a hit starts to be heard at, in metres a second ⟶ La velocidad de impacto a partir de la que se oye el golpe, en metros por segundo
loud ⟶ golpe fuerte
The impact speed a hit is at full volume at, in metres a second ⟶ La velocidad de impacto a la que el golpe suena a todo volumen, en metros por segundo
How loud the hardest hit is, as a share of the event's own volume ⟶ Lo que suena el golpe más fuerte, como parte del volumen propio del sonido
gap ⟶ intervalo
The least time between two hits from this object, in milliseconds ⟶ El tiempo mínimo entre dos golpes de este objeto, en milisegundos
What moves together — one row per member, in the order they were grouped ⟶ Lo que se mueve junto: una fila por miembro, en el orden en que se agruparon
holds ⟶ contiene
Which scene this is a copy of. ⟶ De qué escena es copia.
Where the copy sits, in metres. ⟶ Dónde está la copia, en metros.
How far the copy is turned, in degrees. ⟶ Cuánto está girada la copia, en grados.
overrides ⟶ cambios propios
The values this copy changes; they cannot be edited here. ⟶ Los valores que cambia esta copia; no se pueden editar aquí.
How the frame meets a view that is not the same shape. Fit: all of the frame is in view. Fill: the frame covers the view, cropping. Width: the frame's width spans the view. Height: its height does. ⟶ Cómo se ajusta el encuadre a una vista de otra proporción. Encajar: se ve el encuadre entero. Llenar: cubre la vista y recorta. Ancho: su ancho ocupa la vista. Alto: lo ocupa su alto.
Fit ⟶ Encajar
Fill ⟶ Llenar
Frame ⟶ Marco
Where the frame is and how much world is in it, in metres. Both extents are authored whichever mode is on — the mode says which are read ⟶ Dónde está el encuadre y cuánto mundo abarca, en metros. Las dos medidas se guardan sea cual sea el modo, que decide cuál se usa
Center ⟶ Centro
The middle of the frame, in metres. ⟶ El centro del encuadre, en metros.
The width and height of the frame, in metres. ⟶ El ancho y el alto del encuadre, en metros.
Background ⟶ Fondo
The colour this scene is painted on, here and on a page with no editor ⟶ El color sobre el que se pinta la escena, aquí y en una página sin editor
strength ⟶ fuerza de prueba
A leaf before any group ⟶ Un valor suelto antes de los grupos
spring ⟶ muelle
A group of test values. ⟶ Un grupo de valores de prueba.
stiffness ⟶ rigidez
A test number. ⟶ Un número de prueba.
Absent until it is written ⟶ No existe hasta que se escribe
A second group of test values. ⟶ Un segundo grupo de valores de prueba.
Two deep — a fold inside a fold ⟶ Dos niveles: un pliegue dentro de otro
locked ⟶ bloqueado
A test switch. ⟶ Un interruptor de prueba.
A pair is one row, not a group ⟶ Un par ocupa una fila, no un grupo
label ⟶ etiqueta
A test text. ⟶ Un texto de prueba.
A reference, nested or not, is the same row ⟶ Una referencia, anidada o no, ocupa la misma fila
weights ⟶ pesos
Several plain values — an item is drawn by its leaf's own drawer ⟶ Varios valores sueltos: cada uno se dibuja según su tipo
A test number in a list. ⟶ Un número de prueba dentro de una lista.
aimed at ⟶ apunta a
Several references, one row each ⟶ Varias referencias, una por fila
stops ⟶ paradas
Several structs — a heading per item over its own rows ⟶ Varios bloques, cada uno con su título y sus filas
A test place between 0 and 1. ⟶ Un lugar de prueba entre 0 y 1.
hold ⟶ retener
Add circle ⟶ Añadir círculo
Add box ⟶ Añadir caja
Add capsule ⟶ Añadir cápsula
Add polygon ⟶ Añadir polígono
Add line ⟶ Añadir línea
Add point ⟶ Añadir punto
Add pin ⟶ Añadir pasador
Add link ⟶ Añadir barra
Add rope ⟶ Añadir cuerda
Move ⟶ Mover
Move pin ⟶ Mover pasador
Nudge ⟶ Ajustar posición
Turn ⟶ Girar
Resize ⟶ Cambiar tamaño
Add corner ⟶ Añadir esquina
Move corner ⟶ Mover esquina
Move link end ⟶ Mover extremo de la barra
Move angle end ⟶ Mover extremo del ángulo
Move line end ⟶ Mover extremo de la línea
Remove corner ⟶ Quitar esquina
A corner: drag it to reshape the part. Double-click an edge to add one; right-click a corner to remove it. ⟶ Una esquina: arrástrala para cambiar la forma de la parte. Doble clic en un borde para añadir otra; clic derecho en una esquina para quitarla.
A point of the line: drag it to reshape the line. Double-click the line to add one; right-click a point to remove it. ⟶ Un punto de la línea: arrástralo para cambiar su forma. Doble clic en la línea para añadir otro; clic derecho en un punto para quitarlo.
Add line point ⟶ Añadir punto a la línea
Move line point ⟶ Mover punto de la línea
Remove line point ⟶ Quitar punto de la línea
Takes this point away: the line goes straight past it ⟶ Quita este punto: la línea pasa recta por su lado
Takes this corner away, while enough are left ⟶ Quita esta esquina, mientras queden suficientes
Makes a copy beside it ⟶ Hace una copia al lado
Takes it off the page ⟶ Lo quita de la página
Delete part ⟶ Borrar pieza
Delete {n} parts ⟶ Borrar {n} piezas
Pin to what is under it ⟶ Sujetar a lo que hay debajo
Joins it at its middle to the body below ⟶ Lo une por el centro al cuerpo de debajo
Cut ⟶ Cortar
Cut part ⟶ Cortar pieza
Cut {n} parts ⟶ Cortar {n} piezas
Paste part ⟶ Pegar pieza
Paste {n} parts ⟶ Pegar {n} piezas
Bring to front ⟶ Traer al frente
Bring forward ⟶ Traer adelante
Send backward ⟶ Enviar atrás
Send to back ⟶ Enviar al fondo
Keeps a copy of it, ready to paste ⟶ Guarda una copia, lista para pegar
Takes it off the page and keeps it, ready to paste ⟶ Lo quita de la página y lo guarda, listo para pegar
Puts what was copied a little to one side ⟶ Pone lo copiado un poco a un lado
Draws it over everything else ⟶ Lo dibuja encima de todo lo demás
Draws it one place nearer the front ⟶ Lo dibuja un puesto más al frente
Draws it one place nearer the back ⟶ Lo dibuja un puesto más al fondo
Draws it under everything else ⟶ Lo dibuja debajo de todo lo demás
Objects parts ⟶ Piezas de Objetos
Select every part ⟶ Seleccionar todas las piezas
Next part ⟶ Pieza siguiente
Previous part ⟶ Pieza anterior
Add a part to the selection, or take it out ⟶ Añadir una pieza a la selección, o quitarla
Drag on the empty page: select what the box touches (Shift adds) ⟶ Arrastrar en la página vacía: seleccionar lo que toca el recuadro (Mayús añade)
Drag a copy ⟶ Arrastrar una copia
Move straight across or straight down ⟶ Mover solo en horizontal o en vertical
Copy parts ⟶ Copiar piezas
Cut parts ⟶ Cortar piezas
Paste parts ⟶ Pegar piezas
Duplicate parts ⟶ Duplicar piezas
Delete parts ⟶ Borrar piezas
Move 1 px ⟶ Mover 1 px
Move 10 px ⟶ Mover 10 px
Move a tenth of a px ⟶ Mover una décima de px
Turn in 15 degree steps (on the turn handle) ⟶ Girar en pasos de 15 grados (con el tirador de girar)
Cancel a drag, or clear the selection ⟶ Cancelar un arrastre, o quitar la selección
arrows ⟶ flechas
Sounds ⟶ Sonidos
No sounds yet. ⟶ Aún no hay sonidos.
Add sound… ⟶ Añadir sonido…
Add sound ⟶ Añadir sonido
Choose audio files from this computer: they become one sound a part can play. ⟶ Elige archivos de audio de este equipo: forman un sonido que una pieza puede tocar.
Hear this sound as the scene would play it. ⟶ Oír este sonido como lo tocaría la escena.
Show or hide the name, the files, the volume and the pitch of this sound. ⟶ Mostrar u ocultar el nombre, los archivos, el volumen y el tono de este sonido.
Take this sound out of the scene. ⟶ Quitar este sonido de la escena.
What this sound is called in the list a part chooses from. ⟶ Cómo se llama este sonido en la lista de la que elige una pieza.
Clips ⟶ Archivos
The files this sound plays: one of them each time, never the same twice running. ⟶ Los archivos que toca este sonido: uno cada vez, nunca el mismo dos veces seguidas.
Volume (dB) ⟶ Volumen (dB)
How loud it plays, in decibels: 0 is the file as it is, -60 is silent ⟶ Lo fuerte que suena, en decibelios: 0 es el archivo tal cual, -60 es silencio
Volume range ⟶ Variación de volumen
How much the loudness differs from one play to the next, from 0 to 1 ⟶ Cuánto cambia la fuerza de una vez a otra, de 0 a 1
Pitch ⟶ Tono
How high it plays: 1 is the file as it is, 2 is an octave up and twice as fast ⟶ Lo agudo que suena: 1 es el archivo tal cual, 2 es una octava más y el doble de rápido
Pitch range ⟶ Variación de tono
How much the pitch differs from one play to the next, in octaves ⟶ Cuánto cambia el tono de una vez a otra, en octavas
not in this browser: add the file again ⟶ no está en este navegador: vuelve a añadir el archivo
Rename sound ⟶ Renombrar sonido
Remove sound ⟶ Quitar sonido
Remove this sound? ⟶ ¿Quitar este sonido?
Parts that use it: # ⟶ Piezas que lo usan: #
They stay, with no sound. ⟶ Se quedan, sin sonido.
Not a sound file: ⟶ No es un archivo de sonido:
This browser could not keep the file. ⟶ Este navegador no ha podido guardar el archivo.
A shape or a line drawn by hand: what you draw is its body. Drag on the page. ⟶ Una forma o una línea dibujada a mano: lo que dibujas es su cuerpo. Arrastra sobre la página.
Drag on the page to draw: ⟶ Arrastra sobre la página para dibujar:
Brush colour ⟶ Color del pincel
The colour of what is drawn next. ⟶ El color de lo que dibujes a continuación.
Brush width ⟶ Grosor del pincel
How thick a line drawn next is, in pixels on the screen. ⟶ Lo gruesa que será la línea que dibujes, en píxeles de pantalla.
Draw on it ⟶ Dibujar encima
Each stroke on the page adds a face to this drawing. ⟶ Cada trazo en la página añade una cara a este dibujo.
Click a face on the page, or drag across faces, to take them away. ⟶ Haz clic en una cara de la página, o arrastra sobre varias, para quitarlas.
The colour this face is filled with, in the original look. ⟶ El color del relleno de esta cara, en el aspecto original.
Face # ⟶ Cara #
Faces ⟶ Caras
Change colour ⟶ Cambiar el color
Click to show or hide its values. ⟶ Haz clic para mostrar u ocultar sus valores.
Show its values ⟶ Mostrar sus valores
Hide its values ⟶ Ocultar sus valores
# parts selected. Select one alone to see its values. ⟶ # piezas elegidas. Elige una sola para ver sus valores.
The sounds a part of this scene can play. ⟶ Los sonidos que puede tocar una pieza de esta escena.
Scene settings ⟶ Ajustes de la escena
What holds for the whole scene. ⟶ Lo que vale para toda la escena.
Ink look ⟶ Aspecto de tinta
On: the page’s ink, each shape as one line. Off: the file’s own colours, fills and background. ⟶ Activado: la tinta de la página, cada forma como una sola línea. Desactivado: los colores, rellenos y fondo propios del archivo.
Everything that can be done with this scene, the removal of the object scene too. ⟶ Todo lo que se puede hacer con esta escena, incluido quitar la escena de objetos.
Remove the object scene ⟶ Quitar la escena de objetos
Open a scene file ⟶ Abrir una escena
Add a part ⟶ Añadir una pieza
Opens this scene on the page. ⟶ Abre esta escena en la página.
You can also drop a scene file, or a picture with a scene inside, on the page. ⟶ También puedes soltar en la página un archivo de escena, o una imagen que lleve una dentro.
Face colour ⟶ Color de la cara
Wire ⟶ Conectar
Move wire ⟶ Mover el cable
Remove wire ⟶ Quitar el cable
Show every wire ⟶ Ver todos los cables
Shows all the wires of the page at once: drag the dot of one to move it, or rest on the dot to read what it does. ⟶ Muestra a la vez todos los cables de la página: arrastra el punto de uno para moverlo, o deja el puntero en él para leer qué hace.
On: all the wires of the page are shown. Click to show only the chosen part’s. ⟶ Activado: se ven todos los cables de la página. Haz clic para ver solo los de la pieza elegida.
Off: a wire shows while one of its ends is chosen. Click to show all of them at once. ⟶ Desactivado: un cable se ve mientras uno de sus extremos está elegido. Haz clic para verlos todos a la vez.
Every wire is shown ⟶ Se ven todos los cables
Only the chosen part’s wires are shown ⟶ Solo se ven los cables de la pieza elegida
Show every wire (parts in the Objects scene) ⟶ Ver todos los cables (piezas de la escena de Objetos)
A wire runs into a copy among these parts and would stop working inside a group: take that wire away first. ⟶ Un cable entra en una copia de estas piezas y dejaría de funcionar dentro de un grupo: quita antes ese cable.
Change a value while held ⟶ Cambiar un valor mientras se pulsa
Only wire it ⟶ Solo conectar
Wires it now; the value it changes is chosen later. ⟶ Lo conecta ya; el valor que cambia se elige después.
The values of these that a wire can change. ⟶ Los valores de esto que un cable puede cambiar.
The wire changes this while it is on. ⟶ El cable cambia esto mientras está activo.
In the copy ⟶ En la copia
The whole copy ⟶ La copia entera
Works the copy itself, not one of its parts. ⟶ Actúa sobre la copia misma, no sobre una de sus piezas.
The button or sensor got a new name: the copy has a part of its own with the old one. ⟶ El botón o sensor tiene ahora otro nombre: la copia ya tiene una pieza propia con el anterior.
Change another value ⟶ Cambiar otro valor
Choose the value it changes ⟶ Elegir el valor que cambia
Choose the value ⟶ Elegir el valor
A wire into a copy comes from one of them, and it would be lost. ⟶ De una de ellas sale un cable hacia una copia, y se perdería.
Wire it to ⟶ Conectar con
Add and wire ⟶ Añadir y conectar
The wire changes this drive’s value while the button is pressed or something is in the sensor. ⟶ El cable cambia el valor de este mando mientras el botón está pulsado o hay algo en el sensor.
The wire puts a copy of a scene into the world on each press, or each time something enters. ⟶ El cable pone una copia de una escena en el mundo con cada pulsación, o cada vez que entra algo.
The wire starts the scene over on a press, or when something enters. ⟶ El cable reinicia la escena al pulsar, o cuando entra algo.
The wire pushes while the button is pressed or something is in the sensor. ⟶ El cable empuja mientras el botón está pulsado o hay algo en el sensor.
Edit its scene ⟶ Editar su escena
Goes into the scene this is a copy of: what changes there shows on every copy ⟶ Entra en la escena de la que esto es una copia: lo que cambie allí se ve en todas las copias
Take it apart ⟶ Separar en piezas
Puts plain copies of its scene’s parts in its place, each on its own ⟶ Pone en su lugar copias sueltas de las piezas de su escena
Make a scene of these ⟶ Hacer una escena con estas
Moves them into a new scene and puts one copy of it where they were ⟶ Las pasa a una escena nueva y pone una copia de ella donde estaban
Make a scene ⟶ Hacer una escena
The camera and the walls stay on the page: no scene was made. ⟶ La cámara y las paredes se quedan en la página: no se ha hecho ninguna escena.
A joint or a wire runs between a chosen part and one that stays: no scene was made. ⟶ Una unión o un cable va de una pieza elegida a una que se queda: no se ha hecho ninguna escena.
A scene cannot hold a copy of itself. ⟶ Una escena no puede contener una copia de sí misma.
Ungroup ⟶ Desagrupar
Align ⟶ Alinear
Lines the chosen parts up, or spaces them evenly. ⟶ Pone en línea las piezas elegidas, o las reparte a distancias iguales.
Align left ⟶ Alinear a la izquierda
Align centre ⟶ Alinear al centro
Align right ⟶ Alinear a la derecha
Align top ⟶ Alinear arriba
Align middle ⟶ Alinear en medio
Align bottom ⟶ Alinear abajo
Distribute across ⟶ Repartir a lo ancho
Distribute down ⟶ Repartir a lo alto
Moves the chosen parts so their left edges are on one line. ⟶ Mueve las piezas elegidas para que sus bordes izquierdos queden en una línea.
Moves the chosen parts so their middles are one above another. ⟶ Mueve las piezas elegidas para que sus centros queden uno encima de otro.
Moves the chosen parts so their right edges are on one line. ⟶ Mueve las piezas elegidas para que sus bordes derechos queden en una línea.
Moves the chosen parts so their tops are level. ⟶ Mueve las piezas elegidas para que queden a la misma altura por arriba.
Moves the chosen parts so their middles are level. ⟶ Mueve las piezas elegidas para que sus centros queden a la misma altura.
Moves the chosen parts so their bottoms are level. ⟶ Mueve las piezas elegidas para que queden a la misma altura por abajo.
Spaces the chosen parts evenly from left to right; the two at the ends stay. Needs three parts. ⟶ Reparte las piezas elegidas a huecos iguales de izquierda a derecha; las de los extremos no se mueven. Hacen falta tres.
Spaces the chosen parts evenly from top to bottom; the two at the ends stay. Needs three parts. ⟶ Reparte las piezas elegidas a huecos iguales de arriba abajo; las de los extremos no se mueven. Hacen falta tres.
Makes them one part, moved, turned and lined up whole (a new scene, with one copy of it where they were). ⟶ Las convierte en una sola pieza, que se mueve, gira y alinea entera (una escena nueva, con una copia donde estaban).
Lock while editing ⟶ Bloquear al editar
It cannot be picked or dragged on the page until you unlock it in the parts list. Play is not affected. ⟶ No se puede coger ni arrastrar en la página hasta que la desbloquees en la lista de piezas. Al jugar no cambia nada.
Unlock ⟶ Desbloquear
It can be picked and dragged on the page again. ⟶ Se puede coger y arrastrar en la página otra vez.
Hide while editing ⟶ Ocultar al editar
It is not drawn while you edit. Play and saved copies still have it. ⟶ No se dibuja mientras editas. Al jugar y en las copias guardadas sigue estando.
Show ⟶ Mostrar
Draws it again while you edit. ⟶ La vuelve a dibujar mientras editas.
Lock ⟶ Bloquear
Hide ⟶ Ocultar
Show all ⟶ Mostrar todo
While the page is zoomed or moved, double-click a paragraph to retype it; it cannot be dragged or resized. Shift+1 goes back to 100%. ⟶ Con la página acercada o movida, haz doble clic en un párrafo para reescribirlo; no se puede arrastrar ni cambiar de tamaño. Shift+1 vuelve al 100 %.
Unlock all ⟶ Desbloquear todo
Shows every part hidden while editing. ⟶ Muestra todas las piezas ocultas al editar.
Every locked part can be picked and dragged again. ⟶ Todas las piezas bloqueadas se pueden coger y arrastrar otra vez.
Fit the page ⟶ Ajustar la página
Back to 100% ⟶ Volver al 100 %
How much the page is zoomed. A click puts it back at 100%, the whole page. ⟶ Cuánto se ha acercado la página. Un clic la devuelve al 100 %, entera.
Puts the view back: the whole page, at its own size. ⟶ Devuelve la vista a su sitio: la página entera, a su tamaño.
Puts the view back to the whole page. Ctrl (Cmd) with the wheel, or a pinch, zooms; hold Space and drag, or use two fingers, to move around. ⟶ Devuelve la vista a la página entera. Ctrl (Cmd) con la rueda, o un pellizco, acerca o aleja; mantén Espacio y arrastra, o usa dos dedos, para moverte.
Snapping ⟶ Imán
A part you drag catches on the edges and middles of other parts and the middle of the page. Holding Ctrl (Cmd) while dragging does the opposite. ⟶ La pieza que arrastras se engancha a los bordes y centros de las demás y al centro de la página. Con Ctrl (Cmd) pulsado al arrastrar hace lo contrario.
Snapping on ⟶ Imán activado
Snapping off ⟶ Imán desactivado
On: a dragged part catches on others. Click to turn it off. ⟶ Activado: la pieza arrastrada se engancha a otras. Pulsa para quitarlo.
Off. Click to make a dragged part catch on others and on the middle of the page. ⟶ Desactivado. Pulsa para que la pieza arrastrada se enganche a otras y al centro de la página.
Snapping on / off (parts in the Objects scene) ⟶ Imán sí / no (piezas de la escena de Objetos)
Fit the page (after zooming the parts) ⟶ Ajustar la página (tras acercar las piezas)
Group parts ⟶ Agrupar piezas
Drag with snapping the other way round ⟶ Arrastrar con el imán al revés
Zoom the page at the pointer (or pinch) ⟶ Acercar o alejar en el puntero (o pellizco)
Move the view (or two fingers) ⟶ Mover la vista (o dos dedos)
wheel ⟶ rueda
The camera and the walls stay on the page: no group was made. ⟶ La cámara y las paredes se quedan en la página: no se ha hecho ningún grupo.
A joint or a wire runs between a chosen part and one that stays: no group was made. ⟶ Una unión o un cable va de una pieza elegida a una que se queda: no se ha hecho ningún grupo.
Scene name ⟶ Nombre de escena
What this scene is called in the lists of scenes; every copy of it goes by this name. ⟶ Cómo se llama esta escena en las listas de escenas; todas sus copias llevan este nombre.
Rename scene ⟶ Renombrar escena
Inside a scene ⟶ Dentro de una escena
Back out ⟶ Salir
Leaves this scene for the one that holds the copy. Escape does the same with nothing chosen. ⟶ Sale de esta escena a la que contiene la copia. Escape hace lo mismo si no hay nada elegido.
Draw tool (parts in the Objects scene, ink lines elsewhere) ⟶ Herramienta Dibujar (piezas en la escena de objetos, líneas de tinta en las demás)
Erase tool (what was drawn by hand) ⟶ Herramienta Borrar (lo dibujado a mano)
Drag on the page: what you draw becomes a part that falls and collides. End where you began for a filled shape. With a drawing chosen, you draw on it. ⟶ Arrastra sobre la página: lo que dibujas es una pieza que cae y choca. Acaba donde empezaste para hacer una forma rellena. Con un dibujo elegido, dibujas sobre él.
Click what is drawn by hand, or drag across it, to take those faces away. The last face takes the part with it. ⟶ Haz clic en lo dibujado a mano, o arrastra por encima, para quitar esas caras. La última cara se lleva la pieza.
Click the page, or drag to size it. ⟶ Haz clic en la página, o arrastra para darle tamaño.
Click each corner; click the first one again to close it. ⟶ Haz clic en cada esquina; vuelve a la primera para cerrarla.
Drag from end to end, or click each corner and then finish. ⟶ Arrastra de punta a punta, o haz clic en cada esquina y termina.
Click the page. ⟶ Haz clic en la página.
Click where two parts overlap, or on one part to pin it to the page. ⟶ Haz clic donde se solapan dos piezas, o en una sola para clavarla a la página.
Click one part, then the other. ⟶ Haz clic en una pieza y luego en la otra.
Click the part it should work. ⟶ Haz clic en la pieza que debe accionar.
Show colours ⟶ Mostrar los colores
On: the page is shown in its own colours. Off: it is drawn in the page’s ink, and only filled paint keeps its colour. ⟶ Activado: la página se ve con sus propios colores. Desactivado: se dibuja con la tinta de la página y solo la pintura rellena conserva su color.
Draw on the chosen drawing ⟶ Dibujar sobre el dibujo elegido
On: strokes go onto the drawing that is chosen. Off: each stroke makes a new part. ⟶ Activado: los trazos van al dibujo elegido. Desactivado: cada trazo hace una pieza nueva.
Puts this down and goes back to Select. ⟶ Suelta esto y vuelve a Seleccionar.
Click at least three corners first. ⟶ Haz clic antes en tres esquinas como mínimo.
Click at least two corners first. ⟶ Haz clic antes en dos esquinas como mínimo.
The page is in the Ink look, so colours do not show. Right-click the page → Look → Original to see them. ⟶ La página está en aspecto Tinta y los colores no se ven. Clic derecho en la página → Aspecto → Original para verlos.
The file’s own colours, fills and background. ⟶ Los colores, rellenos y fondo del propio archivo.
Everything in the page’s ink, each shape as one line. ⟶ Todo con la tinta de la página, cada forma en una sola línea.
Open a scene file… ⟶ Abrir una escena…
Lets the scene run. Select puts every part back where it starts. ⟶ Pone la escena en marcha. Seleccionar devuelve cada pieza a su sitio de partida.
Edit the parts ⟶ Editar las piezas
Stops the scene and takes the Select tool: every part is back where it starts, to pick and move. ⟶ Para la escena y toma la herramienta Seleccionar: cada pieza vuelve a su sitio de partida, para elegirla y moverla.
Takes the Draw tool: what you draw next is a part. ⟶ Toma la herramienta Dibujar: lo próximo que dibujes es una pieza.
Puts a round solid here. ⟶ Pone aquí un sólido redondo.
Puts a rectangle here. ⟶ Pone aquí un rectángulo.
Puts a bar with round ends here. ⟶ Pone aquí una barra de puntas redondas.
A solid with corners of your own: the first is here, click the others. ⟶ Un sólido con las esquinas que tú quieras: la primera va aquí, haz clic en las demás.
A floor or a wall: it starts here, click its other corners. ⟶ Un suelo o una pared: empieza aquí, haz clic en sus otras esquinas.
Puts a place with nothing on it yet here. ⟶ Pone aquí un punto, aún sin nada.
Then click the spot where two parts meet. ⟶ Después haz clic donde se juntan dos piezas.
Then click the two parts it keeps at a distance. ⟶ Después haz clic en las dos piezas que mantiene a distancia.
It starts here, click its other corners. ⟶ Empieza aquí, haz clic en sus otras esquinas.
Makes it collide as a disc. ⟶ Hace que choque como un disco.
Makes it collide as a rectangle. ⟶ Hace que choque como un rectángulo.
Makes it collide as a bar with round ends. ⟶ Hace que choque como una barra de puntas redondas.
Makes it collide as a shape with corners. ⟶ Hace que choque como una forma con esquinas.
Makes it collide along a run of straight segments. ⟶ Hace que choque a lo largo de varios tramos rectos.
Names a set of layers that other parts can collide with. ⟶ Da nombre a un grupo de capas con las que pueden chocar otras piezas.
Makes it move: it falls, is pushed and bounces. ⟶ Hace que se mueva: cae, la empujan y rebota.
Makes it a rope that bends and hangs. ⟶ La convierte en una cuerda que se dobla y cuelga.
Holds two parts together at one spot. ⟶ Une dos piezas en un punto.
Keeps two parts at a distance. ⟶ Mantiene dos piezas a distancia.
Keeps the angle that three parts make. ⟶ Mantiene el ángulo que forman tres piezas.
Keeps one part on the line between two others. ⟶ Mantiene una pieza en la línea que une otras dos.
Makes the pin spring back to an angle. ⟶ Hace que el pasador vuelva a un ángulo como un muelle.
Makes the drawing bend with the parts it is tied to. ⟶ Hace que el dibujo se doble con las piezas a las que está atado.
Makes it glide toward another part. ⟶ Hace que se deslice hacia otra pieza.
Makes it stay where another part is. ⟶ Hace que se quede donde está otra pieza.
Changes a value of this part while a button is pressed or a sensor notices something. ⟶ Cambia un valor de esta pieza mientras se pulsa un botón o un sensor nota algo.
Starts the scene over when the button or sensor wired to it says so. ⟶ Vuelve a empezar la escena cuando lo dice el botón o el sensor conectado a ella.
Lets this part be pushed by a force. ⟶ Permite que una fuerza empuje esta pieza.
Pushes a part, all the time. ⟶ Empuja una pieza todo el tiempo.
Says how it is drawn: its order, how solid, its tint. ⟶ Dice cómo se dibuja: su orden, su opacidad y su tinte.
Shows a drawing of the file on it. ⟶ Muestra en ella un dibujo del archivo.
Draws the rope. ⟶ Dibuja la cuerda.
Plays a sound of the scene from here. ⟶ Hace sonar desde aquí un sonido de la escena.
Joins several parts into one body. ⟶ Une varias piezas en un solo cuerpo.
Shows a copy of another scene here. ⟶ Muestra aquí una copia de otra escena.
Makes it the frame the page looks through. ⟶ La convierte en el marco por el que se ve la página.
A sample part of the draw engine, for trying values. ⟶ Una pieza de muestra del motor de dibujo, para probar valores.
Gives it a place, a turn and a size. ⟶ Le da un lugar, un giro y un tamaño.
Fill a shape ⟶ Rellenar una forma
Pick a colour ⟶ Coger un color
Merge shapes ⟶ Unir formas
Pick this colour ⟶ Coger este color
Fill this shape ⟶ Rellenar esta forma
Fill this area ⟶ Rellenar este hueco
Erase whole shapes ⟶ Borrar formas enteras
Eraser width ⟶ Ancho de la goma
How wide the eraser is, in pixels on the screen. ⟶ Lo ancha que es la goma, en píxeles de la pantalla.
On: a drag takes away every shape it crosses. Off: a drag rubs out only what it passes over. ⟶ Activado: al arrastrar se quitan las formas enteras que toca. Desactivado: se borra solo por donde pasa.
On: a drag takes away every shape it crosses. Click to rub out only what the eraser passes over. ⟶ Activado: al arrastrar se quitan las formas enteras que toca. Haz clic para borrar solo por donde pasa la goma.
Off: a drag rubs out only what it passes over. Click to take away every shape it crosses. ⟶ Desactivado: al arrastrar se borra solo por donde pasa. Haz clic para quitar las formas enteras que toque.
Drag over drawn shapes to rub out what you pass over; click one to take it away whole. The last shape takes the part with it. ⟶ Arrastra sobre las formas dibujadas para borrar por donde pases; haz clic en una para quitarla entera. Con la última forma se va la pieza.
Click a drawn shape to give it the brush colour, or an empty space closed in by shapes to fill it. ⟶ Haz clic en una forma dibujada para darle el color del pincel, o en un hueco cerrado por formas para rellenarlo.
Click a drawn shape or a filled part to draw with its colour. ⟶ Haz clic en una forma dibujada o en una pieza rellena para dibujar con su color.
Choose drawn parts (Shift-click for several), then this makes them one part; shapes of one colour that overlap become one shape. ⟶ Elige piezas dibujadas (Mayús y clic para varias) y esto las hace una sola; las formas del mismo color que se solapan quedan en una.
Choose the drawn parts to merge first (Shift-click for several). ⟶ Elige primero las piezas dibujadas que quieres unir (Mayús y clic para varias).
The colour a click fills with. Alt (Option) click picks it from the page. ⟶ El color con el que rellena un clic. Alt (Opción) y clic lo coge de la página.
The colour last picked: what is drawn or filled next. ⟶ El último color cogido: con él se dibuja o rellena lo siguiente.
The colour of what is drawn next. Alt (Option) click picks it from the page. ⟶ El color de lo próximo que se dibuje. Alt (Opción) y clic lo coge de la página.
Makes a new shape of the brush colour in the empty space closed in here. ⟶ Crea una forma del color del pincel en el hueco cerrado que hay aquí.
The brush takes the colour that is here. ⟶ El pincel coge el color que hay aquí.
Gives the shape here the brush colour. ⟶ Da a la forma que hay aquí el color del pincel.
Takes the Erase tool: drag over drawn shapes to rub them out, or click one to take it whole. ⟶ Coge la herramienta Borrar: arrastra sobre las formas para borrarlas, o haz clic en una para quitarla entera.
Takes the Fill tool: click a drawn shape, or an empty space closed in by shapes. ⟶ Coge la herramienta Rellenar: haz clic en una forma dibujada o en un hueco cerrado por formas.
Takes the Pick tool: click anything coloured to draw with its colour. ⟶ Coge el cuentagotas: haz clic en algo de color para dibujar con ese color.
Click a face to take it away, or drag to rub out what you pass over. ⟶ Haz clic en una cara para quitarla, o arrastra para borrar por donde pases.
Makes the chosen drawings one part; shapes of one colour that overlap become one shape. ⟶ Hace una sola pieza con los dibujos elegidos; las formas del mismo color que se solapan quedan en una.
Shapes of one colour that overlap become one shape. ⟶ Las formas del mismo color que se solapan quedan en una.
Fill colours what is drawn by hand. A box or a circle has its colour in its panel. ⟶ Rellenar colorea lo dibujado a mano. Una caja o un círculo tienen su color en su panel.
This shape is inside a copy. Go into the copy to change it. ⟶ Esta forma está dentro de una copia. Entra en la copia para cambiarla.
This part is locked while editing. ⟶ Esta pieza está bloqueada mientras editas.
No colour to pick there: click a drawn shape or a filled part. ⟶ Ahí no hay color que coger: haz clic en una forma dibujada o en una pieza rellena.
A locked part is among them. Unlock it first. ⟶ Hay una pieza bloqueada entre ellas. Desbloquéala primero.
No shapes of one colour overlap here: there is nothing to merge. ⟶ Aquí no hay formas del mismo color que se solapen: no hay nada que unir.
These cannot be merged: one of them is a sensor, a rope or a line. ⟶ No se pueden unir: una de ellas es un sensor, una cuerda o una línea.
Only one of them can have things of its own (a button, a sensor, a sound…). Nothing was merged. ⟶ Solo una puede tener cosas propias (un botón, un sensor, un sonido…). No se ha unido nada.
One of them moves and another stands still. Make them alike first. ⟶ Una se mueve y otra está quieta. Iguálalas primero.
One of them is solid and another is not. Make them alike first. ⟶ Una es sólida y otra no. Iguálalas primero.
They are not set up alike (weight, grip, layers or see-through). Make them alike first. ⟶ No están ajustadas igual (peso, agarre, capas o transparencia). Iguálalas primero.
Two of them are joined to each other. Take that joint away first. ⟶ Dos de ellas están unidas entre sí. Quita antes esa unión.
Something else in the scene is aimed at one of them, and it would be lost. ⟶ Otra cosa de la escena apunta a una de ellas, y se perdería.
A copy of this scene changes one of them, and that would be lost. ⟶ Una copia de esta escena cambia una de ellas, y ese cambio se perdería.
Fill tool (a drawn shape, or a space closed in) ⟶ Herramienta Rellenar (una forma dibujada o un hueco cerrado)
Pick a colour tool (from the page) ⟶ Herramienta Cuentagotas (coge un color de la página)
Merge shapes (the chosen drawn parts) ⟶ Unir formas (las piezas dibujadas elegidas)
Erase takes away what is drawn by hand. To take a whole part away, right-click it and choose Delete. ⟶ Borrar quita lo dibujado a mano. Para quitar una pieza entera, haz clic derecho en ella y elige Borrar.
A pin needs a part under it: click on one, or where two overlap. ⟶ Un pasador necesita una pieza debajo: haz clic en una, o donde se solapan dos.
A link goes from one part to another: click on a part. ⟶ Una barra va de una pieza a otra: haz clic en una pieza.
Finish it ⟶ Terminar
Makes the part from the corners clicked so far. ⟶ Hace la pieza con las esquinas marcadas hasta ahora.
Drops what was begun. ⟶ Abandona lo empezado.
Connect it to another part ⟶ Conectarlo a otra pieza
Then click the part this wire should work. ⟶ Después haz clic en la pieza que debe accionar este cable.
Takes the wire away; both parts stay. ⟶ Quita el cable; las dos piezas se quedan.
Puts what was copied here ⟶ Pega aquí lo copiado
Puts a new part here ⟶ Pone aquí una pieza nueva
Draw here ⟶ Dibujar aquí
Takes the Draw tool: drag on the page, and what you draw is a new part. ⟶ Toma la herramienta Dibujar: arrastra sobre la página, y lo que dibujes es una pieza nueva.
Select all ⟶ Seleccionar todo
Selects every part on the page ⟶ Selecciona todas las piezas de la página
Back out of this scene ⟶ Salir de esta escena
Goes back to the page this scene is on ⟶ Vuelve a la página donde está esta escena
{n} parts ⟶ {n} piezas
Order ⟶ Orden
What is drawn over what ⟶ Qué se dibuja encima de qué
Colour… ⟶ Color…
The colour it is filled with, in the original look. ⟶ El color de su relleno, en el aspecto original.
What pressing it, or something entering it, works ⟶ Lo que acciona cuando se pulsa, o cuando algo entra en ella
To a part on the page ⟶ A una pieza de la página
Then click the part it should work. ⟶ Después haz clic en la pieza que debe accionar.
On this part ⟶ En esta pieza
Pin it here ⟶ Poner un pasador aquí
Joins it at this spot to the part under it, or to the page when there is none. ⟶ La une en este punto a la pieza de debajo, o a la página si no hay ninguna.
Add a corner here ⟶ Añadir una esquina aquí
Puts one more corner on this edge, to drag ⟶ Pone una esquina más en este borde, para arrastrarla
Add to it ⟶ Añadirle
Gives this part something new: a motor, a button, a sound… What it needs comes with it. ⟶ Le da a esta pieza algo nuevo: un motor, un botón, un sonido… Lo que necesita viene incluido.
What can be added of this kind ⟶ Lo que se le puede añadir de este tipo
Drag to turn the whole range, as wide as it is. ⟶ Arrastra para girar todo el margen, sin cambiar su amplitud.
How far it may bend one way: drag it to give more or less. Shift: steps of 15°. ⟶ Cuánto puede doblarse hacia un lado: arrástralo para dar más o menos. Mayús: pasos de 15°.
How far it may bend the other way: drag it to give more or less. Shift: steps of 15°. ⟶ Cuánto puede doblarse hacia el otro lado: arrástralo para dar más o menos. Mayús: pasos de 15°.
Which way the pin points out of this part: the bend is measured from it. Drag to turn it. Shift: steps of 15°. ⟶ Hacia dónde apunta el pasador desde esta pieza: el doblez se mide desde ahí. Arrastra para girarlo. Mayús: pasos de 15°.
A part this pin holds. Drag it onto another part to hold that one, or onto the empty page to hold it to the page. ⟶ Una pieza que sujeta este pasador. Arrástralo a otra pieza para sujetar esa, o a la página vacía para sujetarlo a la página.
This side is held to the page. Drag it onto a part to hold that one. ⟶ Este lado está sujeto a la página. Arrástralo a una pieza para sujetar esa.
Hold it in place ⟶ Dejarla quieta en su sitio
Let it move ⟶ Dejar que se mueva
Stop it turning ⟶ Impedir que gire
Let it turn ⟶ Dejar que gire
It stays where it is while the scene plays; it can still turn. ⟶ Se queda donde está mientras corre la escena; aún puede girar.
It moves again while the scene plays. ⟶ Vuelve a moverse mientras corre la escena.
It keeps its angle while the scene plays; it can still move. ⟶ Conserva su ángulo mientras corre la escena; aún puede moverse.
It turns again while the scene plays. ⟶ Vuelve a girar mientras corre la escena.
It is free to move. Click to hold it in place. ⟶ Puede moverse. Haz clic para dejarla quieta en su sitio.
It is held in place. Click to let it move. ⟶ Está quieta en su sitio. Haz clic para dejar que se mueva.
It is free to turn. Click to stop it turning. ⟶ Puede girar. Haz clic para impedir que gire.
It cannot turn. Click to let it turn. ⟶ No puede girar. Haz clic para dejar que gire.
It is in a collision set: it passes through the parts marked with a dotted line. Click to choose its sets, or drag onto a part to add it. ⟶ Está en un conjunto de colisión: atraviesa las piezas marcadas con línea de puntos. Haz clic para elegir sus conjuntos, o arrastra hasta una pieza para añadirla.
Drag onto another part to let the two pass through each other. Click to choose a set. ⟶ Arrastra hasta otra pieza para que las dos se atraviesen. Haz clic para elegir un conjunto.
Parts in one set pass through each other and still collide with the rest ⟶ Las piezas de un mismo conjunto se atraviesan entre sí y siguen chocando con las demás
Pass through another part ⟶ Atravesar otra pieza
Then click the part it should pass through: both go into one set. ⟶ Después haz clic en la pieza que debe atravesar: las dos van a un mismo conjunto.
Sets of this scene ⟶ Conjuntos de esta escena
It is in this set. Click to take it out: it touches the others again. ⟶ Está en este conjunto. Haz clic para sacarla: vuelve a chocar con las demás.
Puts it in this set: it passes through the others that are in it. ⟶ La pone en este conjunto: atraviesa las demás que están en él.
Put both in ⟶ Poner las dos en
The two pass through each other, and through all the others of this set. ⟶ Las dos se atraviesan, y atraviesan todas las demás de este conjunto.
A new set ⟶ Un conjunto nuevo
Only these two pass through each other. ⟶ Solo estas dos se atraviesan.
That part has no collision: it passes through everything already. ⟶ Esa pieza no tiene colisión: ya lo atraviesa todo.
Those two are in the same set: they pass through each other already. ⟶ Esas dos están en el mismo conjunto: ya se atraviesan.
Add a part to it ⟶ Añadirle una pieza
Then click the part that should be in this set. ⟶ Después haz clic en la pieza que debe estar en este conjunto.
Hold the bend in a range ⟶ Limitar el doblez a un margen
The two parts turn only so far against each other; drag the range on the page. ⟶ Las dos piezas solo giran hasta cierto punto una contra otra; arrastra el margen en la página.
Let it bend freely ⟶ Dejar que se doble del todo
The two parts turn all the way round; the range is kept for later. ⟶ Las dos piezas giran la vuelta entera; el margen se guarda para después.
Walls ⟶ Paredes
Which sides of the camera’s frame stop things ⟶ Qué lados del marco de la cámara detienen las cosas
Bottom wall ⟶ Pared de abajo
Top wall ⟶ Pared de arriba
Left wall ⟶ Pared izquierda
Right wall ⟶ Pared derecha
It stops things. Click to take it away. ⟶ Detiene las cosas. Haz clic para quitarla.
Things leave the page here. Click to put a wall. ⟶ Por aquí las cosas salen de la página. Haz clic para poner una pared.
A wall: things stop here. Click to take it away. ⟶ Una pared: aquí se detienen las cosas. Haz clic para quitarla.
No wall here: things leave the page. Click to put one. ⟶ Aquí no hay pared: las cosas salen de la página. Haz clic para poner una.
Drag to change how much of the scene the camera shows. At the edge of the page, hold it there to go on growing. ⟶ Arrastra para cambiar cuánta escena muestra la cámara. En el borde de la página, mantenlo ahí para que siga creciendo.
Drag to change how much of the scene the camera shows. It is fitted by its height: the sides follow the screen. ⟶ Arrastra para cambiar cuánta escena muestra la cámara. Se ajusta por su altura: los lados siguen a la pantalla.
Drag to change how much of the scene the camera shows. It is fitted by its width: top and bottom follow the screen. ⟶ Arrastra para cambiar cuánta escena muestra la cámara. Se ajusta por su anchura: arriba y abajo siguen a la pantalla.
Where in the frame the followed part is kept. Drag to move it. ⟶ En qué lugar del marco se mantiene la pieza seguida. Arrastra para moverlo.
What the camera follows. Drag it to another spot of the part, or onto another part. ⟶ Lo que sigue la cámara. Arrástralo a otro punto de la pieza, o a otra pieza.
The camera follows nothing yet. Drag this onto the part it should follow. ⟶ La cámara no sigue nada todavía. Arrástralo a la pieza que debe seguir.
Set a shortest length ⟶ Poner un largo mínimo
Its two ends can then come no closer than that; drag the mark along the link. ⟶ Sus dos extremos ya no podrán acercarse más que eso; arrastra la marca a lo largo del enlace.
No shortest length ⟶ Sin largo mínimo
Its two ends may come as close as they like. ⟶ Sus dos extremos pueden acercarse cuanto quieran.
Set a longest length ⟶ Poner un largo máximo
Its two ends can then go no farther apart than that; drag the mark along the link. ⟶ Sus dos extremos ya no podrán separarse más que eso; arrastra la marca a lo largo del enlace.
No longest length ⟶ Sin largo máximo
Its two ends may go as far apart as they like. ⟶ Sus dos extremos pueden separarse cuanto quieran.
Stop it at the first end ⟶ Ponerle tope en el primer extremo
It can then slide no farther than the mark; drag the mark along the line. ⟶ Ya no podrá deslizarse más allá de la marca; arrastra la marca a lo largo de la línea.
No stop at the first end ⟶ Sin tope en el primer extremo
It may slide as far as it likes that way. ⟶ Puede deslizarse cuanto quiera hacia ese lado.
Stop it at the second end ⟶ Ponerle tope en el segundo extremo
No stop at the second end ⟶ Sin tope en el segundo extremo
The longest the link can get: drag it along the link. Shift: steps of 5 cm. ⟶ Lo más largo que puede llegar a ser el enlace: arrástralo a lo largo del enlace. Mayús: pasos de 5 cm.
No longest length: drag this along the link to set one. ⟶ No hay largo máximo: arrastra esto a lo largo del enlace para ponerlo.
The shortest the link can get: drag it along the link. Shift: steps of 5 cm. ⟶ Lo más corto que puede llegar a ser el enlace: arrástralo a lo largo del enlace. Mayús: pasos de 5 cm.
No shortest length: drag this along the link to set one. ⟶ No hay largo mínimo: arrastra esto a lo largo del enlace para ponerlo.
It slides no farther than this: drag the stop along the line. Shift: steps of a tenth. ⟶ No se desliza más allá de aquí: arrastra el tope a lo largo de la línea. Mayús: pasos de una décima.
No stop this way: drag this along the line to set one. ⟶ No hay tope hacia este lado: arrastra esto a lo largo de la línea para ponerlo.
How fast the link pushes its ends apart: drag the arrow along the link; pointing back, it pulls them together. Shift: steps of 0.1. ⟶ Con qué rapidez el enlace separa sus extremos: arrastra la flecha a lo largo del enlace; si apunta hacia atrás, los junta. Mayús: pasos de 0,1.
Where the angle starts: drag it round to allow more or less. Shift: steps of 15°. ⟶ Donde empieza el ángulo: arrástralo en redondo para permitir más o menos. Mayús: pasos de 15°.
Where the angle ends: drag it round to allow more or less. Shift: steps of 15°. ⟶ Donde termina el ángulo: arrástralo en redondo para permitir más o menos. Mayús: pasos de 15°.
How fast the motor turns, and which way: drag round the pin, back past the start to turn it the other way. Shift: steps of 90 degrees a second. ⟶ Con qué rapidez gira el motor y hacia dónde: arrastra alrededor del pasador, y vuelve más allá del inicio para que gire al revés. Mayús: pasos de 90 grados por segundo.
Where the force pushes: drag it to another spot, or onto another part to push that one instead. ⟶ Donde empuja la fuerza: arrástralo a otro punto, o a otra pieza para empujar esa.
This force pushes nothing yet. Drag its tail onto the part it should push. ⟶ Esta fuerza todavía no empuja nada. Arrastra su cola a la pieza que debe empujar.
That part cannot move, so nothing would push it. ⟶ Esa pieza no puede moverse, así que nada la empujaría.
Which way and how hard it pushes: drag the head of the arrow. Longer is harder. Shift: whole newtons, in steps of 15°. ⟶ Hacia dónde y con cuánta fuerza empuja: arrastra la punta de la flecha. Más larga, más fuerte. Mayús: newtons enteros, en pasos de 15°.
Which way and how hard it pushes while pressed: drag the head of the arrow. Longer is harder. Shift: whole newtons, in steps of 15°. ⟶ Hacia dónde y con cuánta fuerza empuja mientras se pulsa: arrastra la punta de la flecha. Más larga, más fuerte. Mayús: newtons enteros, en pasos de 15°.
What gets pushed: drag it onto the part that should be pushed. ⟶ Lo que se empuja: arrástralo a la pieza que debe empujarse.
The middle of the ring it keeps the pointer out of: drag it. Shift: steps of 5 cm. ⟶ El centro del círculo del que mantiene fuera al puntero: arrástralo. Mayús: pasos de 5 cm.
How close the pointer may come: drag to make the ring wider or narrower. Shift: steps of 5 cm. ⟶ Cuánto puede acercarse el puntero: arrastra para ensanchar o estrechar el círculo. Mayús: pasos de 5 cm.
Where the copy appears: drag it. Shift: steps of 5 cm. ⟶ Donde aparece la copia: arrástralo. Mayús: pasos de 5 cm.
The point its place is copied from while the scene plays: drag it. Shift: steps of 5 cm. ⟶ El punto del que copia su sitio mientras corre la escena: arrástralo. Mayús: pasos de 5 cm.
Where it is put, counted from the other dot: drag the head of the arrow. Shift: steps of 5 cm. ⟶ Dónde se coloca, contado desde el otro punto: arrastra la punta de la flecha. Mayús: pasos de 5 cm.
What it moves towards: drag it onto another part. ⟶ Hacia lo que se mueve: arrástralo a otra pieza.
It moves towards nothing yet. Drag this onto the part it should move towards. ⟶ Todavía no se mueve hacia nada. Arrastra esto a la pieza hacia la que debe moverse.
How much of the way it goes at each step: near the part is slow, near the target is at once. Drag the bead. Shift: steps of a tenth. ⟶ Qué parte del camino recorre en cada paso: cerca de la pieza es lento, cerca del destino es de golpe. Arrastra la cuenta. Mayús: pasos de una décima.
Where the shape sits in its part: drag it off the middle. Shift: steps of 5 cm. ⟶ Dónde está la forma dentro de su pieza: arrástrala fuera del centro. Mayús: pasos de 5 cm.
How the shape is turned inside its part: drag it round. Shift: steps of 15°. ⟶ Cómo está girada la forma dentro de su pieza: arrástralo en redondo. Mayús: pasos de 15°.
How thick the line is: drag away from it for thicker. Shift: steps of 5 cm. ⟶ El grosor de la línea: arrastra alejándote de ella para engrosarla. Mayús: pasos de 5 cm.
How thick the rope is for bumping into things: drag away from it for thicker. ⟶ El grosor de la cuerda al chocar con las cosas: arrastra alejándote de ella para engrosarla.
How long each piece of the rope is: drag along it. Shorter pieces bend more smoothly. ⟶ Lo que mide cada tramo de la cuerda: arrastra a lo largo de ella. Los tramos cortos doblan con más suavidad.
How much thicker the rope is drawn than it is: drag away from it for more. ⟶ Cuánto más gruesa se dibuja la cuerda de lo que es: arrastra alejándote de ella para más.
Which way this place is turned: what is counted from it turns with it. Shift: steps of 15°. ⟶ Hacia dónde está girado este lugar: lo que se cuenta desde él gira con él. Mayús: pasos de 15°.
Show it on ⟶ Verlo encendido
Show it off ⟶ Verlo apagado
Shows, without playing, how things stand while its button is held or its wire is on. ⟶ Muestra, sin jugar, cómo quedan las cosas mientras se aprieta su botón o su cable está activo.
Back to how it rests, as it is placed. ⟶ Vuelve a como descansa, tal como está colocado.
Where this goes while pressed (or while its wire is on): drag the dashed ring. The solid handle is where it rests. ⟶ Adónde va mientras se aprieta (o mientras su cable está activo): arrastra el aro discontinuo. El punto lleno es donde descansa.
How far it bends while pressed (or while its wire is on): drag it round, past the start to bend the other way. Shift: steps of 15°. ⟶ Cuánto se dobla mientras se aprieta (o mientras su cable está activo): arrástralo en redondo; pasando del punto de partida se dobla al otro lado. Mayús: pasos de 15°.
Where this anchor grips the drawing: drag it over the picture. Right-click to remove it. Shift: steps of 5 cm. ⟶ Por dónde agarra el dibujo esta ancla: arrástrala sobre la figura. Botón derecho para quitarla. Mayús: pasos de 5 cm.
What holds this anchor. Drag it onto another part, a pin or a link’s end; onto the empty page to leave it where you put it. ⟶ Qué sujeta esta ancla. Arrástralo sobre otra pieza, un pasador o la punta de un enlace; sobre la página vacía para dejarla donde la pongas.
Nothing holds this anchor: that spot of the drawing goes here. Drag it onto the part, pin or link’s end that should hold it. ⟶ Nada sujeta esta ancla: ese punto del dibujo va aquí. Arrástralo sobre la pieza, el pasador o la punta de enlace que deba sujetarla.
Remove this anchor ⟶ Quitar esta ancla
The drawing is no longer gripped there. ⟶ El dibujo deja de agarrarse ahí.
Add an anchor here ⟶ Añadir un ancla aquí
One more spot where the drawing is gripped. Then drag its ring onto what should hold it. ⟶ Un punto más por donde agarrar el dibujo. Luego arrastra su aro sobre lo que deba sujetarlo.
Turn the other way ⟶ Girar al revés
The motor turns as fast, the opposite way. ⟶ El motor gira igual de rápido, en sentido contrario.
Push the other way ⟶ Empujar al revés
What pushed its ends apart pulls them together, and the other way round. ⟶ Lo que separaba sus extremos los junta, y al revés.
Let the angle open freely ⟶ Dejar que el ángulo se abra del todo
The angle can be anything; the range is kept for later. ⟶ El ángulo puede ser cualquiera; el margen se guarda para después.
Hold the angle in a range ⟶ Limitar el ángulo a un margen
The angle stays between two arms; drag them on the page. ⟶ El ángulo se queda entre dos brazos; arrástralos en la página.
Open the line ⟶ Abrir la línea
Takes away the stretch from its last corner back to its first. ⟶ Quita el tramo que va de su última esquina a la primera.
Close the line ⟶ Cerrar la línea
Joins its last corner back to its first. ⟶ Une su última esquina con la primera.
Choose a colour. ⟶ Elige un color.
Colour picker ⟶ Selector de color
What a colour swatch opens: the simple picker, or the one with every notation and wide colours. ⟶ Lo que abre una muestra de color: el selector sencillo, o el que tiene todas las notaciones y colores amplios.
Normal picker ⟶ Selector normal
Advanced picker ⟶ Selector avanzado
Switch to the simple picker. ⟶ Cambia al selector sencillo.
Switch to the picker with every notation and wide colours. ⟶ Cambia al selector con todas las notaciones y colores amplios.
Colour space ⟶ Espacio de color
The colours every screen shows. ⟶ Los colores que enseña cualquier pantalla.
The wider colours of newer screens. The field keeps the nearest sRGB colour. ⟶ Los colores más amplios de las pantallas nuevas. El campo guarda el color sRGB más cercano.
Pick from the screen ⟶ Coger de la pantalla
Take a colour from anywhere on the screen. ⟶ Coge un color de cualquier punto de la pantalla.
Picker options ⟶ Opciones del selector
What the hue bar keeps when it changes the hue. ⟶ Lo que la barra de tono conserva al cambiar el tono.
Close and keep the colour (Esc puts the old one back). ⟶ Cierra y se queda con el color (Esc devuelve el anterior).
Saturation and brightness ⟶ Saturación y brillo
Saturation ⟶ Saturación
brightness ⟶ brillo
Drag, or use the arrows (Shift for bigger steps). ⟶ Arrastra o usa las flechas (Mayús para pasos más grandes).
How solid the colour is. ⟶ Lo sólido que es el color.
Hue ⟶ Tono
The hue, round the colour wheel. ⟶ El tono, a lo largo de la rueda de color.
Previous ⟶ Anterior
Previous colour ⟶ Color anterior
Go back to the colour the picker opened with. ⟶ Vuelve al color con el que se abrió el selector.
Clipped ⟶ Recortado
This colour is outside sRGB: the field keeps the nearest colour it can. ⟶ Este color está fuera de sRGB: el campo guarda el más cercano que puede.
Copy OKLCH ⟶ Copiar OKLCH
Copy HSL ⟶ Copiar HSL
Copy RGB ⟶ Copiar RGB
Copy OKLab ⟶ Copiar OKLab
Copy P3 ⟶ Copiar P3
Copy these numbers as a CSS colour. ⟶ Copia estos números como un color de CSS.
Colour value ⟶ Valor del color
Type or paste a colour in any CSS notation. ⟶ Escribe o pega un color en cualquier notación de CSS.
Notation ⟶ Notación
How the colour is written here. ⟶ Cómo se escribe aquí el color.
When changing hue… ⟶ Al cambiar el tono…
Find closest colour ⟶ Buscar el color más cercano
The nearest colour of the new hue. ⟶ El color más cercano del tono nuevo.
Maintain chroma ⟶ Mantener el croma
Keep how colourful it is; the lightness may change. ⟶ Conserva lo vivo que es; la claridad puede cambiar.
Maintain lightness ⟶ Mantener la claridad
Keep how light it is; the colour may fade. ⟶ Conserva lo claro que es; el color puede apagarse.
Lightness, chroma, hue. ⟶ Claridad, croma y tono.
Lightness, chroma and hue, each on a slider: a change of hue keeps the contrast. ⟶ Claridad, croma y tono, cada uno en su deslizador: cambiar el tono conserva el contraste.
Lightness ⟶ Claridad
Chroma ⟶ Croma
Lightness, chroma, hue, in the Evenlab space. ⟶ Claridad, croma y tono, en el espacio Evenlab.
Copy Evenlch ⟶ Copiar Evenlch
Hue, saturation, lightness. ⟶ Tono, saturación y claridad.
Red, green, blue. ⟶ Rojo, verde y azul.
Six letters and numbers. ⟶ Seis letras y números.
Brush ⟶ Pincel
Drag on the page to paint solid mass; paint that touches a part joins it. Hold Shift to keep the stroke straight, or Shift-click to go on in a straight line. [ and ] change the size. ⟶ Arrastra por la página para pintar masa sólida; la pintura que toca una pieza se une a ella. Con Mayús el trazo va recto, y con Mayús y clic sigue en línea recta. [ y ] cambian el tamaño.
Paint opacity ⟶ Opacidad de la pintura
How solid the paint is, in percent. At 100 nothing shows through it. ⟶ Cuánto tapa la pintura, en tanto por ciento. Con 100 no se transparenta nada.
Paint behind ⟶ Pintar por detrás
On: paint goes under what is there. Off: over it. ⟶ Activado: la pintura va por debajo de lo que hay. Desactivado: por encima.
Off: paint goes over what is there. Click to paint under it. ⟶ Desactivado: la pintura va por encima de lo que hay. Haz clic para pintar por debajo.
On: paint goes under what is there. Click to paint over it. ⟶ Activado: la pintura va por debajo de lo que hay. Haz clic para pintar por encima.
Paint as outline ⟶ Pintar en contorno
On: each stroke is one line round its shape. Off: it is filled with its colour. ⟶ Activado: cada trazo es una línea alrededor de su forma. Desactivado: se rellena con su color.
Off: paint is filled with its colour. Click to paint outlines. ⟶ Desactivado: la pintura se rellena con su color. Haz clic para pintar contornos.
On: each stroke is one line round its shape. Click to paint filled. ⟶ Activado: cada trazo es una línea alrededor de su forma. Haz clic para pintar relleno.
Smaller brush ⟶ Pincel más fino
Makes the brush one size smaller. ⟶ Hace el pincel una talla más fino.
Larger brush ⟶ Pincel más grueso
Makes the brush one size larger. ⟶ Hace el pincel una talla más grueso.
Show as outline ⟶ Ver en contorno
What was painted here shows as one line round its shape. ⟶ Lo pintado aquí se ve como una línea alrededor de su forma.
Show filled ⟶ Ver relleno
What was painted here shows filled with its colour. ⟶ Lo pintado aquí se ve relleno de su color.
Smaller brush (with the Brush tool) ⟶ Pincel más fino (con el Pincel)
Larger brush (with the Brush tool) ⟶ Pincel más grueso (con el Pincel)
Paint straight across or down (with the Brush tool) ⟶ Pintar recto en horizontal o vertical (con el Pincel)
Paint a straight line from the last stroke (with the Brush tool) ⟶ Pintar una línea recta desde el último trazo (con el Pincel)
Brush tool (paint solid mass in the Objects scene) ⟶ Herramienta Pincel (pintar masa sólida en la escena de Objetos)
Paint here ⟶ Pintar aquí
Takes the Brush tool: drag on the page to paint solid mass. ⟶ Toma el pincel: arrastra por la página para pintar masa sólida.
Takes the Brush tool: paint that touches this part is joined to it. ⟶ Toma el pincel: la pintura que toque esta pieza se une a ella.
Paint ⟶ Pintar
Marker ⟶ Rotulador
An even line with round ends. ⟶ Un trazo parejo con las puntas redondas.
Nib ⟶ Plumilla
Thins where the stroke goes fast, with short tapers at both ends. ⟶ Se afina donde el trazo va rápido, con un afilado corto en las dos puntas.
Long brush ⟶ Pincel largo
Swells and thins a great deal, with a long thinning tail. ⟶ Engorda y adelgaza mucho, con una cola larga que se va afinando.
Chalk ⟶ Tiza
Square ends and no smoothing: every shake of the hand shows. ⟶ Puntas cuadradas y sin suavizado: se nota cada temblor de la mano.
Leaf ⟶ Hoja
Thin at both ends and full in the middle, however long the stroke. ⟶ Fino en las dos puntas y lleno en el medio, sea cual sea el largo del trazo.
Thinning ⟶ Adelgazamiento
How much speed or pressure changes the width. 0: even all along; below 0: faster is thicker. ⟶ Cuánto cambian el grosor la velocidad o la presión. 0: igual en todo el trazo; por debajo de 0: más rápido es más grueso.
Smoothing ⟶ Suavizado
How much the edges of the stroke are softened. ⟶ Cuánto se suavizan los bordes del trazo.
Streamline ⟶ Estabilizado
How much the stroke is steadied behind the pointer: more leaves out more of the hand’s shake. ⟶ Cuánto se calma el trazo detrás del puntero: más quita más temblor de la mano.
Taper at the start ⟶ Afilado al principio
Over how many pixels the start of the stroke thins to a point. 0: none. ⟶ En cuántos píxeles se afina hasta un pico el principio del trazo. 0: nada.
Taper at the end ⟶ Afilado al final
Over how many pixels the end of the stroke thins to a point. 0: none. ⟶ En cuántos píxeles se afina hasta un pico el final del trazo. 0: nada.
Ease in ⟶ Entrada suave
Ease out ⟶ Salida suave
Ease in-out ⟶ Entrada y salida suaves
How thick the brush is, in pixels on the screen at the page’s own size. ⟶ El grosor del pincel, en píxeles de pantalla con la página a su tamaño.
Brush size ⟶ Tamaño del pincel
The colour of the paint. Alt (Option) click picks it from the page. ⟶ El color de la pintura. Alt (Opción) clic lo toma de la página.
More brush settings ⟶ Más ajustes del pincel
Opacity, paint behind, outlines, thinning, smoothing, tapers, ends and pressure. ⟶ Opacidad, pintar detrás, contornos, adelgazamiento, suavizado, afilados, puntas y presión.
Taper the whole stroke from the start ⟶ Afilar todo el trazo desde el principio
On: the start’s thinning runs over the whole stroke, however long. ⟶ Activado: el afilado del principio recorre todo el trazo, sea cual sea su largo.
Round start ⟶ Principio redondo
On: the stroke starts round. Off: it starts flat. ⟶ Activado: el trazo empieza redondo. Desactivado: empieza plano.
Taper the whole stroke to the end ⟶ Afilar todo el trazo hasta el final
On: the end’s thinning runs over the whole stroke, however long. ⟶ Activado: el afilado del final recorre todo el trazo, sea cual sea su largo.
Round end ⟶ Final redondo
On: the stroke ends round. Off: it ends flat. ⟶ Activado: el trazo acaba redondo. Desactivado: acaba plano.
How pressure (or speed) turns into width: evenly, slowly at first, slowly at the end, or both. ⟶ Cómo pasa la presión (o la velocidad) a grosor: por igual, despacio al principio, despacio al final, o ambas.
Easing of pressure ⟶ Curva de la presión
Pressure from the pen ⟶ Presión del lápiz
On: a pen’s own pressure sets the width. Off, and always with a mouse or a finger: speed does. ⟶ Activado: la presión del lápiz marca el grosor. Desactivado, y siempre con ratón o dedo: la marca la velocidad.
Scripts ⟶ Scripts
Add script ⟶ Añadir script
Edit code ⟶ Editar el código
Rename script ⟶ Renombrar script
Duplicate script ⟶ Duplicar script
Delete script ⟶ Borrar script
Apply script ⟶ Aplicar script
Apply ⟶ Aplicar
Go to the line ⟶ Ir a la línea
Line {n} ⟶ Línea {n}
not applied ⟶ sin aplicar
Script code ⟶ Código del script
A value of this script. ⟶ Un valor de este script.
A script of this scene. ⟶ Un script de esta escena.
The wire names this button or sensor for the script. ⟶ El cable le dice al script qué botón o sensor es.
Edit this script’s code. Right-click for more. ⟶ Editar el código de este script. Clic derecho para más.
Opens its code. ⟶ Abre su código.
Gives it another name, here and on the parts that use it. ⟶ Le da otro nombre, aquí y en las piezas que lo usan.
Makes another script with the same code. ⟶ Hace otro script con el mismo código.
Deletes it, and takes it off the parts that use it. ⟶ Lo borra, y lo quita de las piezas que lo usan.
Opens the code at the line that stopped. ⟶ Abre el código en la línea que se paró.
Code that runs with this scene. A script put on a part gives it something of its own to do. ⟶ Código que se ejecuta con esta escena. Un script puesto en una pieza le da algo propio que hacer.
Writes a new script that turns its part, ready to change. ⟶ Escribe un script nuevo que hace girar su pieza, listo para cambiarlo.
These scripts are not running: you have not said yes to them. ⟶ Estos scripts no se están ejecutando: no les has dado permiso.
Drag to move. The corner below changes the size. ⟶ Arrastra para mover. La esquina de abajo cambia el tamaño.
Checks the code, keeps it in the scene and starts the scene again with it (Ctrl or Cmd + Enter). ⟶ Comprueba el código, lo guarda en la escena y vuelve a empezarla con él (Ctrl o Cmd + Intro).
Close the code (Esc). ⟶ Cerrar el código (Esc).
This script was built elsewhere: what runs is its built code. Applying replaces it with what is written here. ⟶ Este script se montó en otro sitio: lo que se ejecuta es su código ya montado. Al aplicar, lo sustituye lo que escribas aquí.
Your changes that were not applied are back. ⟶ Han vuelto tus cambios sin aplicar.
This script has changes that are not applied. Discard them? ⟶ Este script tiene cambios sin aplicar. ¿Descartarlos?
A new name for the script “{n}”: ⟶ Nuevo nombre para el script «{n}»:
1 part uses the script “{n}”. Delete it? It comes off that part. ⟶ 1 pieza usa el script «{n}». ¿Borrarlo? Se le quitará a esa pieza.
{c} parts use the script “{n}”. Delete it? It comes off those parts. ⟶ {c} piezas usan el script «{n}». ¿Borrarlo? Se les quitará a esas piezas.
The script “{n}” needs this one: change that first. ⟶ El script «{n}» necesita este: cambia eso primero.
That script is not in the scene any more. ⟶ Ese script ya no está en la escena.
The scene is not ready: try again. ⟶ La escena aún no está lista: prueba otra vez.
Imports cannot be used in a script. ⟶ En un script no se puede usar import.
The script must export one object: export default { … }. ⟶ El script tiene que exportar un objeto: export default { … }.
Only one export: export default { … }. ⟶ Solo puede haber un export: export default { … }.
The code cannot be read here: {m} ⟶ El código no se puede leer aquí: {m}
The script stopped while being read: {m} ⟶ El script se paró al leerlo: {m}
The name must be written as plain text: name: 'spin'. ⟶ El nombre tiene que estar escrito como texto: name: 'spin'.
A name can hold letters, numbers, spaces, _ and -, and begins with a letter. ⟶ Un nombre puede llevar letras, números, espacios, _ y -, y empieza por una letra.
Another script already has the name “{n}”. ⟶ Otro script ya se llama «{n}».
“{n}” is a built-in component: choose another name. ⟶ «{n}» es un componente propio del editor: elige otro nombre.
{k} must be a function. ⟶ {k} tiene que ser una función.
systems must be a list of passes, each with a run. ⟶ systems tiene que ser una lista de pasadas, cada una con su run.
impacts must be true or false. ⟶ impacts tiene que ser true o false.
{k} must be a list of names. ⟶ {k} tiene que ser una lista de nombres.
requires names “{n}”, which is not a component. ⟶ requires nombra «{n}», que no es un componente.
props must be a group of fields: { … }. ⟶ props tiene que ser un grupo de campos: { … }.
kinds must be a group: { field: 'kind' }. ⟶ kinds tiene que ser un grupo: { campo: 'tipo' }.
kinds names “{f}”, which is not a field. ⟶ kinds nombra «{f}», que no es un campo.
The starting value of “{f}” is not a number that can be kept. ⟶ El valor inicial de «{f}» no es un número que se pueda guardar.
The list “{f}” is empty: say its kind in kinds. ⟶ La lista «{f}» está vacía: di su tipo en kinds.
The field “{f}” has no starting value: say its kind in kinds. ⟶ El campo «{f}» no tiene valor inicial: di su tipo en kinds.
There is no field kind “{k}”. The kinds are: {all}, and lists. ⟶ No hay un tipo de campo «{k}». Los tipos son: {all}, y las listas.
The starting value of “{f}” does not fit the kind “{k}”. ⟶ El valor inicial de «{f}» no encaja con el tipo «{k}».
The items of the list “{f}” are not all of one kind. ⟶ Los elementos de la lista «{f}» no son todos del mismo tipo.
A field name cannot hold “.” or “[”. ⟶ El nombre de un campo no puede llevar «.» ni «[».
These scripts cannot run together: {m} ⟶ Estos scripts no pueden ejecutarse juntos: {m}
The script “{n}” cannot be read. ⟶ El script «{n}» no se puede leer.
The built code this file came with cannot be read, so it cannot be kept beside yours. Delete the file’s scripts first. ⟶ El código montado que traía este archivo no se puede leer, así que no puede quedarse junto al tuyo. Borra antes los scripts del archivo.
Scenes ⟶ Escenas
The other scenes this file holds: the ones its copies show. ⟶ Las otras escenas que guarda este archivo: las que muestran sus copias.
unused ⟶ sin uso
No copy of this scene is on the page, or inside a scene that is: nothing shows it or puts it in play. ⟶ Ninguna copia de esta escena está en la página, ni dentro de una escena que lo esté: nada la muestra ni la pone en juego.
Delete scene ⟶ Borrar escena
Takes this scene out of the file, with the drawings and sounds only it has. Undo brings it back. ⟶ Quita esta escena del archivo, con los dibujos y sonidos que solo ella tiene. Deshacer la devuelve.
Delete unused scenes ⟶ Borrar escenas sin uso
Takes every scene nothing uses out of the file, in one step. Undo brings them back. ⟶ Quita del archivo, en un solo paso, todas las escenas que nada usa. Deshacer las devuelve.
1 copy ⟶ 1 copia
# copies ⟶ # copias
put in play by 1 part ⟶ 1 pieza la pone en juego
put in play by # parts ⟶ # piezas la ponen en juego
on this page ⟶ en esta página
inside ⟶ dentro de
inside the unused ⟶ dentro de la escena sin uso
Whole copy ⟶ Copia entera
Goes back to the copy as a whole. Escape does the same. ⟶ Vuelve a la copia entera. Escape hace lo mismo.
A part inside the copy. Its name in the file: ⟶ Una pieza de dentro de la copia. Su nombre en el archivo:
in this copy ⟶ en esta copia
What you change here is this copy’s own: the scene and its other copies stay as they are. ⟶ Lo que cambies aquí es solo de esta copia: la escena y sus otras copias se quedan como están.
Changes in this copy ⟶ Cambios de esta copia
Parts of this copy ⟶ Piezas de esta copia
Pick on the page ⟶ Elegir en la página
Click a part of this copy on the page to see its values. ⟶ Haz clic en la página en una pieza de esta copia para ver sus valores.
This copy changes nothing. ⟶ Esta copia no cambia nada.
Shows this part’s values: what you change there is this copy’s own. ⟶ Muestra los valores de esta pieza: lo que cambies ahí es solo de esta copia.
Scene: ⟶ Escena:
this copy: ⟶ esta copia:
Added by this copy ⟶ Añadido por esta copia
ticked ⟶ marcado
unticked ⟶ sin marcar
Apply to the scene ⟶ Llevar a la escena
Makes it the scene’s own value: every copy gets it, and this one no longer changes it. ⟶ Pasa a ser el valor de la escena: lo reciben todas las copias y esta deja de cambiarlo.
It names a part outside the scene, so the scene cannot hold it. ⟶ Nombra una pieza de fuera de la escena, así que la escena no puede guardarlo.
Puts the scene’s value back in this copy. ⟶ Devuelve a esta copia el valor de la escena.
Reset all ⟶ Restablecer todo
Puts every value back as the scene has it: this copy then changes nothing. ⟶ Devuelve todos los valores a como los tiene la escena: la copia ya no cambia nada.
This copy’s own value ⟶ Valor propio de esta copia
Back to the scene’s value ⟶ Volver al valor de la escena
Reset value ⟶ Restablecer valor
Reset all values ⟶ Restablecer todos los valores
Not one copy’s own: drag them inside the scene. ⟶ No son propios de una copia: arrástralos dentro de la escena.
A drawing’s faces are shared by every copy: draw on them inside the scene. ⟶ Las caras de un dibujo las comparten todas las copias: dibuja en ellas dentro de la escena.
A copy cannot be without something its scene gives the part: take it away inside the scene, or ungroup the copy. ⟶ Una copia no puede quedarse sin algo que su escena da a la pieza: quítalo dentro de la escena o desagrupa la copia.
A copy cannot leave empty a value that its scene sets. ⟶ Una copia no puede dejar vacío un valor que su escena fija.
A copy cannot be without one of its scene’s parts: ungroup the copy, or delete the part inside the scene. ⟶ Una copia no puede quedarse sin una pieza de su escena: desagrupa la copia o borra la pieza dentro de la escena.
Panel height ⟶ Alto del panel
Drag to raise or lower the panel. A tap goes to the next height. ⟶ Arrastra para subir o bajar el panel. Un toque pasa a la siguiente altura.
Close the editor ⟶ Cerrar el editor
`,h=e=>String(e??"").replace(/\s+/g," ").trim(),l=new Map;for(const e of p.split(`
`)){const o=e.indexOf(" ⟶ ");o>0&&l.set(h(e.slice(0,o)),e.slice(o+3).trim())}const d=()=>state.uxSettings?.lang==="es",f="Drag sideways to change (Shift = faster, Alt = finer).",x="Arrastra de lado para cambiarlo (Mayús = más rápido, Alt = más fino).";state.uxT=n;const w=["data-help","placeholder","title","aria-label"],u=new WeakMap,v=new WeakMap,y="script, style, textarea, code, kbd, svg, #container, .ux-event-sentence, .scene-gallery-card, #blockSelect, #sceneSelect, .ux-plist-text, .dx-user, .ux-tl-text, .ux-trash-name, .ux-pal-item .ux-pal-label-raw",k=y.replace("textarea, ","");let c=!1;const z=new MutationObserver(e=>{if(!(c||!d())){c=!0;try{for(const o of e)if(o.type==="characterData")g(o.target,!0);else if(o.type==="attributes")m(o.target,!0);else for(const t of o.addedNodes)j(t,!0)}finally{c=!1}}});state.uxOnSetting?.(e=>{e==="lang"&&b()}),d()&&b(),state.ux=Object.assign(state.ux||{},{t:n,applyLanguage:b,esDictionary:l,enText:S})}catch(p){console.error("editor-i18n failed:",p)}
