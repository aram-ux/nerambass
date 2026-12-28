# Nerambass

Muziek maken in de browser, in de geest van FL Studio en Ableton: stappenraster, pianorol, eigen samples, synth, arrangement en mixer. Met 30 eigen demo's in zes EDM-genres.

## Starten

Geen build of installatie nodig:

    python3 -m http.server 8000

Open daarna http://localhost:8000.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `index.html` | Pagina en opmaak |
| `audio.js` | Klankmotor: drumgenerator, samplebewerking, synth, mixer, export naar WAV en zip |
| `songs.js` | Klankpresets en de drie startnummers |
| `demos.js` | De 30 demo's en de functie die er projecten van bouwt |
| `app.js` | Bediening, afspelen en opslag in de browser |

## Goed om te weten

- Projecten en samples staan in de browser (IndexedDB), niet op een server.
- Bewaren als MP3, WAV of project gebruikt de downloadfunctie van claude.ai en werkt daarbuiten nog niet.
- De MP3-module (lamejs) wordt van een CDN geladen.
- De opslag en het projectformaat heten intern nog `muziekstudio`. Laat dat zo: anders is eerder bewaard werk onvindbaar.
- De galm moet dezelfde samplefrequentie hebben als het toestel, anders start het geluid niet.
