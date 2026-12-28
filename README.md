# PeelType

PeelType is an editor and framework for experimental interactive typography. It treats text like physical material: letters can be peeled, pulled, shaken, tied together, attracted by force fields, and used to tell a story.

It began as the engine for **[Peel After Reading](https://clovelt.github.io/PeelType/tirita.html?tirita)**, a personal interactive story about meeting someone deeply. Now it has 25+ scenes, and an editor to remix them or make your own.

<h1 align="center">
  <a href="https://clovelt.github.io/PeelType/tirita.html">▶️ PLAY HERE (PC/Mobile)</a> / <a href="https://youtu.be/m9ygPuZ19MY">Watch video showcase</a>
</h1>

<p align="center">
  <a href="https://clovelt.github.io/PeelType/tirita.html">
    <img src="docs/media/peel_after_reading_gameplay.gif" alt="PeelType gameplay preview" width="680">
  </a>
</p>

## What you can do

- Peel text letter by letter, by word, syllable, or only vowels or consonants.
- Bend text along paths and shapes, bury it under the page, tie it, tangle it, or censor it.
- Add force fields, particles, sound, timed buttons, branching and events.
- Build your scene in the browser with a live editor, on a computer or a phone, and publish it as a web page.

## Visual Mechanics

PeelType has around 30 distinct mechanics built around interacting with text - like the [censor] tag, which lets you obscure text and makes you peel the overlay instead of the letters themselves.

<p align="center">
  <img src="docs/media/censor.gif" alt="Peeling censorship from text" width="560">
</p>

Force fields can pull, repel, orbit, or disturb letters while the player peel them.

<p align="center">
  <img src="docs/media/3_forces.gif" alt="Force fields affecting peelable letters" width="560">
</p>

Letters can move through custom paths, so paragraphs can behave like drawn objects instead of regular lines.

<p align="center">
  <img src="docs/media/3_loop.gif" alt="Looping drawn text path" width="520">
</p>

Motion systems let letters orbit or float, given by triggers or targetting specific blocks.

<p align="center">
  <img src="docs/media/orbit.gif" alt="Orbiting loose letters" width="560">
</p>

Constraints can tether letters and blocks together, making text behave like a connected physical structure.

<p align="center">
  <img src="docs/media/constraints.gif" alt="Constrained peelable text" width="560">
</p>

Selective peel modes can let you peel vowels, consonants, syllables (English & Spanish supported) and punctuation specifically.

<p align="center">
  <img src="docs/media/selective.gif" alt="Selective peel modes" width="560">
</p>

Fade letters ahead to build a specific narrative for your story, or add narrative branching to build your own choose-your-own-adventure games.

<p align="center">
  <img src="docs/media/fade.gif" alt="Meaning shift and fade reveal" width="520">
</p>

## The editor

Choose a scene, change it and peel it, all in the same page.

<p align="center">
  <img src="docs/media/2_editorOverview.gif" alt="Editor overview" width="560">
</p>

<p align="center">
  <img src="docs/media/editorPanel.gif" alt="Editor panel" width="520">
</p>

<p align="center">
  <img src="docs/media/peel_after_reading_spoilerOverview.gif" alt="Peel After Reading technical spoiler overview" width="560">
</p>

<p align="center">
  <img src="docs/media/peel_after_reading_gameplay_pt2.gif" alt="Peel After Reading gameplay excerpt" width="560">
</p>

## This repository

This is the published version, built from the source code, which is private. To play or edit, use the [web page](https://clovelt.github.io/PeelType/tirita.html): there is nothing to install.

## Learn more

- [The editor](docs/editor.md)

## License

**No commercial use.** Any commercial use needs my explicit written permission. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md).

## Credits

Created by **[Gustavo Chico](https://gustavochico.com/)**. The censorship-peeling and meaning-shift ideas came from [StuffedWombat](https://stuffedwomb.at).

If you make something with PeelType, please credit it and [send it to me](https://gustavochico.com/). I would love to see it.
