// Every song that Hold Music plays (OFF-9), in the order in which it plays them. All of them were written and recorded by
// people. CREDITS.md names them too, and says what was changed in the files.
//
// To add a song: README.md in this folder.

/** The license of a song, as the address on creativecommons.org names it: "4.0", or "3.0/us". */
export type LicenseVersion = "4.0" | "3.0" | "3.0/us";

export interface Song {
  readonly id: string;
  readonly title: string;
  readonly musician: string;
  /** The player does not show it, because the day is in 2015 and some songs are not. */
  readonly year: number;
  readonly seconds: number;
  /** In LUFS, measured over the whole song. The songs come from many years, and one is 8 dB louder than another. */
  readonly loudness: number;
  readonly license: LicenseVersion;
  /** Where the musician offers the song. */
  readonly page: string;
  /** The address of the sound file. Vite finds the files by these lines, so each needs its whole name. */
  readonly file: string;
}

export const SONGS: readonly Song[] = [
  {
    id: "bossa-antigua", title: "Bossa Antigua", musician: "Kevin MacLeod", year: 2017, seconds: 283, loudness: -21.7,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700069",
    file: new URL("./songs/bossa-antigua.m4a", import.meta.url).href,
  },
  {
    id: "george-street-shuffle", title: "George Street Shuffle", musician: "Kevin MacLeod", year: 2013, seconds: 268, loudness: -16.2,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300035",
    file: new URL("./songs/george-street-shuffle.m4a", import.meta.url).href,
  },
  {
    id: "casa-bossa-nova", title: "Casa Bossa Nova", musician: "Kevin MacLeod", year: 2016, seconds: 242, loudness: -15,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600012",
    file: new URL("./songs/casa-bossa-nova.m4a", import.meta.url).href,
  },
  {
    id: "backed-vibes", title: "Backed Vibes", musician: "Kevin MacLeod", year: 2008, seconds: 228, loudness: -13.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100479",
    file: new URL("./songs/backed-vibes.m4a", import.meta.url).href,
  },
  {
    id: "airport-lounge", title: "Airport Lounge", musician: "Kevin MacLeod", year: 2011, seconds: 308, loudness: -15.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806",
    file: new URL("./songs/airport-lounge.m4a", import.meta.url).href,
  },
  {
    id: "jazz-brunch", title: "Jazz Brunch", musician: "Kevin MacLeod", year: 2017, seconds: 323, loudness: -17.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700074",
    file: new URL("./songs/jazz-brunch.m4a", import.meta.url).href,
  },
  {
    id: "samba-isobel", title: "Samba Isobel", musician: "Kevin MacLeod", year: 2017, seconds: 250, loudness: -16.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700071",
    file: new URL("./songs/samba-isobel.m4a", import.meta.url).href,
  },
  {
    id: "local-forecast-elevator", title: "Local Forecast - Elevator", musician: "Kevin MacLeod", year: 2013, seconds: 189, loudness: -19.3,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300012",
    file: new URL("./songs/local-forecast-elevator.m4a", import.meta.url).href,
  },
  {
    id: "smooth-lovin", title: "Smooth Lovin", musician: "Kevin MacLeod", year: 2017, seconds: 259, loudness: -21.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700077",
    file: new URL("./songs/smooth-lovin.m4a", import.meta.url).href,
  },
  {
    id: "backbay-lounge", title: "Backbay Lounge", musician: "Kevin MacLeod", year: 2017, seconds: 267, loudness: -21.2,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700068",
    file: new URL("./songs/backbay-lounge.m4a", import.meta.url).href,
  },
  {
    id: "sidewalk-shade", title: "Sidewalk Shade", musician: "Kevin MacLeod", year: 2012, seconds: 183, loudness: -15.5,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200104",
    file: new URL("./songs/sidewalk-shade.m4a", import.meta.url).href,
  },
  {
    id: "bossabossa", title: "BossaBossa", musician: "Kevin MacLeod", year: 2016, seconds: 167, loudness: -17.1,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600055",
    file: new URL("./songs/bossabossa.m4a", import.meta.url).href,
  },
  {
    id: "ultralounge", title: "Ultralounge", musician: "Kevin MacLeod", year: 2015, seconds: 317, loudness: -15.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500017",
    file: new URL("./songs/ultralounge.m4a", import.meta.url).href,
  },
  {
    id: "modern-jazz-samba", title: "Modern Jazz Samba", musician: "Kevin MacLeod", year: 2004, seconds: 249, loudness: -14.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100153",
    file: new URL("./songs/modern-jazz-samba.m4a", import.meta.url).href,
  },
  {
    id: "cool-vibes", title: "Cool Vibes", musician: "Kevin MacLeod", year: 2011, seconds: 218, loudness: -22,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100863",
    file: new URL("./songs/cool-vibes.m4a", import.meta.url).href,
  },
  {
    id: "lobby-time", title: "Lobby Time", musician: "Kevin MacLeod", year: 2016, seconds: 193, loudness: -16.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600054",
    file: new URL("./songs/lobby-time.m4a", import.meta.url).href,
  },
  {
    id: "long-stroll", title: "Long Stroll", musician: "Kevin MacLeod", year: 2006, seconds: 255, loudness: -21.2,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100174",
    file: new URL("./songs/long-stroll.m4a", import.meta.url).href,
  },
  {
    id: "daybreak", title: "Daybreak", musician: "Kevin MacLeod", year: 2005, seconds: 201, loudness: -21.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100266",
    file: new URL("./songs/daybreak.m4a", import.meta.url).href,
  },
];

export const licenseName = ({ license }: Song): string => `CC BY ${license.replace("/us", " US")}`;
export const licenseAddress = ({ license }: Song): string => `https://creativecommons.org/licenses/by/${license}/`;

/** Songs can go, and a saved day may still name one of those. */
export const findSong = (id: string): Song => SONGS.find((song) => song.id === id) ?? SONGS[0]!;

/** The song `by` places further on. After the last one comes the first one. */
export const songAfter = (id: string, by: number): Song => SONGS[(SONGS.indexOf(findSong(id)) + by + SONGS.length) % SONGS.length]!;

/** All songs should sound about as loud as the quietest one, because a file can only be turned down. */
const QUIETEST = -22;

/**
 * What the browser's own volume has to be, from 0 to 1. Ears hear differences in steps, so the slider's number counts twice.
 */
export const volumeFor = ({ loudness }: Song, slider: number): number => Math.min(1, 10 ** ((QUIETEST - loudness) / 20)) * slider ** 2;

/** Such as "4:43". */
export const formatLength = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
