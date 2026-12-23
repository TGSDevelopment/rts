# Blackwake sound

The game serves the soundtrack and sea recordings locally. They were created for Blackwake with OpenAI Sound, then edited, level-matched and encoded as stereo MP3 files. Playback uses the browser’s Web Audio clock. The server and campaign saves contain no audio state.

## Score

| Piece | Character | File under `public/audio/music/` |
| --- | --- | --- |
| Deep Soundings | Slow bowed strings and widely spaced guitar phrases | soundings.mp3 |
| The Privateer | A plucked opening and a lilting fiddle melody | privateer.mp3 |
| Lantern Watch | A night watch with low flute and quiet strings | lantern.mp3 |
| The Western Passage | Rolling guitar and bass beneath a bowed melody | passage.mp3 |
| To Leeward | Low drums and strings with a rising pulse | leeward.mp3 |

After the first interaction the sea has 14–28 seconds to itself. The four sailing pieces shuffle without repeating across the boundary between sets. Each fades in over five seconds and out over the last nine. The next piece waits 105–240 seconds after the previous one ends. The **Next track** button skips that wait.

Manual combat and Fog Salvo interrupt the sailing score. To Leeward loops across a beat-aligned crossfade while the water recedes. After combat the score rests for 40–85 seconds. Fast resolution leaves the current music alone.

## Water and wildlife

The recordings in `public/audio/sea/` have independent timing.

- `drift.mp3` combines small hull splashes with a filtered, distant wash of surf.
- `strand.mp3` brings breaking waves forward. The mix starts changing above 0.85× zoom within 260 world units of a known island. It reaches full surf at 1.6× within 60 units. The nearest island determines the blend, so adjacent islands never stack the surf.
- `gulls.mp3` holds four short excerpts from the gull recording. Calls vary in pitch, level and stereo position. The first is due after 12–35 seconds, then every 48–112 seconds offshore and up to 35% sooner near land. Battle suppresses calls.

The two water loops have crossfaded seams and independent starting offsets. The surf downloads on the first close approach. Music, ambience and gameplay effects have separate saved volume controls. The audio clock pauses when the tab is hidden.

## Verification

Run `npm run test:audio` with Playwright Chromium installed. For a listening check, mute music and effects, zoom over an island, then pan offshore without changing zoom. Restore music, use **Next track** and start a manual battle. Check the transition back to quiet water after combat.

The retired arrangements used the CC0 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) samples. The historical `scripts/score.py` writes to `.preview/legacy-score/`. The current game uses the committed MP3s directly.
