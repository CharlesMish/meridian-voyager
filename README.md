# Meridian Voyager

Fly a small rocket through four musical bodies. The route sets the order of the notes. A near pass can pull the ship around a planet, bring its voice forward in the mix and earn another burn.

## Interstate 8

The experiment opens in **Fixed**. Launch and coast for one lap to trace the figure eight. Each circuit takes about 8.3 seconds. It is a free orbit, so tiny deviations eventually grow. In **Drift**, the Bass Star and Ringed Arp World move in small circles with opposite phases. A restart always returns them to the same places.

Break the orbit through the gold arc at the top of the scanner. It spans 30 degrees. The dotted line shows the next six seconds if you let go. When the arc lights up and the display says **On course · coast**, release the turn. A pink dot at the field edge shows where you would miss. You can take any route to the arc.

**Show timing cues** counts down one possible line from launch. It never steers for you. For a first escape, tap Space to boost on your first trip through the middle. The close pass on the right refills it. Hold D or Right on the return, boost again halfway through the turn, then let go.

| Flight time in seconds | First boost | Hold right | Second boost | Release |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 1.90 | 6.85 | 7.25 | 7.60 |
| Drift | 1.90 | 7.45 | 7.85 | 8.20 |

The browser tracks three independent bests per layout for successful escapes. **Crossing** measures speed through the middle on your last northbound pass, within 20 units of the center. Circling back or taking a wide detour clears that reading. **Peak speed** and **Time** count even if you skip the middle.

The default harmony follows the flight. The left loop plays Gmaj7 and the right plays D6, with D3, F♯3 and B3 held over G2 or D2. On the way out the beat drops away, the planet voices recede and a single B trails off. Turn back and the mix returns. **Sound** lets you switch percussion off, change the tempo or try other voices. Use **Keep this flight** to save a run and **Worlds** to revisit the other systems.

## The Long Way Home

Choose this world for a short return flight. Clear Depart, Skim, Turn home and Arrive in order. Fly through each arch in the direction of the arrow on the scanner. The active gate is solid and the following one is dashed. A close miss flashes the post you clipped and plays a short tick on that side. You can circle back or retry immediately.

For a first clear, coast through the first two gates. As the Bass Star swings behind you, tap right for about a quarter second, then let go. For a faster line, start turning in before Skim. Each crossing plays one note. Reaching the broad arch by the pad completes the flight and plays the four notes together as a phrase. Choose **Keep this flight** after the cadence to save or export it.

## Thread the Needle

Launch in the fixed course and pass through the amber arch, then the mint arch, in the outbound direction. The second gate measures speed at the crossing. You can keep flying or retry immediately. The best completed line appears on the next launch in the world and scanner and persists in this browser. Selecting another preset returns to free flight.

At the stock launch, coasting scores 75.5. Holding right from 1.40 to 1.65 seconds scores 87.5. The gate tones and flight audio are captured together when you keep a run.

## Flight views demo

Heavy Tide uses the Soft Reed moon voice. Launch, then open **Scanner** for a fixed overhead map of the planets, ship heading, recent trail and the current six-second coast prediction. In Plot the mass control goes up to 6.25 for new experiments.

Choose **Finish & keep**, then **Watch kept flight**. The front camera travels ahead of the rocket and faces back along its recorded path. Choose **Onboard** to look ahead from the rocket, or **Overhead chart** to see the broader route. During a live flight, press **C** once from the chase camera to fly onboard. **Download replay** reopens with your selected camera and the captured audio. Browsers with compatible WebCodecs encoders can save the front or onboard view as a 24 fps WebM with recorded audio. A visual-only take exports a silent movie.

## First flight

Choose **Slingshot Cascade** and press **Launch**. Hold A/D or the left/right arrow keys to steer. Touch screens have Left and Right controls. Press C or the camera button to cycle the view. **Guides** brightens the colored rings that play notes. The broken rim shows where you can hit the planet. After eight seconds without a note, the first reachable crossing on the dotted coast path gains a bright center and a halo in the planet’s color. Release the turn to follow it.

During flight, press **Space** or tap **Boost** for one half-second forward burn. In empty space it adds 5% to your speed. To earn the next burn, cross into a planet’s innermost musical ring and make it back out. The projected path accounts for a burn as it happens.

For an easier way to hear what steering does, choose **Long Tide** and coast. Fly it again and hold right for roughly a third of a second at the two-second mark. The bass enters about seven seconds earlier. The [flight comparisons](docs/flight-comparisons.md) include survival times, scheduled musical cues and reproducible controls for all five maps.

## Sound and map editing

**Percussion** beside the tempo control switches the automatic hi-hat on or off, before launch or mid-flight. Planet notes keep their timing and steering still makes sound. A kept flight plays back the mix you heard while flying.

Inside a planet’s outer musical ring, a low sine follows the root of the current chord. It swells toward the surface and is stronger for larger bodies. The stock Chime Moon contributes no sub. Where rings overlap, the strongest nearby body sets the shared sine level. The Bass Star adds a pitched swell as you approach: the octave and third harmonic rise over the deep root, then recede as you fly away. Crossing its rings plays a separate, longer bass note.

**Voyage · cinematic** opens Four Poles, Slingshot Cascade and Long Tide. It gives those maps slower, sustained voices whose harmonics change as you approach. On Cascade, a high E carries across four chords while the rings play the pitches of your route. Choose **Planet voices** under **Voices** to compare the original mix on the same map.

In **Plot**, drag a planet or the launch arrow. Select a planet and open **Edit** to change its type, mass and motion. Ellipses have independent horizontal and depth radii. Drift moves back and forth on a line with an adjustable reach and heading. You can also use a figure eight or keep a planet stationary. Move the controls to either side or hide them to inspect the route.

## Keep a flight

**Finish & keep** ends and saves the current run. After a crash or departure you can also choose **Keep this flight**. **Watch kept flight** plays the saved route and captured mix.

The browser stores one flight of up to ten minutes. A new run replaces it only when you choose the replacement action. **Download WAV** exports the captured mix as 48 kHz, 16-bit PCM. **Download replay** makes an independent HTML player with the route and audio. Browsers without recording support can keep a visual replay. If WAV decoding fails, the player offers the original recording.

Return to the same browser profile and address to find the kept flight. Voyager uses the original Kept Flight storage slot. If you ran an older build directly from a file, keep its original filename and folder, or export the saved flight from that copy.

## Build and run

Use Node 24 and npm. The local preview also uses Python 3.

```sh
npm ci
npm run dev
```

Open <http://localhost:8000> in a browser with WebGL 2. Launching enables audio. To generate the hosted and offline editions, run `npm run build`. Serve `dist/` as a static site, or open the self-contained `Meridian.html` directly. Both contain the sky and planet textures. The repository includes a Wrangler configuration for serving `dist/` as static assets.

```sh
npm test
node scripts/compare-maps.mjs
```

The flight and synth code grew out of Charlie’s Grok project and Claude’s mix revision. The original Meridian instrument in the supplied orbit kit comes from [CharlesMish/meridian](https://github.com/CharlesMish/meridian/tree/0267c09). The [Kept Flight baseline](https://github.com/CharlesMish/meridian-voyager/tree/4b842f23fa30a09086903789917909ad7c5e60c0) preserves the earlier game and exports.
