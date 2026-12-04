# Propuesta: prefabs y un sitio para cada ajuste

Preparada entre tres sesiones: Spaghetti, Objetos y Editor UX. Es para aceptarla o corregirla; todavía no hay nada construido.

## 1. Qué es un prefab

Un objeto complejo (grifo, olla con agua, mando con fuego, paquete con su tira y su contenido, espaguetis, plato) que se diseña una vez, se guarda en una biblioteca y se coloca en cualquier escena, las veces que quieras.

Usamos la forma de documento del motor draw (leída de sus escenas guardadas), en vez de inventar otra:

- **Un prefab es una escena** dentro de un documento-biblioteca. Las entidades se describen por sus componentes (`transform`, `pinJoint`, `bend`, `polygonCollider`, `physicsBody`, `collision`…). Si el significado coincide, se usa su mismo nombre.
- **Colocarlo** es una entidad con `instance{scene, at, rotation, scale, overrides}`. `overrides` cambia cualquier propiedad de una pieza interna sin tocar el prefab. Así coloca él un pájaro 7 veces.
- **`exposed`** son las pocas propiedades que el prefab muestra hacia fuera: el texto del paquete, el valor del mando, el caudal del grifo. Son lo único que aparece al seleccionar una instancia. Con clic derecho vuelven al valor del prefab.
- **`connections`** son los cables declarados, no programados. Por ejemplo, `mando.valor → fuego.calor`, con un mapa opcional de rango y curva. Lo que depende de la cercanía es comportamiento del componente, no un cable: el fuego calienta lo que esté encima.
- **Nuestros componentes**, los que su motor no tiene:
  - cuerpos: `rigidShell`, `softFilm`, `strand` y `tearSeam` (letter-world)
  - agua y fuego: `liquid` (agua de text-water), `container`, `heater`
  - comportamiento: `source` (emite letras o agua), `cookable`
  - control: `control` (girar o arrastrar da un valor; es su `inputMapping` ampliado)
  - texto: `text{es, en}`, que crea letras reales en el mundo; las letras siguen siendo físicas.
- **Materiales**: una biblioteca compartida. Cada material es un asset (agarre, mano, masa, rigidez, rozamiento, flotación, rasgado…) y cada pieza lo referencia con sus propios ajustes.
- **Estilo de la casa**: sus dibujos son caras rellenas de color y los nuestros no. Hay una variante `drawing{strokes}`, una sola línea de tinta, con el grosor que manda la escena y escalado con la pantalla. Nunca se guardan píxeles.
- **Tamaños y pantallas**: las medidas van en unidades del dibujo, así que todo escala como una sola imagen. Cada instancia tiene su colocación normal (ancho) más `layouts.tall` (móvil de pie) y `layouts.low` (móvil tumbado). La escena elige cuál según la forma de la pantalla. No se copia la escena por cada pantalla.
- **Ids legibles** (`olla`, `olla/agua`, `mando`) y un `rev` por prefab, para que las copias guardadas se actualicen igual que hoy.

Con la misma forma de documento, las escenas del editor draw podrían importarse más adelante. Nuestros cuerpos (agua, film, rasgado) siguen siendo nuestros.

## 2. El editor

- **Añadir a la escena** muestra la biblioteca de prefabs.
- **Colocar en la escena**: tiradores sobre el dibujo para mover, escalar y girar, con el mismo aspecto y las mismas guías de alineado que el gizmo de párrafos.
- **Qué pantalla estás colocando**: una lista propia (no nativa) en la primera fila: *Ancho / Móvil / Móvil tumbado*. El móvil también se puede editar desde la vista previa de teléfono.
- **"Guardar como prefab"** a partir de algo ya colocado.
- **Editor de prefab**: dibujar la forma con la herramienta de tinta, elegir material, rellenar los textos y decidir qué se expone.

## 3. Dónde va cada cosa que hoy no está en el editor

Regla: lo que es de un objeto va en su prefab; lo que es de toda la escena, en el panel de la escena; el aspecto del texto, en la sección Página, para todos los juegos. Ningún ajuste aparece en dos sitios.

| Ajuste | Sitio |
|---|---|
| Fuente, negrita, color de tinta | Escena → **Página**, como un "estilo de texto" común a todos los juegos. Usa el mismo selector de fuente que el párrafo y el mismo control de color que el color de página. Tapeworm se mudará ahí más adelante. |
| Posición y tamaño de cada objeto en cada pantalla | Herramienta de colocación de prefabs, con tiradores. Nada de filas de números. |
| La forma de la olla | Propiedad del prefab olla. |
| Burbujas (tiempo de aparecer y de explotar, subida, cuántas caben, ritmo en hervor fuerte), cuánto más fuerte hierve el máximo, vapor, velocidad del derrame, olas y suavizado de la superficie | Prefab **olla + agua** |
| Velocidad del chorro al máximo | Prefab **grifo**. Goteo, grumos o chorro ya dependen de cuánto abres el grifo, sin campo propio. |
| Número de clics del mando | Prefab **mando** |
| Fuerza de la mano | Panel de la escena: es tu mano, vale para todo. |
| Materiales en español | Cada ayuda pasa a ser una sola frase traducida, y el nombre del material va en el título de su grupo. |

**Mientras no existan los prefabs**, los ajustes de olla, grifo y mando van en el panel de Spaghetti, en grupos plegados, con nombres de clave que no cambiarán al mudarlos.

El panel queda así, de arriba abajo:

1. Reiniciar y ×
2. Textos
3. Agua y calor
4. Burbujas y vapor (plegado)
5. Chorro y derrame (plegado)
6. Mundo: gravedad, parallax, fuerza de la mano, tamaño de letra, grosor de línea, sonido
7. Materiales

## 4. Orden de trabajo

1. Fuente, negrita y tinta a la sección Página. Grupos del panel de Spaghetti con los ajustes que faltan, y su español. Es rápido y sirve ya.
2. Escribir el esquema del documento de prefabs.
3. Portar **un** par desde pasta.js, el mando y el fuego unidos por un cable. Demostrar con capturas que las tres pantallas quedan idénticas a hoy.
4. Portar el resto de la cocina.
5. Editor: biblioteca, tiradores por pantalla, "Guardar como prefab" y editor de prefab con trazo.
6. Opcional y al final: importar escenas del editor draw.

Se reparte así:

- Spaghetti: portar la cocina y los componentes de cuerpos y agua.
- Objetos: el esquema y la compatibilidad con el editor draw.
- Editor UX: los tiradores, la biblioteca, el panel y el español.
