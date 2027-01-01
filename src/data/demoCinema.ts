import type { CinemaFilm } from '../types/player';

export const DEMO_CINEMA_FILMS: CinemaFilm[] = [
  {
    id: 'tehran-nocturne',
    posterUrl: '/src/assets/images/cinema_tehran_nocturne_1798804876715.jpg',
    basePalette: {
      r: 38,
      g: 56,
      b: 82,
      accentR: 212,
      accentG: 146,
      accentB: 72,
    },
    focalPoint: { x: 0.49, y: 0.54 },
    identity: {
      nativeTitle: 'شب‌گردی تهران',
      title: 'Tehran Nocturne',
      year: 2026,
      runtimeSec: 96,
      director: 'Dariush Farhadi',
      cinematographer: 'Mina Kaviani',
      aspectRatio: '2.39:1 Anamorphic',
      resolutionBadge: '4K UHD · 24fps',
      colorProfile: 'HDR10 · DCI-P3',
      origin: 'Tehran · Autumn Rain Sequence',
      synopsis:
        'At blue hour after an autumn downpour, architect Kaveh crosses a quiet travertine courtyard in northern Tehran, carrying blueprints for a vanishing neighborhood.',
      productionNote:
        'Shot on vintage anamorphic glass using only practical tungsten interior windows and wet-stone dusk reflections.',
    },
    audioTracks: [
      {
        id: 'tn-fa-atmos',
        label: 'Persian Original',
        language: 'FA',
        channels: '5.1 Spatial',
        codec: 'Dolby Atmos',
      },
      {
        id: 'tn-dir-comm',
        label: 'Director Commentary',
        language: 'EN',
        channels: '2.0 Stereo',
        codec: 'AAC Lossless',
      },
    ],
    subtitleTracks: [
      {
        id: 'tn-en-srt',
        label: 'English (Annotated)',
        language: 'EN',
        format: 'SRT',
        rawContent: `1
00:00:01,200 --> 00:00:06,800
Kaveh: After dusk, the travertine courtyard remembers every footstep in silence.

2
00:00:07,400 --> 00:00:13,500
Kaveh: Beneath the Alborz ridge, wet stone holds the warmth of distant windows.

3
00:00:14,200 --> 00:00:20,400
Narrator: In Tehran, twilight is a brief barzakh between memory and concrete.

4
00:00:21,200 --> 00:00:27,600
Kaveh: An architect rarely builds for the present; we draft quiet shelters for return.

5
00:00:28,400 --> 00:00:35,000
Kaveh: Listen closely—even the rain slows down when it meets old brick.

6
00:00:36,000 --> 00:00:43,500
Narrator: Every room upstairs burns amber, waiting for someone who left no forwarding key.

7
00:00:44,500 --> 00:00:52,000
Kaveh: If a building keeps its shenasnameh, its silhouette never turns into a stranger.

8
00:00:53,000 --> 00:01:02,000
Kaveh: Across the courtyard, the city exhales mist toward the northern mountains.

9
00:01:03,000 --> 00:01:14,000
Narrator: Blue hour fades, yet the warm reflection lingers along the rain-slicked granite.

10
00:01:15,000 --> 00:01:28,000
Kaveh: Tomorrow we open the east archive and let the morning light measure what endures.`,
      },
      {
        id: 'tn-bilingual-vtt',
        label: 'Persian / English Dual',
        language: 'FA/EN',
        format: 'VTT',
        rawContent: `WEBVTT
Kind: captions
Language: fa-en

00:00:01.200 --> 00:00:06.800
Kaveh: پس از غروب، حیاط سنگ‌فرش هر قدم را در سکوت به یاد می‌آورد. (The courtyard remembers every step.)

00:00:07.400 --> 00:00:13.500
Kaveh: زیر دامنه‌ی البرز، سنگ خیس گرمای پنجره‌ها را نگه می‌دارد.

00:00:14.200 --> 00:00:20.400
Narrator: گرگ‌ومیش در تهران برزخی میان خاطره و معماری است.

00:00:21.200 --> 00:00:27.600
Kaveh: معمار برای امروز نمی‌سازد؛ پناهگاهی آرام برای بازگشت طراحی می‌کند.

00:00:28.400 --> 00:00:35.000
Kaveh: باران هم وقتی به آجر قدیمی می‌رسد، آهسته‌تر می‌بارد.

00:00:44.500 --> 00:00:52.000
Kaveh: اگر بنا شناسنامه خود را حفظ کند، هرگز بیگانه نمی‌شود.`,
      },
    ],
    annotations: {
      travertine: {
        term: 'Travertine',
        normalized: 'travertine',
        translation: 'سنگ تراورتن (Sang-e Travertan)',
        pronunciation: '/ˈtræv.ər.tiːn/',
        meaning: 'Porous limestone quarried across northern and central Iran, prized for modernist facades.',
        sceneContext: 'The rain-slicked courtyard paving acts as a mirror for amber interior light.',
        castNote: 'Production Design · Nima Sharifi',
      },
      courtyard: {
        term: 'Courtyard',
        normalized: 'courtyard',
        translation: 'حیاط مرکزی (Hayat-e Markazi)',
        pronunciation: '/ˈkɔːrt.jɑːrd/',
        meaning: 'Inward-facing architectural sanctuary uniting water, stone, and quiet refuge.',
        sceneContext: 'Kaveh crosses the courtyard axis from left to right in one continuous tracking shot.',
      },
      alborz: {
        term: 'Alborz',
        normalized: 'alborz',
        translation: 'رشته‌کوه البرز',
        pronunciation: '/ælˈbɔːrz/',
        meaning: 'The snow-capped mountain range framing Tehran’s northern skyline.',
        sceneContext: 'Visible through the blue dusk haze on the far right horizon.',
      },
      barzakh: {
        term: 'Barzakh',
        normalized: 'barzakh',
        translation: 'برزخ (Liminal Threshold)',
        pronunciation: '/bærˈzæx/',
        meaning: 'A poetic Persian/Arabic term describing an intermediate realm between two states.',
        sceneContext: 'Refers to the fleeting twenty-minute blue hour between day and night.',
      },
      twilight: {
        term: 'Twilight',
        normalized: 'twilight',
        translation: 'گرگ‌ومیش (Gorg-o-Mish)',
        pronunciation: '/ˈtwaɪ.laɪt/',
        meaning: 'Literally "wolf-and-sheep" hour in Persian—when silhouettes blur before darkness.',
        sceneContext: 'Dictates the dual warm-amber / cobalt-slate lighting ratio of the scene.',
      },
      shenasnameh: {
        term: 'Shenasnameh',
        normalized: 'shenasnameh',
        translation: 'شناسنامه (Identity Booklet)',
        pronunciation: '/ʃe.nɒːs.nɒːˈme/',
        meaning: 'Official birth and identity record; metaphorically, the soul and provenance of a work.',
        sceneContext: 'Anchors the film’s central motif on preserving architectural heritage.',
        castNote: 'Kaveh (Played by Payam Razi)',
      },
      amber: {
        term: 'Amber',
        normalized: 'amber',
        translation: 'کهربایی (Kahrabayi)',
        pronunciation: '/ˈæm.bər/',
        meaning: 'Warm 2700K tungsten glow contrasting against cold dusk skylight.',
        sceneContext: 'Balanced specifically for HDR10 specular reflections on wet stone.',
      },
    },
    quizQuestions: [
      {
        id: 'tn-q1',
        triggerSec: 18,
        category: 'Identity',
        prompt: 'In the film’s identity card (شناسنامه), how was this twilight courtyard sequence lit?',
        options: [
          'Practical interior tungsten windows & dusk sky only',
          'Overhead crane HMI studio banks',
          'Post-production day-for-night color replacement',
        ],
        correctIndex: 0,
        explanation:
          'Cinematographer Mina Kaviani relied strictly on practical 2700K window glow and natural blue-hour sky reflections across the wet travertine.',
      },
      {
        id: 'tn-q2',
        triggerSec: 46,
        category: 'Dialogue',
        prompt: 'What does the Persian architectural metaphor "Barzakh" signify in the narrator’s line?',
        options: [
          'A fortified mountain pass north of Tehran',
          'A liminal threshold between memory and concrete at twilight',
          'The central water basin inside a courtyard',
        ],
        correctIndex: 1,
        explanation:
          'In the script, barzakh evokes the fleeting twilight interval where past memory and contemporary stone coexist.',
      },
      {
        id: 'tn-q3',
        triggerSec: 72,
        category: 'Cinematography',
        prompt: 'Which lens format gives Tehran Nocturne its wide horizontal flare and framing?',
        options: ['1.33:1 Academy Spherical', '2.39:1 Vintage Anamorphic', '1.85:1 Super 35'],
        correctIndex: 1,
        explanation:
          'Tehran Nocturne is framed in 2.39:1 Anamorphic, accentuating horizontal courtyard reflections and the distant Alborz ridgeline.',
      },
    ],
  },
  {
    id: 'kyoto-glassworks',
    posterUrl: '/src/assets/images/cinema_kyoto_glassworks_1798804876336.jpg',
    basePalette: {
      r: 34,
      g: 42,
      b: 48,
      accentR: 232,
      accentG: 138,
      accentB: 54,
    },
    focalPoint: { x: 0.45, y: 0.48 },
    identity: {
      nativeTitle: '硝子の記憶',
      title: 'Kyoto Glassworks',
      year: 2025,
      runtimeSec: 84,
      director: 'Kenji Takahashi',
      cinematographer: 'Haruka Sato',
      aspectRatio: '1.85:1 Spherical',
      resolutionBadge: '4K UHD · 24fps',
      colorProfile: 'HDR10 · HLG',
      origin: 'Kyoto · Ohara Workshop',
      synopsis:
        'An observational portrait of master glassblower Morimoto at dawn as morning sunbeams pierce cedar smoke and meet a 1,150°C glory hole.',
      productionNote:
        'Captured with a single Leica Summilux prime lens in natural morning mist without artificial fill.',
    },
    audioTracks: [
      {
        id: 'kg-jp-stereo',
        label: 'Japanese Original',
        language: 'JA',
        channels: '5.1 Spatial',
        codec: 'FLAC 24-bit',
      },
      {
        id: 'kg-foley',
        label: 'Pure Workshop Ambience',
        language: 'INT',
        channels: '2.0 Binaural',
        codec: 'PCM',
      },
    ],
    subtitleTracks: [
      {
        id: 'kg-en-srt',
        label: 'English (Annotated)',
        language: 'EN',
        format: 'SRT',
        rawContent: `1
00:00:01,500 --> 00:00:07,500
Morimoto: Before the town wakes, the skylight paints the charcoal timber silver.

2
00:00:08,200 --> 00:00:15,000
Morimoto: On the blowpipe, molten silica listens to breath rather than force.

3
00:00:16,000 --> 00:00:23,500
Narrator: In Japanese craft, ma is the pause between turning the iron and letting gravity speak.

4
00:00:24,500 --> 00:00:32,000
Morimoto: Eleven hundred degrees glows like honey, yet cools within three heartbeats.

5
00:00:33,000 --> 00:00:41,000
Morimoto: A shokunin never rushes the annealing kiln; patience is written into transparency.

6
00:00:42,000 --> 00:00:52,000
Narrator: Dust motes drift through morning rays as the vessel finds its quiet symmetry.`,
      },
    ],
    annotations: {
      blowpipe: {
        term: 'Blowpipe',
        normalized: 'blowpipe',
        translation: '吹き竿 (Fukizao)',
        pronunciation: '/ˈbloʊ.paɪp/',
        meaning: 'Hollow steel rod rotated continuously so molten glass remains centered by gravity.',
        sceneContext: 'Morimoto balances the 1.4-meter iron pipe effortlessly across the studio yoke.',
      },
      ma: {
        term: 'Ma',
        normalized: 'ma',
        translation: '間 (Negative Space / Pause)',
        pronunciation: '/mɑː/',
        meaning: 'Classical Japanese aesthetic principle honoring interval, stillness, and breath.',
        sceneContext: 'Heard in the deliberate silence between kiln roar and wood-block shaping.',
      },
      shokunin: {
        term: 'Shokunin',
        normalized: 'shokunin',
        translation: '職人 (Master Artisan)',
        pronunciation: '/ʃoʊ.kuː.niːn/',
        meaning: 'Craftsperson devoted to lifelong mastery and ethical responsibility toward material.',
        sceneContext: 'Morimoto represents a fourth-generation Kyoto glass studio lineage.',
      },
      annealing: {
        term: 'Annealing',
        normalized: 'annealing',
        translation: '徐冷 (Jorei)',
        pronunciation: '/əˈniː.lɪŋ/',
        meaning: 'Controlled slow cooling inside a secondary kiln to relieve internal thermal stress.',
        sceneContext: 'Without 14 hours of annealing, hand-blown vessels shatter as they cool.',
      },
    },
    quizQuestions: [
      {
        id: 'kg-q1',
        triggerSec: 20,
        category: 'Scene Lore',
        prompt: 'What does the Japanese aesthetic concept "Ma" (間) refer to in Morimoto’s craft?',
        options: [
          'The chemical glaze applied to cedar walls',
          'The intentional pause and spatial interval between movements',
          'The temperature gauge on the brick furnace',
        ],
        correctIndex: 1,
        explanation:
          'Ma signifies the deliberate pause—giving gravity and molten glass a moment to settle into balance.',
      },
      {
        id: 'kg-q2',
        triggerSec: 38,
        category: 'Identity',
        prompt: 'Which lens and lighting setup defines Kyoto Glassworks?',
        options: [
          'Leica Summilux prime with natural skylight & furnace glow',
          '200mm telephoto with dual tungsten softboxes',
          'Anamorphic zoom under fluorescent studio tubes',
        ],
        correctIndex: 0,
        explanation:
          'Haruka Sato filmed with a Leica Summilux prime, letting real dawn skylight beams and the furnace fire sculpt the room.',
      },
    ],
  },
  {
    id: 'meridian-drift',
    posterUrl: '/src/assets/images/cinema_meridian_drift_1798804877967.jpg',
    basePalette: {
      r: 30,
      g: 48,
      b: 70,
      accentR: 186,
      accentG: 162,
      accentB: 112,
    },
    focalPoint: { x: 0.34, y: 0.49 },
    identity: {
      nativeTitle: 'Meridian Drift',
      title: 'Meridian Drift',
      year: 2026,
      runtimeSec: 78,
      director: 'Astrid Lindqvist',
      cinematographer: 'Soren Halvorsen',
      aspectRatio: '2.00:1 Univisium',
      resolutionBadge: '4K UHD · 24fps',
      colorProfile: 'HDR10 · Rec.2020',
      origin: 'Western Norway · Aurland Fjord',
      synopsis:
        'A lone figure watches the winter solstice tide settle inside a cantilevered concrete pavilion above a still Norwegian fjord.',
      productionNote:
        'Recorded during a single 22-minute blue hour above Aurland; a lone kerosene lantern serves as the sole warm anchor.',
    },
    audioTracks: [
      {
        id: 'md-no-spatial',
        label: 'Norwegian / Ambient',
        language: 'NO',
        channels: '5.1 Spatial',
        codec: 'Dolby Atmos',
      },
    ],
    subtitleTracks: [
      {
        id: 'md-en-vtt',
        label: 'English (Annotated)',
        language: 'EN',
        format: 'VTT',
        rawContent: `WEBVTT

00:00:01.000 --> 00:00:07.000
Ingrid: At sixty-one degrees north, blue hour lingers like held breath over the fjord.

00:00:08.000 --> 00:00:15.000
Ingrid: Raw brutalist concrete answers the granite ridge without competing with the tide.

00:00:16.000 --> 00:00:24.000
Narrator: One lantern on the upper deck measures the distance between shelter and solstice.

00:00:25.000 --> 00:00:34.000
Ingrid: When the water mirrors the meridian cloud, horizon and memory become identical.`,
      },
    ],
    annotations: {
      fjord: {
        term: 'Fjord',
        normalized: 'fjord',
        translation: 'Fjord (Glacial Inlet)',
        pronunciation: '/fjɔːrd/',
        meaning: 'Deep, steep-walled sea inlet carved by ancient coastal glaciers.',
        sceneContext: 'Aurland Fjord acts as a giant natural mirror doubling the blue-hour sky.',
      },
      brutalist: {
        term: 'Brutalist',
        normalized: 'brutalist',
        translation: 'Béton Brut (Raw Concrete)',
        pronunciation: '/ˈbruː.təl.ɪst/',
        meaning: 'Architectural language celebrating honest, cast-in-place board-formed concrete.',
        sceneContext: 'The pavilion’s open bays frame mountain mist like living cinema screens.',
      },
      solstice: {
        term: 'Solstice',
        normalized: 'solstice',
        translation: 'Vintersolverv (Winter Solstice)',
        pronunciation: '/ˈsɒl.stɪs/',
        meaning: 'Astronomical moment of shortest daylight, creating extended northern twilight.',
        sceneContext: 'Provides the unbroken indigo-slate tonal gradient across the whole film.',
      },
    },
    quizQuestions: [
      {
        id: 'md-q1',
        triggerSec: 17,
        category: 'Identity',
        prompt: 'What serves as the sole warm light source inside the concrete pavilion?',
        options: [
          'A single kerosene lantern on the upper deck',
          'Concealed architectural LED cove strips',
          'A submerged underwater floodlight',
        ],
        correctIndex: 0,
        explanation:
          'A single kerosene lantern anchors the warm 2200K focal point against the vast Nordic blue hour.',
      },
    ],
  },
];
