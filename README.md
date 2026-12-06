# Meridian · Kept flight exports

Open Meridian.html in a desktop browser with WebGL 2 and enable audio by launching. Choose Slingshot Cascade, fly past the first bodies, then select **Finish & keep**. This ends the run where you pressed the button. If the rocket crashes or drifts away, let the final notes ring, then choose **Keep this flight** on the end card.

**Watch kept flight** opens an overhead chart. It traces the sampled rocket and planets while playing the mix captured from the game, including your thruster gestures. Pause and play it again, or close the chart to return to the layout. A new run only replaces your kept take when you use the explicitly labeled replacement button.

This prototype keeps one take of up to ten minutes in this browser. Use the same browser and address to return to it. An unavailable audio recorder gives a visual replay, and blocked storage leaves the take available for the current visit. For a stable local address, run `python3 -m http.server 8000` in this folder and open http://localhost:8000/Meridian.html.

## Export and edit

In Watch kept flight, choose **Download WAV** for a 48 kHz, 16-bit PCM file decoded from the captured game mix. The recording keeps its channels and level. **Download replay** makes an independent HTML file with the recorded audio, timed route and an offline player. A visual-only take can still export its route. If the browser cannot decode the original recording to WAV, the player offers the original audio file.

The upgraded game reads the same saved slot as the previous build. Open it at the same address in the browser/profile you used for the old take. On a local-file setup, keeping the exact original filename and folder is the most reliable option. Export the existing take before replacing it with another.

In Plot, selecting a planet reveals a compact Edit button on the left. Open it for the controls. **Move right/left** swaps sides, and **Hide controls** keeps the planet selected while you inspect its course.

## Rebuild from source

The included HTML is self-contained. For edits, use Node 24, run `npm ci`, then `npm run build` from this folder. The source is derived from Charlie's polished Grok workspace with Claude's Meridian mix revision. The static entry loads the orbit stage and its bundled synth locally.

- `src/game/flight-take.ts` captures the trajectory and mix and handles local storage.
- `src/components/FlightReplay.tsx` and `src/game/replay.css` provide the overhead playback view.
- `src/game/world.ts` and `src/components/orbit-stage.tsx` integrate capture and the keep/replace controls.
- `src/vendor/meridian-orbit-kit.js` contains the supplied synth and physics with a tap on the final audio output. The original Meridian engine in the kit comes from CharlesMish/meridian at 0267c09.
