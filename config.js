// Address of the NeuralSound studio: a local app for Windows that runs on the
// visitor's own PC and listens on 127.0.0.1:23765. The public site only links
// to it. Change this single line if the studio is ever served from the Internet.
window.NEURSLSOUND_STUDIO = "http://127.0.0.1:23765/";

// Demos de audio del hero y del comparador «La idea → La canción».
// Cuando tengas los másters de Higgsfield, guárdalos en /media/demos/ con estos
// nombres exactos (idea.mp3 y song.mp3) o cambia aquí la ruta. También valen
// otros formatos de audio (wav, ogg, m4a). Si un archivo falta o no carga,
// la web usa la síntesis en directo como respaldo (no se rompe nada).
// Usa null o "" en un hueco para forzar la síntesis en ese botón.
window.NEURSLSOUND_DEMOS = {
  idea: "/media/demos/idea.mp3",
  song: "/media/demos/song.mp3"
};

// Reproductor del hero: canciones reales creadas por el dueño en el estudio
// NeuralSound (modelo ACE-Step), en inglés y en español. Son extractos de 30 s
// masterizados a −14 LUFS (scripts/make_hero_tracks.py). La lista se pinta en el
// hero (#listen-player): botón «Escucha NeuralSound», play/pausa, anterior,
// siguiente y píldoras para saltar a cualquier canción.
// Si la lista falta o está vacía, el hero usa la demo de 10 s (NEURSLSOUND_DEMOS).
window.NEURSLSOUND_TRACKS = [
  { title: "Sun is rising over the bay", tag: "Reggae", lang: "EN", src: "/media/demos/songs/01-sun-is-rising.mp3", cover: "/media/demos/songs/cover-1.webp" },
  { title: "Dark techno, 140 BPM", tag: "Techno industrial", lang: "EN", src: "/media/demos/songs/02-dark-techno-140.mp3", cover: "/media/demos/songs/cover-2.webp" },
  { title: "No signal", tag: "Emo trap instrumental", lang: "EN", src: "/media/demos/songs/03-no-signal.mp3", cover: "/media/demos/songs/cover-3.webp" },
  { title: "Ellos quieren que trabajes.", tag: "Trap oscuro", lang: "ES", src: "/media/demos/songs/04-ellos-quieren-que-trabajes.mp3", cover: "/media/demos/songs/cover-4.webp" },
  { title: "Yeah, yeah", tag: "R&B trap", lang: "ES", src: "/media/demos/songs/05-yeah-yeah.mp3", cover: "/media/demos/songs/cover-5.webp" },
  { title: "Voy flotando", tag: "Ambient · pads", lang: "ES", src: "/media/demos/songs/06-voy-flotando.mp3", cover: "/media/demos/songs/cover-6.webp" }
];
