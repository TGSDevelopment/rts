# Blackwake music

The five stereo instrumentals in `public/audio/music` are arrangements made for Blackwake. They use instrumental samples from [Versilian Studios Chamber Orchestra 2, Community Edition](https://github.com/sgossner/VSCO-2-CE), published under [CC0](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE). The game serves the finished recordings locally.

| Recording | Background |
| --- | --- |
| The Black Nag | English country dance from [Playford’s 1657 collection](https://fandango.musickshandmade.com/app/webroot/files/collection/zip_file/286/Playford.pdf#page=125) |
| Greensleeves | [Traditional English air](https://www.singers.com/songs/Greensleeves) dating back to the sixteenth century |
| Drunken Sailor | [Traditional work shanty](https://www.thetrafalgarway.org/press-releases/farewell-and-adieu-a-history-of-sea-shanties) |
| Blow the Man Down | [Traditional work shanty](https://kodalycollection.org/song.cfm?id=451&title=Blow+the+Man+Down+) |
| Guns off the Narrows | Original battle theme for Blackwake |

The playlist blends early English tunes with later maritime songs. The shanties are instrumental renditions of their melodies. The arrangements use fiddle, flute, harp, strings, horn and percussion.

## Optional music rebuild

The game and Pages build use the committed MP3 files. To change the score, install NumPy, SciPy and SoundFile with MP3 support in a Python environment. From the repository root run `python scripts/score.py --fetch-samples` once to download the instrument files into the ignored preview directory. Then run `python scripts/score.py` to render the arrangements.
