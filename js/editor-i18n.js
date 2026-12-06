// The editor in Spanish (eval'd last, after editor-tools.js; same scope).
// Settings → Language → Español translates the editor's own words: labels, section titles,
// buttons, menus, tooltips and placeholders. The scene and its text are never touched.
try {

// English ⟶ Spanish, one per line
const UX_ES_SRC = `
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
Import a Mario scene… ⟶ Importar una escena de Mario…
A scene.json from Mario von Rickenbach’s draw engine, or one of his PNGs with the scene inside. It joins your objects; its colours, sounds and scripts stay out. You can also drop the file here. ⟶ Un scene.json del motor de dibujo de Mario von Rickenbach, o uno de sus PNG con la escena dentro. Se suma a tus objetos; sus colores, sonidos y scripts se quedan fuera. También puedes soltar el archivo aquí.
Imported ⟶ Importado
That image has no scene inside. ⟶ Esa imagen no lleva ninguna escena dentro.
That file is not a scene from Mario’s draw engine. ⟶ Ese archivo no es una escena del motor de dibujo de Mario.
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
`;
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const UX_ES = new Map();
for (const line of UX_ES_SRC.split('\n')) {
  const i = line.indexOf(' ⟶ ');
  if (i > 0) UX_ES.set(norm(line.slice(0, i)), line.slice(i + 3).trim());
}
const isEs = () => state.uxSettings?.lang === 'es';
const UX_DRAG_HINT = 'Drag sideways to change (Shift = faster, Alt = finer).';
const UX_DRAG_HINT_ES = 'Arrastra de lado para cambiarlo (Mayús = más rápido, Alt = más fino).';
// the same text in Spanish when the editor is in Spanish (unknown text stays as it is)
function uxT(s) {
  if (!isEs() || s == null) return s;
  const key = norm(s);
  const hit = UX_ES.get(key);
  if (hit !== undefined) return hit;
  // a trailing ↻ / … / : is kept around a known phrase
  const m = /^(.*?)([\s↻…:]+)$/.exec(key);
  if (m && UX_ES.has(m[1])) return UX_ES.get(m[1]) + m[2];
  // number fields carry the drag hint after their own help
  if (key.endsWith(UX_DRAG_HINT)) {
    const head = key.slice(0, -UX_DRAG_HINT.length).trim();
    return `${head ? `${uxT(head)} ` : ''}${UX_DRAG_HINT_ES}`;
  }
  return s;
}
state.uxT = uxT;

// ── The DOM: every text node and help attribute of the editor's own interface ──
const UX_ATTRS = ['data-help', 'placeholder', 'title', 'aria-label'];
const uxOrigText = new WeakMap(); // text node → English
const uxOrigAttr = new WeakMap(); // element → { attr: English }
const UX_SKIP = 'script, style, textarea, code, kbd, svg, #container, .ux-event-sentence, .scene-gallery-card, #blockSelect, #sceneSelect, .ux-plist-text, .ux-tl-text, .ux-trash-name, .ux-pal-item .ux-pal-label-raw';
function uxSkip(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  return !el || Boolean(el.closest(UX_SKIP));
}
// a text field's own placeholder / tooltip is translated (its text never is)
const UX_SKIP_ATTR = UX_SKIP.replace('textarea, ', '');
function uxSkipAttr(el) { return Boolean(el.closest(UX_SKIP_ATTR)); }
function uxTranslateText(node, toEs) {
  if (uxSkip(node)) return;
  const cur = node.data;
  let en = uxOrigText.get(node);
  if (en === undefined || (toEs && cur !== uxT(en) && cur !== en)) en = cur; // new English from the page
  if (!toEs) { if (uxOrigText.has(node) && cur !== en) node.data = en; return; }
  const key = norm(en);
  if (!key || !/[A-Za-z]/.test(key)) return;
  const es = uxT(key);
  if (es === key) return;
  uxOrigText.set(node, en);
  const lead = en.match(/^\s*/)[0], trail = en.match(/\s*$/)[0];
  const next = lead + es + trail;
  if (cur !== next) node.data = next;
}
function uxTranslateAttrs(el, toEs) {
  if (uxSkipAttr(el)) return;
  let orig = uxOrigAttr.get(el);
  for (const a of UX_ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const cur = el.getAttribute(a);
    let en = orig?.[a];
    if (en === undefined || (toEs && cur !== uxT(en) && cur !== en)) en = cur;
    if (!toEs) { if (orig?.[a] !== undefined && cur !== en) el.setAttribute(a, en); continue; }
    const es = uxT(en);
    if (es === en) continue;
    if (!orig) { orig = {}; uxOrigAttr.set(el, orig); }
    orig[a] = en;
    if (cur !== es) el.setAttribute(a, es);
  }
}
function uxTranslateTree(root, toEs) {
  if (!root) return;
  if (root.nodeType === 3) { uxTranslateText(root, toEs); return; }
  if (root.nodeType !== 1 || uxSkipAttr(root)) return;
  uxTranslateAttrs(root, toEs);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && n.matches(UX_SKIP_ATTR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) uxTranslateText(n, toEs);
    else uxTranslateAttrs(n, toEs);
  }
}
let uxApplying = false;
const uxObserver = new MutationObserver((muts) => {
  if (uxApplying || !isEs()) return;
  uxApplying = true;
  try {
    for (const mu of muts) {
      if (mu.type === 'characterData') uxTranslateText(mu.target, true);
      else if (mu.type === 'attributes') uxTranslateAttrs(mu.target, true);
      else for (const n of mu.addedNodes) uxTranslateTree(n, true);
    }
  } finally { uxApplying = false; }
});
function uxApplyLanguage() {
  const es = isEs();
  document.documentElement.classList.toggle('ux-lang-es', es);
  uxObserver.disconnect();
  uxApplying = true;
  try { uxTranslateTree(document.body, es); } finally { uxApplying = false; }
  if (es) uxObserver.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: UX_ATTRS });
}
state.uxOnSetting?.((key) => { if (key === 'lang') uxApplyLanguage(); });
if (isEs()) uxApplyLanguage();
state.ux = Object.assign(state.ux || {}, { t: uxT, applyLanguage: uxApplyLanguage, esDictionary: UX_ES });

} catch (err) {
  console.error('editor-i18n failed:', err);
}
