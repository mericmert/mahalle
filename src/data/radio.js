/**
 * Real Turkish stations for the car radio. The game only opens the live stream that each broadcaster offers on the internet;
 * nothing of it is stored here, and nothing is opened before the player switches the radio on.
 * The owner asked for Metro FM and the most popular ones. No current official survey was found (January 2027), so the others
 * come from the December 2026 and January 2027 charts of two listening sites. Addresses found and tried on 2 January 2027.
 */
export const STATIONS = [
  { name: 'Metro FM', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/METRO_FM128AAC.aac' },
  { name: 'Kral FM', url: 'https://dygedge2.radyotvonline.net/kralfm/playlist.m3u8' },
  { name: 'Power Türk', url: 'https://listen.powerapp.com.tr/powerturk/mpeg/icecast.audio' },
  { name: 'Süper FM', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/SUPER_FM128AAC.aac' },
  { name: 'Best FM', url: 'https://ssldyg.radyotvonline.com/best/bestfm.stream/playlist.m3u8' },
];
/** n: 1 for the first station. Anything else, also from a damaged save, is a radio that is off. */
export const station = (n) => STATIONS[n - 1] ?? null;
