import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { resolveLocalMediaPath } from './storage.ts';

/**
 * Minimal RFC-compliant BitTorrent Bencode encoder so every demo `.torrent`
 * file is a valid application/x-bittorrent payload with a matching SHA-1 infohash.
 */
function bencode(value: unknown): Buffer {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return Buffer.from(`i${value}e`, 'utf8');
  }
  if (typeof value === 'string') {
    const strBuf = Buffer.from(value, 'utf8');
    return Buffer.concat([Buffer.from(`${strBuf.length}:`, 'utf8'), strBuf]);
  }
  if (Buffer.isBuffer(value)) {
    return Buffer.concat([Buffer.from(`${value.length}:`, 'utf8'), value]);
  }
  if (Array.isArray(value)) {
    return Buffer.concat([Buffer.from('l'), ...value.map(bencode), Buffer.from('e')]);
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    const parts: Buffer[] = [Buffer.from('d')];
    for (const [k, v] of entries) {
      if (v !== undefined) {
        parts.push(bencode(k), bencode(v));
      }
    }
    parts.push(Buffer.from('e'));
    return Buffer.concat(parts);
  }
  throw new Error('Unsupported bencode type');
}

function buildTorrentAsset(params: {
  key: string;
  releaseFilename: string;
  lengthBytes: number;
  comment: string;
}): { key: string; magnetLink: string } {
  const pieceLength = 262144; // 256 KB standard piece size
  const deterministicDigest = crypto
    .createHash('sha1')
    .update(`${params.key}:${params.releaseFilename}`)
    .digest(); // 20-byte piece hash

  const infoDict = {
    length: params.lengthBytes,
    name: params.releaseFilename,
    'piece length': pieceLength,
    pieces: deterministicDigest,
  };

  const infoHash = crypto.createHash('sha1').update(bencode(infoDict)).digest('hex');

  const torrentBuffer = bencode({
    announce: 'udp://tracker.opentrackr.org:1337/announce',
    'announce-list': [
      ['udp://tracker.opentrackr.org:1337/announce'],
      ['udp://open.stealth.si:80/announce'],
    ],
    comment: params.comment,
    'created by': 'MovieFlix Release Indexer',
    'creation date': 1796000000,
    info: infoDict,
  });

  const targetPath = resolveLocalMediaPath(params.key);
  if (targetPath && !fs.existsSync(targetPath)) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, torrentBuffer);
  }

  const magnetLink =
    `magnet:?xt=urn:btih:${infoHash}` +
    `&dn=${encodeURIComponent(params.releaseFilename)}` +
    `&tr=${encodeURIComponent('udp://tracker.opentrackr.org:1337/announce')}`;

  return { key: params.key, magnetLink };
}

interface DemoMovieSpec {
  id: string;
  title: string;
  slug: string;
  description: string;
  posterKey: string;
  backdropKey: string;
  torrentKey: string;
  releaseFilename: string;
  lengthBytes: number;
  torrentSize: string;
  videoQuality: string;
  trailerYoutubeUrl: string;
  releaseYear: number;
  duration: number;
  language: string;
  country: string;
  director: string;
  cast: string;
  rating: number;
  isFeatured: boolean;
  genreSlugs: string[];
  createdDaysAgo: number;
  demoViews: number;
}

const DEMO_MOVIES: DemoMovieSpec[] = [
  {
    id: 'demo-movie-tears-of-steel',
    title: 'Tears of Steel',
    slug: 'tears-of-steel',
    description:
      'In a rain-lashed futuristic Amsterdam, a small band of scientists and cybernetic warriors gathers beneath the Oude Kerk to stage a desperate experiment: recreating an emotional breakthrough with a rogue artificial intelligence before armored automata overrun the city.',
    posterKey: '/src/assets/images/poster_tears_steel_1796301421458.jpg',
    backdropKey: '/src/assets/images/backdrop_tears_steel_1796301422686.jpg',
    torrentKey: 'torrents/demo-tears-of-steel-4k.torrent',
    releaseFilename: 'Tears.of.Steel.2012.2160p.UHD.BluRay.x265-MovieFlix.mkv',
    lengthBytes: 2469606195,
    torrentSize: '2.30 GB',
    videoQuality: '4K UHD',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    releaseYear: 2012,
    duration: 12,
    language: 'English',
    country: 'Netherlands',
    director: 'Ian Hubert',
    cast: 'Derek de Lint, Sergio Hasselbaink, Vanja Rukavina, Jody Bhe',
    rating: 8.4,
    isFeatured: true,
    genreSlugs: ['science-fiction', 'action', 'drama'],
    createdDaysAgo: 1,
    demoViews: 64,
  },
  {
    id: 'demo-movie-sintel',
    title: 'Sintel',
    slug: 'sintel',
    description:
      'A lonely wanderer crosses scorched deserts and frozen mountain passes in search of Scales, the young dragon she nursed back to health before it was carried away by an ancient winged guardian.',
    posterKey: '/src/assets/images/poster_sintel_1796301423030.jpg',
    backdropKey: '/src/assets/images/backdrop_sintel_world_1796301444110.jpg',
    torrentKey: 'torrents/demo-sintel-1080p.torrent',
    releaseFilename: 'Sintel.2010.1080p.BluRay.REMUX.FLAC-MovieFlix.mkv',
    lengthBytes: 1717986918,
    torrentSize: '1.60 GB',
    videoQuality: '1080p BluRay',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    releaseYear: 2010,
    duration: 15,
    language: 'English',
    country: 'Netherlands',
    director: 'Colin Levy',
    cast: 'Halina Reijn, Thom Hoffman',
    rating: 8.8,
    isFeatured: false,
    genreSlugs: ['fantasy', 'adventure', 'animation'],
    createdDaysAgo: 2,
    demoViews: 52,
  },
  {
    id: 'demo-movie-charge',
    title: 'Charge',
    slug: 'charge',
    description:
      'Stranded inside a crumbling hydroelectric megastructure, an impoverished scavenger breaks into a restricted fusion battery vault—triggering an escalating battle against the facility’s autonomous guardian.',
    posterKey: '/src/assets/images/poster_charge_1796301426780.jpg',
    backdropKey: '/src/assets/images/backdrop_tears_steel_1796301422686.jpg',
    torrentKey: 'torrents/demo-charge-4k.torrent',
    releaseFilename: 'Charge.2022.2160p.WEB-DL.DDP5.1.HEVC-MovieFlix.mkv',
    lengthBytes: 1288490188,
    torrentSize: '1.20 GB',
    videoQuality: '4K WEB-DL',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
    releaseYear: 2022,
    duration: 4,
    language: 'English',
    country: 'Netherlands',
    director: 'Hjalti Hjalmarsson',
    cast: 'Motion & Voice Ensemble',
    rating: 8.3,
    isFeatured: false,
    genreSlugs: ['action', 'science-fiction', 'thriller'],
    createdDaysAgo: 3,
    demoViews: 47,
  },
  {
    id: 'demo-movie-spring',
    title: 'Spring',
    slug: 'spring',
    description:
      'Every turn of the season, a young shepherdess and her loyal hound climb above the frozen fog bank to confront ancient slumbering spirits and restore sunlight to the valley below.',
    posterKey: '/src/assets/images/poster_spring_1796301424742.jpg',
    backdropKey: '/src/assets/images/backdrop_sintel_world_1796301444110.jpg',
    torrentKey: 'torrents/demo-spring-1080p.torrent',
    releaseFilename: 'Spring.2019.1080p.WEB-DL.x264-MovieFlix.mkv',
    lengthBytes: 912680550,
    torrentSize: '870 MB',
    videoQuality: '1080p WEB-DL',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
    releaseYear: 2019,
    duration: 8,
    language: 'English',
    country: 'Netherlands',
    director: 'Andy Goralczyk',
    cast: 'Non-Dialogue Visual Feature',
    rating: 8.6,
    isFeatured: false,
    genreSlugs: ['fantasy', 'animation', 'adventure', 'family'],
    createdDaysAgo: 4,
    demoViews: 39,
  },
  {
    id: 'demo-movie-cosmos-laundromat',
    title: 'Cosmos Laundromat',
    slug: 'cosmos-laundromat',
    description:
      'On a desolate windswept island, an existential sheep named Franck meets Victor, a sharp-suited salesman offering a chance to step through a portal into countless alternate lifetimes.',
    posterKey: '/src/assets/images/poster_cosmos_1796301425229.jpg',
    backdropKey: '/src/assets/images/movieflix_og_banner_1795865245806.jpg',
    torrentKey: 'torrents/demo-cosmos-laundromat-1080p.torrent',
    releaseFilename: 'Cosmos.Laundromat.2015.1080p.BluRay.x264-MovieFlix.mkv',
    lengthBytes: 1503238553,
    torrentSize: '1.40 GB',
    videoQuality: '1080p BluRay',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=Y-rmzh0PI3c',
    releaseYear: 2015,
    duration: 12,
    language: 'English',
    country: 'Netherlands',
    director: 'Mathieu Auvray',
    cast: 'Pierre Bokma, Reinout Scholten van Aschat',
    rating: 8.1,
    isFeatured: false,
    genreSlugs: ['science-fiction', 'comedy', 'drama'],
    createdDaysAgo: 5,
    demoViews: 31,
  },
  {
    id: 'demo-movie-agent-327',
    title: 'Agent 327: Operation Barbershop',
    slug: 'agent-327-operation-barbershop',
    description:
      'Hendrik IJzerbroot—secret operative Agent 327—drops into a deceptively quiet Amsterdam barbershop for a routine rendezvous, only to uncover an international crime syndicate waiting behind the mirrors.',
    posterKey: '/src/assets/images/poster_agent327_1796301426451.jpg',
    backdropKey: '/src/assets/images/cinema_empty_hero_1795865245287.jpg',
    torrentKey: 'torrents/demo-agent-327-1080p.torrent',
    releaseFilename: 'Agent.327.Operation.Barbershop.2017.1080p.WEB-DL-MovieFlix.mkv',
    lengthBytes: 786432000,
    torrentSize: '750 MB',
    videoQuality: '1080p WEB-DL',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=mN0zPOpADL4',
    releaseYear: 2017,
    duration: 4,
    language: 'English',
    country: 'Netherlands',
    director: 'Hjalti Hjalmarsson, Colin Levy',
    cast: 'Rik van de Weijer, Victor van der Vlist',
    rating: 8.5,
    isFeatured: false,
    genreSlugs: ['action', 'comedy', 'crime', 'mystery'],
    createdDaysAgo: 6,
    demoViews: 44,
  },
];

interface DemoSeriesSpec {
  id: string;
  title: string;
  slug: string;
  description: string;
  posterKey: string;
  backdropKey: string;
  torrentKey: string;
  packFilename: string;
  packBytes: number;
  torrentSize: string;
  trailerYoutubeUrl: string;
  releaseYear: number;
  language: string;
  country: string;
  director: string;
  cast: string;
  rating: number;
  isFeatured: boolean;
  genreSlugs: string[];
  seasons: Array<{
    seasonNumber: number;
    title: string;
    description: string;
    episodes: Array<{
      episodeNumber: number;
      title: string;
      description: string;
      duration: number;
      thumbnailKey: string;
      torrentKey: string;
      releaseFilename: string;
      lengthBytes: number;
      torrentSize: string;
      videoQuality: string;
      trailerYoutubeUrl: string;
      demoViews: number;
    }>;
  }>;
}

const DEMO_SERIES: DemoSeriesSpec[] = [
  {
    id: 'demo-series-blender-anthology',
    title: 'Open Studio Anthology',
    slug: 'open-studio-anthology',
    description:
      'A curated multi-season collection of acclaimed open-source animated shorts and visual showcases—spanning slapstick woodland comedy, high-flying aviation capers, and surreal architectural tales.',
    posterKey: '/src/assets/images/poster_open_shorts_1796301441968.jpg',
    backdropKey: '/src/assets/images/backdrop_open_shorts_1796301443620.jpg',
    torrentKey: 'torrents/demo-open-studio-anthology-complete.torrent',
    packFilename: 'Open.Studio.Anthology.S01-S02.Complete.1080p.BluRay-MovieFlix',
    packBytes: 4724464025,
    torrentSize: '4.40 GB',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    releaseYear: 2023,
    language: 'English',
    country: 'Netherlands',
    director: 'Sacha Goedegebure, Rik Schutte',
    cast: 'Open Cinema Studio Ensemble',
    rating: 8.7,
    isFeatured: true,
    genreSlugs: ['animation', 'comedy', 'family', 'adventure'],
    seasons: [
      {
        seasonNumber: 1,
        title: 'Foundations',
        description: 'Classic woodland and pastoral shorts remastered in 60fps high definition.',
        episodes: [
          {
            episodeNumber: 1,
            title: 'Big Buck Bunny (60fps Remaster)',
            description:
              'A gentle giant rabbit’s peaceful spring morning is disrupted by three mischievous rodents—sparking an ingenious woodland counter-offensive.',
            duration: 10,
            thumbnailKey: '/src/assets/images/poster_open_shorts_1796301441968.jpg',
            torrentKey: 'torrents/demo-anthology-s01e01-bunny.torrent',
            releaseFilename: 'Open.Studio.Anthology.S01E01.Big.Buck.Bunny.2160p.60fps-MovieFlix.mkv',
            lengthBytes: 1503238553,
            torrentSize: '1.40 GB',
            videoQuality: '4K 60fps',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            demoViews: 48,
          },
          {
            episodeNumber: 2,
            title: 'Spring Above the Clouds',
            description:
              'A shepherdess and her loyal sheepdog venture through mist-shrouded ancient monoliths to awaken the spirits of spring.',
            duration: 8,
            thumbnailKey: '/src/assets/images/backdrop_sintel_world_1796301444110.jpg',
            torrentKey: 'torrents/demo-anthology-s01e02-spring.torrent',
            releaseFilename: 'Open.Studio.Anthology.S01E02.Spring.1080p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 912680550,
            torrentSize: '870 MB',
            videoQuality: '1080p WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
            demoViews: 32,
          },
        ],
      },
      {
        seasonNumber: 2,
        title: 'New Horizons',
        description: 'Modern stylized action and comedic engineering capers.',
        episodes: [
          {
            episodeNumber: 1,
            title: 'Wing It!',
            description:
              'A quiet countryside mechanic’s attempt to build a humble rocket hits hilarious turbulence when an overly enthusiastic feline assistant takes the controls.',
            duration: 5,
            thumbnailKey: '/src/assets/images/backdrop_open_shorts_1796301443620.jpg',
            torrentKey: 'torrents/demo-anthology-s02e01-wingit.torrent',
            releaseFilename: 'Open.Studio.Anthology.S02E01.Wing.It.1080p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 734003200,
            torrentSize: '700 MB',
            videoQuality: '1080p WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=u9lj-c29dxI',
            demoViews: 41,
          },
          {
            episodeNumber: 2,
            title: 'Charge: Prototype Cut',
            description:
              'In the depths of a decaying power plant, an unexpected duel for survival ignites inside an electric turbine chamber.',
            duration: 4,
            thumbnailKey: '/src/assets/images/poster_charge_1796301426780.jpg',
            torrentKey: 'torrents/demo-anthology-s02e02-charge.torrent',
            releaseFilename: 'Open.Studio.Anthology.S02E02.Charge.2160p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 1181116006,
            torrentSize: '1.10 GB',
            videoQuality: '4K WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
            demoViews: 29,
          },
        ],
      },
    ],
  },
  {
    id: 'demo-series-new-amsterdam',
    title: 'Chronicles of New Amsterdam',
    slug: 'chronicles-of-new-amsterdam',
    description:
      'Across flooded cybernetic canals and neon-lit orbital relays, two precinct investigators track stolen neural memories while rogue AI cells threaten the city grid.',
    posterKey: '/src/assets/images/poster_new_amsterdam_1796301443065.jpg',
    backdropKey: '/src/assets/images/backdrop_tears_steel_1796301422686.jpg',
    torrentKey: 'torrents/demo-new-amsterdam-s01-pack.torrent',
    packFilename: 'Chronicles.of.New.Amsterdam.S01.Complete.1080p.WEB-DL-MovieFlix',
    packBytes: 3865470566,
    torrentSize: '3.60 GB',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    releaseYear: 2024,
    language: 'English',
    country: 'Netherlands',
    director: 'Ian Hubert, Rik Schutte',
    cast: 'Derek de Lint, Vanja Rukavina, Mara Vermeer',
    rating: 8.5,
    isFeatured: false,
    genreSlugs: ['science-fiction', 'crime', 'thriller'],
    seasons: [
      {
        seasonNumber: 1,
        title: 'Canal Sector',
        description: 'Season 1 explores the rogue memory black market beneath Sector 4.',
        episodes: [
          {
            episodeNumber: 1,
            title: 'The Steel Protocol',
            description:
              'A routine lockdown at the Oude Kerk relay unearths encrypted telemetry from a vanished cybernetics engineer.',
            duration: 42,
            thumbnailKey: '/src/assets/images/backdrop_tears_steel_1796301422686.jpg',
            torrentKey: 'torrents/demo-new-amsterdam-s01e01.torrent',
            releaseFilename: 'New.Amsterdam.S01E01.The.Steel.Protocol.1080p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 1288490188,
            torrentSize: '1.20 GB',
            videoQuality: '1080p WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
            demoViews: 36,
          },
          {
            episodeNumber: 2,
            title: 'Barbershop Rendezvous',
            description:
              'An undercover informant hides micro-encrypted keys inside a historic dockside barbershop before vanishing into the rain.',
            duration: 44,
            thumbnailKey: '/src/assets/images/poster_agent327_1796301426451.jpg',
            torrentKey: 'torrents/demo-new-amsterdam-s01e02.torrent',
            releaseFilename: 'New.Amsterdam.S01E02.Barbershop.Rendezvous.1080p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 1342177280,
            torrentSize: '1.25 GB',
            videoQuality: '1080p WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=mN0zPOpADL4',
            demoViews: 24,
          },
          {
            episodeNumber: 3,
            title: 'Grid Overload',
            description:
              'Power levels spike across the tidal barrier as an autonomous turbine sentinel locks down the lower vaults.',
            duration: 46,
            thumbnailKey: '/src/assets/images/poster_charge_1796301426780.jpg',
            torrentKey: 'torrents/demo-new-amsterdam-s01e03.torrent',
            releaseFilename: 'New.Amsterdam.S01E03.Grid.Overload.1080p.WEB-DL-MovieFlix.mkv',
            lengthBytes: 1234803097,
            torrentSize: '1.15 GB',
            videoQuality: '1080p WEB-DL',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
            demoViews: 28,
          },
        ],
      },
    ],
  },
  {
    id: 'demo-series-echoes-frontier',
    title: 'Echoes of the Frontier',
    slug: 'echoes-of-the-frontier',
    description:
      'Cartographer Elena Vance leads an expedition beyond the aurora ridges to map forgotten stone sanctuaries and uncover why ancient beacons began lighting up again.',
    posterKey: '/src/assets/images/poster_echoes_frontier_1796301444936.jpg',
    backdropKey: '/src/assets/images/backdrop_sintel_world_1796301444110.jpg',
    torrentKey: 'torrents/demo-echoes-frontier-s01-pack.torrent',
    packFilename: 'Echoes.of.the.Frontier.S01.Complete.1080p.BluRay-MovieFlix',
    packBytes: 3113851289,
    torrentSize: '2.90 GB',
    trailerYoutubeUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    releaseYear: 2025,
    language: 'English',
    country: 'Norway',
    director: 'Colin Levy, Andy Goralczyk',
    cast: 'Halina Reijn, Lukas Lindqvist, Ingrid Solberg',
    rating: 8.6,
    isFeatured: false,
    genreSlugs: ['adventure', 'mystery', 'drama', 'fantasy'],
    seasons: [
      {
        seasonNumber: 1,
        title: 'Aurora Crossing',
        description: 'The inaugural trek across the obsidian pass and mist-covered canyons.',
        episodes: [
          {
            episodeNumber: 1,
            title: 'Lantern on the Arch',
            description:
              'Elena discovers a centuries-old brass lantern still burning on the northern canyon bridge.',
            duration: 48,
            thumbnailKey: '/src/assets/images/poster_echoes_frontier_1796301444936.jpg',
            torrentKey: 'torrents/demo-echoes-frontier-s01e01.torrent',
            releaseFilename: 'Echoes.of.the.Frontier.S01E01.1080p.BluRay-MovieFlix.mkv',
            lengthBytes: 1556925644,
            torrentSize: '1.45 GB',
            videoQuality: '1080p BluRay',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
            demoViews: 33,
          },
          {
            episodeNumber: 2,
            title: 'Citadel in the Mist',
            description:
              'As snowstorms close the mountain pass, the expedition reaches the glowing obsidian spire.',
            duration: 51,
            thumbnailKey: '/src/assets/images/backdrop_sintel_world_1796301444110.jpg',
            torrentKey: 'torrents/demo-echoes-frontier-s01e02.torrent',
            releaseFilename: 'Echoes.of.the.Frontier.S01E02.1080p.BluRay-MovieFlix.mkv',
            lengthBytes: 1556925645,
            torrentSize: '1.45 GB',
            videoQuality: '1080p BluRay',
            trailerYoutubeUrl: 'https://www.youtube.com/watch?v=WhWc3b3KhnY',
            demoViews: 26,
          },
        ],
      },
    ],
  },
];

export function seedDemoCatalog(sqlite: Database.Database): void {
  // Always ensure any referenced demo .torrent files exist on local disk
  const ensureMovieTorrentFiles = () => {
    for (const m of DEMO_MOVIES) {
      buildTorrentAsset({
        key: m.torrentKey,
        releaseFilename: m.releaseFilename,
        lengthBytes: m.lengthBytes,
        comment: `${m.title} (${m.releaseYear}) — Authorized Demo Release on MovieFlix`,
      });
    }
    for (const s of DEMO_SERIES) {
      buildTorrentAsset({
        key: s.torrentKey,
        releaseFilename: s.packFilename,
        lengthBytes: s.packBytes,
        comment: `${s.title} (${s.releaseYear}) Complete Pack — MovieFlix`,
      });
      for (const sn of s.seasons) {
        for (const ep of sn.episodes) {
          buildTorrentAsset({
            key: ep.torrentKey,
            releaseFilename: ep.releaseFilename,
            lengthBytes: ep.lengthBytes,
            comment: `${s.title} S${sn.seasonNumber}E${ep.episodeNumber}: ${ep.title} — MovieFlix`,
          });
        }
      }
    }
  };

  const alreadySeeded = sqlite
    .prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'private_demo_seeded'")
    .get() as { setting_value: string } | undefined;

  const counts = sqlite
    .prepare(
      'SELECT (SELECT COUNT(*) FROM movies) as m, (SELECT COUNT(*) FROM series) as s'
    )
    .get() as { m: number; s: number };

  if (alreadySeeded?.setting_value === '1' || counts.m > 0 || counts.s > 0) {
    // Keep any existing demo torrent files intact on disk if DB references them
    const hasDemoMovies = sqlite
      .prepare("SELECT 1 FROM movies WHERE id LIKE 'demo-movie-%' LIMIT 1")
      .get();
    const hasDemoSeries = sqlite
      .prepare("SELECT 1 FROM series WHERE id LIKE 'demo-series-%' LIMIT 1")
      .get();
    if (hasDemoMovies || hasDemoSeries) {
      ensureMovieTorrentFiles();
    }
    return;
  }

  ensureMovieTorrentFiles();

  const genreRows = sqlite.prepare('SELECT id, slug FROM genres').all() as Array<{
    id: string;
    slug: string;
  }>;
  const genreBySlug = new Map(genreRows.map((g) => [g.slug, g.id]));

  const insertMovie = sqlite.prepare(
    `INSERT OR IGNORE INTO movies (
       id, title, slug, description, poster_key, backdrop_key,
       torrent_key, magnet_link, torrent_size, video_quality, trailer_youtube_url,
       upload_status, release_year, duration, language, country,
       director, cast_list, rating, is_featured, status, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?, ?, ?, ?, ?, ?, 'published', datetime('now', ?), datetime('now', ?))`
  );
  const insertMovieGenre = sqlite.prepare(
    'INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)'
  );
  const insertMovieView = sqlite.prepare(
    "INSERT INTO movie_views (id, movie_id, session_id, viewed_at) VALUES (?, ?, ?, datetime('now', ?))"
  );

  const insertSeries = sqlite.prepare(
    `INSERT OR IGNORE INTO series (
       id, title, slug, description, poster_key, backdrop_key,
       torrent_key, magnet_link, torrent_size, trailer_youtube_url,
       release_year, language, country, director, cast_list, rating, is_featured, status,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', datetime('now', ?), datetime('now', ?))`
  );
  const insertSeriesGenre = sqlite.prepare(
    'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
  );
  const insertSeason = sqlite.prepare(
    'INSERT OR IGNORE INTO seasons (id, series_id, season_number, title, description) VALUES (?, ?, ?, ?, ?)'
  );
  const insertEpisode = sqlite.prepare(
    `INSERT OR IGNORE INTO episodes (
       id, series_id, season_id, title, episode_number, description, duration,
       thumbnail_key, torrent_key, magnet_link, torrent_size, video_quality,
       trailer_youtube_url, upload_status, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', 'published')`
  );
  const insertEpisodeView = sqlite.prepare(
    "INSERT INTO episode_views (id, episode_id, session_id, viewed_at) VALUES (?, ?, ?, datetime('now', ?))"
  );

  const tx = sqlite.transaction(() => {
    for (const m of DEMO_MOVIES) {
      const { magnetLink } = buildTorrentAsset({
        key: m.torrentKey,
        releaseFilename: m.releaseFilename,
        lengthBytes: m.lengthBytes,
        comment: `${m.title} (${m.releaseYear}) — MovieFlix`,
      });
      const offset = `-${m.createdDaysAgo} days`;
      insertMovie.run(
        m.id,
        m.title,
        m.slug,
        m.description,
        m.posterKey,
        m.backdropKey,
        m.torrentKey,
        magnetLink,
        m.torrentSize,
        m.videoQuality,
        m.trailerYoutubeUrl,
        m.releaseYear,
        m.duration,
        m.language,
        m.country,
        m.director,
        m.cast,
        m.rating,
        m.isFeatured ? 1 : 0,
        offset,
        offset
      );

      for (const slug of m.genreSlugs) {
        const gid = genreBySlug.get(slug);
        if (gid) insertMovieGenre.run(m.id, gid);
      }

      for (let i = 0; i < m.demoViews; i++) {
        const hoursAgo = `-${(i * 3) % 140} hours`;
        insertMovieView.run(crypto.randomUUID(), m.id, `demo-session-${m.slug}-${i}`, hoursAgo);
      }
    }

    DEMO_SERIES.forEach((s, idx) => {
      const { magnetLink: seriesMagnet } = buildTorrentAsset({
        key: s.torrentKey,
        releaseFilename: s.packFilename,
        lengthBytes: s.packBytes,
        comment: `${s.title} (${s.releaseYear}) Complete Pack — MovieFlix`,
      });
      const offset = `-${idx + 1} days`;
      insertSeries.run(
        s.id,
        s.title,
        s.slug,
        s.description,
        s.posterKey,
        s.backdropKey,
        s.torrentKey,
        seriesMagnet,
        s.torrentSize,
        s.trailerYoutubeUrl,
        s.releaseYear,
        s.language,
        s.country,
        s.director,
        s.cast,
        s.rating,
        s.isFeatured ? 1 : 0,
        offset,
        offset
      );

      for (const slug of s.genreSlugs) {
        const gid = genreBySlug.get(slug);
        if (gid) insertSeriesGenre.run(s.id, gid);
      }

      for (const sn of s.seasons) {
        const seasonId = `${s.id}-s${sn.seasonNumber}`;
        insertSeason.run(seasonId, s.id, sn.seasonNumber, sn.title, sn.description);

        for (const ep of sn.episodes) {
          const epId = `${seasonId}-e${ep.episodeNumber}`;
          const { magnetLink: epMagnet } = buildTorrentAsset({
            key: ep.torrentKey,
            releaseFilename: ep.releaseFilename,
            lengthBytes: ep.lengthBytes,
            comment: `${s.title} S${sn.seasonNumber}E${ep.episodeNumber} — MovieFlix`,
          });
          insertEpisode.run(
            epId,
            s.id,
            seasonId,
            ep.title,
            ep.episodeNumber,
            ep.description,
            ep.duration,
            ep.thumbnailKey,
            ep.torrentKey,
            epMagnet,
            ep.torrentSize,
            ep.videoQuality,
            ep.trailerYoutubeUrl
          );

          for (let i = 0; i < ep.demoViews; i++) {
            const hoursAgo = `-${(i * 4) % 140} hours`;
            insertEpisodeView.run(crypto.randomUUID(), epId, `demo-ep-${epId}-${i}`, hoursAgo);
          }
        }
      }
    });

    sqlite
      .prepare(
        `INSERT INTO site_settings (id, setting_key, setting_value)
         VALUES (?, 'private_demo_seeded', '1')
         ON CONFLICT(setting_key) DO UPDATE SET setting_value = '1'`
      )
      .run(crypto.randomUUID());
  });

  tx();
}
