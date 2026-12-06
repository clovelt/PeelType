# Editor: ordenado por cómo se crea una escena

Propuesta de la sesión Editor UX, 6 dic 2026. Se va construyendo por partes; cada parte se sube cuando está probada.

## Lo que falla hoy

1. **El editor no sabe qué tipo de escena tienes.** En Espaguetis (sin párrafos) abre en Contenido con «Bloque / Texto / Pelado», que ahí no hacen nada. Lo que sí importa (la cocina) está al fondo de la pestaña Escena.
2. **Las pestañas no siguen el orden de trabajo.** Hoy van Contenido → Diseño → Comportamiento → Escena. Pero una escena se crea al revés: primero la página y el estilo, luego qué hay en ella, luego qué dice cada cosa, luego qué hace, y al final se prueba.
3. **No hay herramientas.** Mover, dibujar, añadir texto y colocar objetos están repartidos en paneles (gizmos de párrafo, «Ilustración», el trazo de «Dibujar texto», los tiradores de Objetos). No hay una forma única de decir «ahora dibujo» o «ahora muevo».
4. **Probar la escena es incómodo.** Con el editor abierto, los gizmos y los tiradores tapan la escena. Para jugarla hay que cerrar el editor.
5. **Los objetos de un juego no se pueden diseñar.** Se pueden mover por pantalla, pero no añadir uno de una biblioteca, dibujar uno nuevo ni guardar uno como prefab. Sus textos y materiales están en el panel de la escena, lejos del objeto.
6. **Dibujar no tiene un trazo bueno.** Los trazos de tinta se hacen punto a punto o con un lápiz básico.

## La propuesta

### Una barra de herramientas sobre la página

Vertical, a la izquierda, al lado de la escena (el panel sigue a la derecha). Un botón por herramienta, un icono de línea, una letra cada una. La activa se ve rellena. Se arrastra por el asa y se pega de pie al borde de la ventana. Copia el estilo de la barra de anotaciones de Tavo Notes, pero con los controles propios del editor.

| Herramienta | Tecla | Qué hace |
|---|---|---|
| Probar | `P` | La escena se juega tal cual: sin gizmos ni tiradores. El panel se queda abierto. |
| Seleccionar | `V` | Clic en un párrafo o en un objeto: lo selecciona, con sus tiradores. El panel salta a lo que has seleccionado. |
| Texto | `T` | Clic en la página: un párrafo nuevo ahí. Solo en escenas de párrafos. |
| Dibujar | `D` | Trazo de tinta a mano alzada (perfect-freehand), siempre una sola línea del grosor de la escena, sin rellenos ni colores. En un párrafo, a su ilustración. En un juego, un objeto de dibujo nuevo. |
| Borrar | `E` | Pasar por encima de un trazo lo borra. |
| Colocar | `O` | Abre la biblioteca de objetos; clic en la página pone uno. Solo en juegos. |

Deshacer y rehacer van al pie de la barra. Esc vuelve a Seleccionar. Las teclas no actúan mientras escribes, y se pueden cambiar en Ajustes › Atajos.

### Pestañas en el orden de trabajo

**Escena → Objetos → Texto → Comportamiento**

- **Escena**: página, estilo de letra (Letras), color y fondo, cámara, lo que se añade a toda la escena.
- **Objetos** (solo en juegos): la pantalla que estás colocando, la lista de objetos y el inspector del seleccionado. El inspector muestra solo lo que su prefab expone: sus textos, su material y sus ajustes. Los textos del panel de Espaguetis se mudan aquí, a su objeto (el mando, la tira, los espaguetis…).
- **Texto** (solo en escenas de párrafos): bloque, texto, pelado, fuente y color del párrafo. Junta lo que hoy está repartido entre Contenido y Diseño.
- **Comportamiento**: dinámica, eventos, botón temporizado, modificadores y lo que se añade al párrafo. En un juego, los ajustes del juego que no son de un objeto (gravedad, mano, sonido).

El editor abre en la pestaña que tiene sentido: Objetos en un juego, Texto en una escena de párrafos. Una pestaña sin nada que hacer no aparece.

### Objetos: de la biblioteca al prefab

1. **Biblioteca** en «Añadir a la escena» y en la herramienta Colocar: los prefabs de serie y los tuyos. Cada uno con su miniatura dibujada con sus propios trazos.
2. **Colocar**: el objeto se copia en la escena (`from: { library, scene, rev }`) y queda seleccionado con sus tiradores.
3. **Guardar como prefab**: clic derecho en un objeto. Se guarda en tu biblioteca con sus cambios.
4. **Editor de prefab**: doble clic en un objeto. Se abre él solo en la página: dibujas su forma (Dibujar), eliges su material, escribes sus textos y marcas qué expone. Volver aplica el cambio a la escena.
5. **Importar del editor draw**: en Exportar › Importar, un archivo del editor draw se convierte en una escena con sus objetos (`js/draw-import.js`).

## Orden de construcción

1. La barra con Probar, Seleccionar y Colocar, sobre lo que ya existe (gizmos de párrafo y tiradores de objetos).
2. Las pestañas por orden de trabajo, y que el editor sepa qué tipo de escena tiene.
3. El inspector de objetos, con los textos y materiales en su objeto.
4. Dibujar y Borrar con perfect-freehand. Primero en ilustraciones de párrafo; en juegos cuando el juego sepa dibujar objetos de dibujo sueltos (se lo pido a Espaguetis).
5. La biblioteca y Guardar como prefab.
6. El editor de prefab.
7. Importar del editor draw.

Cada parte se prueba en el navegador sin interfaz (escritorio y móvil, español e inglés) y se sube por separado.
