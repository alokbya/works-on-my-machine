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
  /** In LUFS, measured over the whole song. The songs come from many years and studios, and one is 14 dB louder than another. */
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
    id: "aim-to-stay", title: "Aim to Stay", musician: "William Ross Chernoff's Nomads", year: 2016, seconds: 250, loudness: -17.3,
    license: "4.0", page: "https://archive.org/details/aimtostay",
    file: new URL("./songs/aim-to-stay.m4a", import.meta.url).href,
  },
  {
    id: "casa-bossa-nova", title: "Casa Bossa Nova", musician: "Kevin MacLeod", year: 2016, seconds: 242, loudness: -15,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600012",
    file: new URL("./songs/casa-bossa-nova.m4a", import.meta.url).href,
  },
  {
    id: "silver-ufos", title: "Silver UFOs", musician: "Spinning Clocks", year: 2015, seconds: 182, loudness: -16.4,
    license: "4.0", page: "https://archive.org/details/Spirits_in_the_Juice-17450",
    file: new URL("./songs/silver-ufos.m4a", import.meta.url).href,
  },
  {
    id: "its-not-over-til-the-bossa-nova", title: "It's Not Over 'Til The Bossa Nova", musician: "Shane Ivers", year: 2016, seconds: 115, loudness: -7.6,
    license: "4.0", page: "https://www.silvermansound.com/free-music/its-not-over-til-the-bossa-nova",
    file: new URL("./songs/its-not-over-til-the-bossa-nova.m4a", import.meta.url).href,
  },
  {
    id: "airport-lounge", title: "Airport Lounge", musician: "Kevin MacLeod", year: 2011, seconds: 308, loudness: -15.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100806",
    file: new URL("./songs/airport-lounge.m4a", import.meta.url).href,
  },
  {
    id: "ashes-of-paradise", title: "Ashes Of Paradise", musician: "Pierce Murphy", year: 2021, seconds: 275, loudness: -12.6,
    license: "3.0", page: "https://archive.org/details/jamendo-201715",
    file: new URL("./songs/ashes-of-paradise.m4a", import.meta.url).href,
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
    id: "backbay-lounge", title: "Backbay Lounge", musician: "Kevin MacLeod", year: 2017, seconds: 267, loudness: -21.2,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700068",
    file: new URL("./songs/backbay-lounge.m4a", import.meta.url).href,
  },
  {
    id: "bossabossa", title: "BossaBossa", musician: "Kevin MacLeod", year: 2016, seconds: 167, loudness: -17.1,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600055",
    file: new URL("./songs/bossabossa.m4a", import.meta.url).href,
  },
  {
    id: "ahmad", title: "Ahmad", musician: "William Ross Chernoff's Nomads", year: 2016, seconds: 284, loudness: -11.6,
    license: "4.0", page: "https://archive.org/details/aimtostay",
    file: new URL("./songs/ahmad.m4a", import.meta.url).href,
  },
  {
    id: "modern-jazz-samba", title: "Modern Jazz Samba", musician: "Kevin MacLeod", year: 2004, seconds: 249, loudness: -14.8,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100153",
    file: new URL("./songs/modern-jazz-samba.m4a", import.meta.url).href,
  },
  {
    id: "lunar-dunes", title: "Lunar Dunes", musician: "Spinning Clocks", year: 2015, seconds: 96, loudness: -13.8,
    license: "3.0/us", page: "https://archive.org/details/Spirits_in_the_Juice-17450",
    file: new URL("./songs/lunar-dunes.m4a", import.meta.url).href,
  },
  {
    id: "cool-vibes", title: "Cool Vibes", musician: "Kevin MacLeod", year: 2011, seconds: 218, loudness: -22,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100863",
    file: new URL("./songs/cool-vibes.m4a", import.meta.url).href,
  },
  {
    id: "rendezvous", title: "Rendezvous", musician: "Shane Ivers", year: 2016, seconds: 129, loudness: -11.8,
    license: "4.0", page: "https://www.silvermansound.com/free-music/rendezvous",
    file: new URL("./songs/rendezvous.m4a", import.meta.url).href,
  },
  {
    id: "lobby-time", title: "Lobby Time", musician: "Kevin MacLeod", year: 2016, seconds: 193, loudness: -16.9,
    license: "4.0", page: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600054",
    file: new URL("./songs/lobby-time.m4a", import.meta.url).href,
  },
  {
    id: "circle-round", title: "Circle Round", musician: "Spinning Clocks", year: 2015, seconds: 277, loudness: -15.4,
    license: "4.0", page: "https://archive.org/details/Spirits_in_the_Juice-17450",
    file: new URL("./songs/circle-round.m4a", import.meta.url).href,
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
