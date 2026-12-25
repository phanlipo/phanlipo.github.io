/* Shared songs (public domain only) for the Liederbuch (songbook/) and the Klavier (piano/).
   Each song is one melody written as tokens "Note:beats" – e.g. "C4" (a quarter), "G4:2" (half),
   "E4:1.5" (dotted quarter), "D#5:.25" (sixteenth), "r:1" (rest), "C4:.5t" (triplet eighth: the written length with a
   "t", three in the time of two; a triplet must be complete and stay inside its bar), "G4:2~" (tied to the next note, which has
   the same pitch – also over a bar line). "|" marks a bar line and is checked
   against the meter (Songs.bars throws if a bar is too long or too short). "[3/4]" at the start of a bar changes the
   meter from there on (Wilhelmus). Note names: C4 = middle C,
   "#" sharp, "b" flat (also "H" for the German B). Beats are quarter notes.
   lyrics: one string per verse, in ABC "w:" style – "-" between syllables, "_" holds the previous
   syllable over the next note, "*" leaves a note without text;
   "‿" joins two words sung on one note (French elision: "gloi-re‿est").
   credits: { melody, text } – "trad" = traditional; only songs whose melody and text are in the
   public domain (authors died more than 70 years ago, or traditional).
   eg: number in the Evangelisches Gesangbuch (German Protestant hymnal, Stammteil) – only for songs printed there;
   the melody and text follow the public-domain originals, not the hymnal's modern settings.
   country: { de, en } – only for national anthems (shown and searched in the song picker).
   group: one of GROUPS (below). Melodies are written in C major (the scale numbers count from C).
   Sources for checking melodies: de.wikibooks.org Liederbuch, Mutopia Project (public domain editions);
   anthems: scores in the Wikipedia articles, Valerius 1626 – only the public-domain melody, no modern arrangement.
   piano: optional extras for the Klavier app – more parts (same token format) and their names. */
(function () {
'use strict';

// A canon voice: the same melody later (rest of `beats`) and shifted by `semis` semitones
function canon(melody, beats, semis) {
  return 'r:' + beats + ' ' + melody.replace(/\|/g, ' ').trim().split(/\s+/).map(tok => {
    const [nm, len] = tok.split(':');
    if (nm === 'r') return tok;
    const n = parseNote(nm);
    return NAMES[(n + semis) % 12] + (Math.floor((n + semis) / 12) - 1) + (len ? ':' + len : '');
  }).join(' ');
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const JAKOB = 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | ' +
  'G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2';

// Flohwalzer (G♭ major, 2/4): bass note (left hand), then a chord (right hand) twice, then the upbeat E♭–D♭.
// Three voices: right hand top (melody), right hand lower chord note, left hand. Section on G♭, then on D♭ (A♭+C♭).
const FLOH = (() => {
  const v = { top: ['Eb5:.25 Db5:.25 |'], low: ['r:.5 |'], bass: ['r:.5 |'] };
  const bar = (top, low, bass) => { v.top.push(top + ' |'); v.low.push(low + ' |'); v.bass.push(bass + ' |'); };
  const T = { top: 'Db5', low: 'Bb4', bass: 'Gb3' }, D = { top: 'Cb5', low: 'Ab4', bass: 'Db3' };
  const plain = c => bar(`r:.5 ${c.top}:.5 ${c.top}:.5 Eb5:.25 Db5:.25`, `r:.5 ${c.low}:.5 ${c.low}:.5 r:.5`, `${c.bass}:.5 r:1.5`);
  const turn = (a, b) => bar(`r:.5 ${a.top}:.5 r:.5 ${b.top}:.5`, `r:.5 ${a.low}:.5 r:.5 ${b.low}:.5`, `${a.bass}:.5 r:.5 ${b.bass}:.5 r:.5`);
  for (let r = 0; r < 2; r++) {
    plain(T); plain(T); turn(T, D); plain(T);
    plain(D); plain(D); turn(D, T); plain(D);
  }
  bar('Db5:2', 'Bb4:2', 'Gb3:2');
  const join = a => a.join(' ').replace(/ \|$/, '');
  return { top: join(v.top), low: join(v.low), bass: join(v.bass) };
})();

const LIST = [
  {
    id: 'entchen', group: 'kids',
    title: { de: 'Alle meine Entchen', en: 'All My Little Ducklings' },
    meter: '4/4', bpm: 120,
    melody: 'C4 D4 E4 F4 | G4:2 G4:2 | A4 A4 A4 A4 | G4:4 | A4 A4 A4 A4 | G4:4 | ' +
      'F4 F4 F4 F4 | E4:2 E4:2 | D4 D4 D4 D4 | C4:4',
    lyrics: ['Al-le mei-ne Ent-chen schwim-men auf dem See, schwim-men auf dem See. ' +
      'Köpf-chen in das Was-ser, Schwänz-chen in die Höh.'],
    credits: { melody: 'trad', text: 'trad' },
    piano: { parts: { de: ['Melodie', 'Begleitung'], en: ['Melody', 'Accompaniment'] },
      voices: ['C3:4 C3:4 F3:4 C3:4 F3:4 C3:4 F3:4 C3:4 G3:4 C3:4'] }
  },
  {
    id: 'haenschen', group: 'kids',
    title: { de: 'Hänschen klein', en: 'Little Hans' },
    meter: '4/4', bpm: 112,
    melody: 'G4 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4 | ' +
      'D4 D4 D4 D4 | D4 E4 F4:2 | E4 E4 E4 E4 | E4 F4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4',
    lyrics: ['Häns-chen klein ging al-lein in die wei-te Welt hin-ein. Stock und Hut steht ihm gut, ist gar wohl-ge-mut. ' +
      'A-ber Mut-ter wei-net sehr, hat ja nun kein Häns-chen mehr. „Wünsch dir Glück!“, sagt ihr Blick, „kehr nur bald zu-rück!“'],
    credits: { melody: 'trad', text: 'Franz Wiedemann (1860)' }
  },
  {
    id: 'jakob', group: 'kids',
    title: { de: 'Bruder Jakob', en: 'Brother John' },
    meter: '4/4', bpm: 108,
    melody: JAKOB,
    lyrics: ['Bru-der Ja-kob, Bru-der Ja-kob, schläfst du noch? Schläfst du noch? ' +
      'Hörst du nicht die Glo-cken? Hörst du nicht die Glo-cken? Ding, dang, dong! Ding, dang, dong!'],
    credits: { melody: 'trad', text: 'trad' },
    piano: { parts: { de: ['Stimme 1', 'Stimme 2 (Kanon)'], en: ['Voice 1', 'Voice 2 (round)'] },
      voices: [canon(JAKOB, 8, -12)] }
  },
  {
    id: 'haensel-gretel', group: 'kids',
    title: { de: 'Hänsel und Gretel', en: 'Hansel and Gretel' },
    meter: '4/4', bpm: 120,
    melody: 'G4:2 E4 F4 | G4:2 E4 C4 | D4 C4 D4 E4 | C4:3 r | G4:2 E4 F4 | G4:2 E4 C4 | D4 C4 D4 E4 | C4:2 r C4 | ' +
      'D4 D4 D4 E4 | F4:2 D4 D4 | E4 D4 E4 F4 | G4:3 r | G4:2 E4 F4 | G4:2 E4 C4 | D4 C4 D4 E4 | C4:3 r',
    lyrics: ['Hän-sel und Gre-tel ver-lie-fen sich im Wald. Es war so fins-ter und auch so bit-ter kalt. ' +
      'Sie ka-men an ein Häus-chen von Pfef-fer-ku-chen fein. Wer mag der Herr wohl von die-sem Häus-chen sein?'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'kuckuck-esel', group: 'kids',
    title: { de: 'Der Kuckuck und der Esel', en: 'The Cuckoo and the Donkey' },
    meter: '4/4', bpm: 116, upbeat: 1,
    melody: 'G4 | E4 G4 E4 G4 | F4 F4 r F4 | D4 F4 D4 F4 | E4:2 r G4:.5 F4:.5 | E4 E4 E4 E4 | F4 F4 r F4:.5 E4:.5 | ' +
      'D4 D4 D4 D4 | E4 E4 r C4 | C4 D4 E4 F4 | G4:1.5 A4:.5 G4 F4 | E4 E4 D4 D4 | C4:3',
    lyrics: ['Der Kuck-uck und der E-sel, die hat-ten ei-nen Streit: wer _ wohl am bes-ten sän-ge, wer _ wohl am bes-ten sän-ge ' +
      'zur schö-nen Mai-en-zeit, _ _ zur schö-nen Mai-en-zeit.'],
    credits: { melody: 'Carl Friedrich Zelter (1810)', text: 'Hoffmann von Fallersleben (1835)' }
  },
  {
    id: 'maennlein', group: 'kids',
    title: { de: 'Ein Männlein steht im Walde', en: 'A Little Man Stands in the Forest' },
    meter: '4/4', bpm: 112, upbeat: 1,
    melody: 'G3 | C4 D4 E4 F4 | G4:2 A4 F4 | E4:2 D4:2 | C4:2 r G3 | C4 D4 E4 F4 | G4:2 A4 F4 | E4:2 D4:2 | C4:2 r:2 | ' +
      'G4:1.5 F4:.5 E4 G4 | F4 E4 D4:2 | G4:1.5 F4:.5 E4 G4 | F4 E4 D4:2 | C4 D4 E4 F4 | G4:2 A4 F4 | E4:2 D4:2 | C4:2',
    lyrics: ['Ein Männ-lein steht im Wal-de ganz still und stumm, es hat von lau-ter Pur-pur ein Mänt-lein um. ' +
      'Sagt, wer mag das Männ-lein sein, das da steht im Wald al-lein mit dem pur-pur-ro-ten _ Män-te-lein?'],
    credits: { melody: 'trad', text: 'Hoffmann von Fallersleben (1843)' }
  },
  {
    id: 'alle-voegel', group: 'kids',
    title: { de: 'Alle Vögel sind schon da', en: 'All the Birds Are Here Again' },
    meter: '4/4', bpm: 112,
    melody: 'C4:1.5 E4:.5 G4 C5 | A4 C5:.5 A4:.5 G4:2 | F4:1.5 A4:.5 E4 C4 | D4:2 C4:2 | G4 G4 F4 F4 | E4 G4:.5 E4:.5 D4:2 | ' +
      'G4 G4 F4 F4 | E4 G4:.5 E4:.5 D4:2 | C4:1.5 E4:.5 G4 C5 | A4 C5:.5 A4:.5 G4:2 | F4:1.5 G4:.5 E4 C4 | D4:2 C4:2',
    lyrics: ['Al-le Vö-gel sind schon _ da, al-le Vö-gel, al-le! Welch ein Sin-gen, Mu-si-_-ziern, Pfei-fen, Zwit-schern, Ti-ri-_-liern! ' +
      'Früh-ling will nun ein-mar-_-schiern, kommt mit Sang und Schal-le.',
      'Wie sie al-le lus-tig _ sind, flink und froh sich re-gen! Am-sel, Dros-sel, Fink und _ Star und die gan-ze Vo-gel-_-schar ' +
      'wün-schen dir ein fro-hes _ Jahr, lau-ter Heil und Se-gen.'],
    credits: { melody: 'trad', text: 'Hoffmann von Fallersleben (1835)' }
  },
  {
    id: 'vogel', group: 'kids',
    title: { de: 'Kommt ein Vogel geflogen', en: 'A Bird Comes Flying' },
    meter: '3/4', bpm: 120, upbeat: 1,
    melody: 'E4:.5 F4:.5 | G4 E4 E4 | E4 D4 D4:.5 E4:.5 | F4 D4 D4:.5 A4:.5 | G4:2 E4:.5 F4:.5 | ' +
      'G4 E4 E4 | E4 D4 D4:.5 E4:.5 | F4 B3 B3 | C4:2',
    lyrics: ['Kommt ein Vo-gel ge-flo-gen, setzt sich nie-der auf mein’ Fuß, hat ein’ Zet-tel im Schna-bel, von der Mut-ter ein’ Gruß.'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'abc-katze', group: 'kids',
    title: { de: 'ABC, die Katze lief im Schnee', en: 'ABC, the Cat Ran Through the Snow' },
    meter: '4/4', bpm: 108,
    melody: 'C4 E4 G4 r:.5 C5:.5 | G4:.75 F4:.25 E4:.5 D4:.5 C4 r:.5 G4:.5 | F4:.5 E4:.5 D4:.5 C4:.5 B3:.5 C4:.5 D4:.5 G4:.5 | ' +
      'F4:.5 E4:.5 D4:.5 C4:.5 B3:.5 C4:.5 D4:.5 C4:.5 | F4:.75 F4:.25 E4:.5 C4:.5 A4:.75 A4:.25 G4:.5 C5:.5 | ' +
      'G4:.75 F4:.25 E4:.5 D4:.5 C4 r',
    lyrics: ['A, B, C, die Kat-ze lief im Schnee, und als sie dann nach Hau-se kam, da hatt’ sie wei-ße Stie-fel an. ' +
      'O je-mi-ne, o je-mi-ne, die Kat-ze lief im Schnee.'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'hoppe-reiter', group: 'kids',
    title: { de: 'Hoppe, hoppe Reiter', en: 'Ride a Horse, Little Rider' },
    meter: '4/4', bpm: 120,
    melody: 'G4 G4 A4 A4 | G4:2 E4:2 | G4 G4 A4 A4 | G4:2 E4:2 | G4 G4 A4 A4 | G4:2 E4:2 | G4 G4 A4 A4 | G4:2 E4:2 | ' +
      'C4 D4 E4 F4 | G4:2 r:2 | G4 F4 E4 D4 | C4:2 r:2',
    lyrics: ['Hop-pe, hop-pe Rei-ter, wenn er fällt, dann schreit er. Fällt er in den Gra-ben, fres-sen ihn die Ra-ben. ' +
      'Fällt er in den Sumpf, macht der Rei-ter plumps!'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'pferdchen', group: 'kids',
    title: { de: 'Hopp, hopp, hopp, Pferdchen lauf Galopp', en: 'Hop, Hop, Hop, Little Horse, Gallop' },
    meter: '2/4', bpm: 120,
    melody: 'C4 E4 | G4 r | G4:.5 F4:.5 E4:.5 D4:.5 | C4 r | D4:.5 D4:.5 B3:.5 G3:.5 | G4:.5 G4:.5 E4:.5 C4:.5 | ' +
      'D4:.5 D4:.5 B3:.5 G3:.5 | G4:.5 G4:.5 E4:.5 C4:.5 | C4:.5 D4:.5 E4:.5 F4:.5 | G4 r | G4:.5 F4:.5 E4:.5 D4:.5 | C4 r',
    lyrics: ['Hopp, hopp, hopp! Pferd-chen, lauf Ga-lopp! Ü-ber Stock und ü-ber Stei-ne, a-ber brich dir nicht die Bei-ne! ' +
      'Im-mer im Ga-lopp! Hopp, hopp, hopp, hopp, hopp!'],
    credits: { melody: 'Carl Gottlieb Hering (1807)', text: 'Carl Hahn' }
  },
  {
    id: 'laterne', group: 'lantern',
    title: { de: 'Laterne, Laterne', en: 'Lantern, Lantern' },
    meter: '4/4', bpm: 112, upbeat: 1,
    melody: 'A4 | G4:2 E4 A4 | G4:2 E4:2 | G4 G4 E4 A4 | G4:2 E4 C4:.5 E4:.5 | G4 G4 E4 C4:.5 E4:.5 | ' +
      'G4 G4 E4 C4:.5 E4:.5 | G4 G4:.5 G4:.5 A4 A4:.5 A4:.5 | G4 G4 E4',
    lyrics: ['La-ter-ne, La-ter-ne, Son-ne, Mond und Ster-ne. Bren-ne auf, mein Licht, bren-ne auf, mein Licht, ' +
      'a-ber nur mei-ne lie-be La-ter-ne nicht!'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'laterne-gehen', group: 'lantern',
    title: { de: 'Ich geh mit meiner Laterne', en: 'I Walk with My Lantern' },
    meter: '6/8', bpm: 100, upbeat: 0.5,
    melody: 'G3:.5 | C4 C4:.5 E4:.5 C4:.5 E4:.5 | G4:1.5 E4 C4:.5 | D4:.75 D4:.25 D4:.5 D4:.5 E4:.5 D4:.5 | C4:1.5 r G3:.5 | ' +
      'C4 C4:.5 E4:.5 C4:.5 E4:.5 | G4:1.5 E4 C4:.5 | D4:.75 D4:.25 D4:.5 D4:.5 E4:.5 D4:.5 | C4:1.5 r E4:.5 | ' +
      'G4 E4:.5 C4 E4:.5 | G4 E4:.5 C4 C4:.5 | D4:.5 D4:.5 D4:.5 D4:.5 E4:.5 D4:.5 | C4:1.5 r E4:.5 | ' +
      'G4 E4:.5 C4 E4:.5 | G4 E4:.5 C4 C4:.5 | D4:.5 D4:.5 D4:.5 D4:.5 E4:.5 D4:.5 | C4:1.5 r',
    lyrics: ['Ich geh mit mei-ner La-ter-ne und mei-ne La-ter-ne mit mir. Dort o-ben leuch-ten die Ster-ne und un-ten, da leuch-_-ten wir. ' +
      'La-ter-nen-licht, ver-lösch mir nicht! Ra-bim-mel, ra-bam-mel, ra-bumm. La-ter-nen-licht, ver-lösch mir nicht! Ra-bim-mel, ra-bam-mel, ra-bumm.'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'stille-nacht', group: 'christmas', eg: 46,
    title: { de: 'Stille Nacht', en: 'Silent Night' },
    meter: '6/8', bpm: 84,
    melody: 'G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 | ' +
      'A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 | ' +
      'D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5:1.5 G4:.5 E4 | G4:1.5 F4:.5 D4 | C4:3',
    lyrics: ['Stil-le Nacht, _ hei-li-ge Nacht! Al-les schläft, ein-sam wacht nur das trau-te hoch-hei-li-ge Paar. ' +
      'Hol-der Kna-be im lo-cki-gen Haar, schlaf in himm-li-scher Ruh, schlaf in himm-li-scher _ _ Ruh.'],
    credits: { melody: 'Franz Xaver Gruber (1818)', text: 'Joseph Mohr (1816)' }
  },
  {
    id: 'jingle-bells', group: 'christmas',
    title: { de: 'Jingle Bells', en: 'Jingle Bells' },
    meter: '4/4', bpm: 132,
    melody: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | ' +
      'E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | ' +
      'F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4',
    lyrics: ['Jin-gle bells, jin-gle bells, jin-gle all the way! Oh, what fun it is to ride in a one-horse o-pen sleigh! * ' +
      'Jin-gle bells, jin-gle bells, jin-gle all the way! Oh, what fun it is to ride in a one-horse o-pen sleigh!'],
    lyricsLang: 'en',
    credits: { melody: 'James Lord Pierpont (1857)', text: 'James Lord Pierpont (1857)' }
  },
  {
    id: 'alle-jahre', group: 'christmas',
    title: { de: 'Alle Jahre wieder', en: 'Every Year Again' },
    meter: '4/4', bpm: 96,
    melody: 'G4:1.5 A4:.5 G4 F4 | E4:2 D4:2 | C4 D4:.5 E4:.5 F4 E4 | D4:3 r | E4 G4 A4 G4 | C5:2 B4 A4 | G4 F4:.5 E4:.5 F4 G4 | E4:3 r',
    lyrics: ['Al-le Jah-re wie-der kommt das _ Chris-tus-kind auf die Er-de nie-der, _ wo wir _ Men-schen sind.',
      'Kehrt mit sei-nem Se-gen ein in _ je-des Haus, geht auf al-len We-gen _ mit uns _ ein und aus.'],
    credits: { melody: 'Friedrich Silcher (1842)', text: 'Wilhelm Hey (1837)' }
  },
  {
    id: 'kinderlein', group: 'christmas', eg: 43,
    title: { de: 'Ihr Kinderlein, kommet', en: 'O Come, Little Children' },
    meter: '4/4', bpm: 100, upbeat: 1,
    melody: 'G4 | G4 E4:.5 G4:.5 G4 E4:.5 G4:.5 | F4 D4:.5 F4:.5 E4 r:.5 G4:.5 | G4 E4:.5 G4:.5 G4 E4:.5 G4:.5 | ' +
      'F4 D4:.5 F4:.5 E4 r:.5 E4:.5 | D4 D4:.5 D4:.5 F4 F4:.5 F4:.5 | E4 E4:.5 E4:.5 A4 r:.5 A4:.5 | ' +
      'G4 G4:.5 G4:.5 C5 G4:.5 E4:.5 | F4 D4:.5 B3:.5 C4:1.5',
    lyrics: ['Ihr Kin-der-lein, kom-met, o kom-met doch all! Zur Krip-pe her kom-met in Beth-le-hems Stall ' +
      'und seht, was in die-ser hoch-hei-li-gen Nacht der Va-ter im Him-mel für Freu-de uns macht!'],
    credits: { melody: 'Johann Abraham Peter Schulz (1794)', text: 'Christoph von Schmid (1798)' }
  },
  {
    id: 'tannenbaum', group: 'christmas',
    title: { de: 'O Tannenbaum', en: 'O Christmas Tree' },
    meter: '3/4', bpm: 96, upbeat: 1,
    melody: 'G3 | C4:.75 C4:.25 C4:1.5 D4:.5 | E4:.75 E4:.25 E4:1.5 E4:.5 | D4:.5 E4:.5 F4 B3 | D4 C4 r:.5 G4:.5 | ' +
      'G4:.5 E4:.5 A4:1.5 G4:.5 | G4:.5 F4:.5 F4:1.5 F4:.5 | F4:.5 D4:.5 G4:1.5 F4:.5 | F4:.5 E4:.5 E4 r:.5 G3:.5 | ' +
      'C4:.75 C4:.25 C4:1.5 D4:.5 | E4:.75 E4:.25 E4:1.5 E4:.5 | D4:.5 E4:.5 F4 B3 | D4 C4',
    lyrics: ['O Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter! Du grünst nicht nur zur Som-mer-zeit, ' +
      'nein, auch im Win-ter, wenn es schneit. O Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter!'],
    credits: { melody: 'trad', text: 'Ernst Anschütz (1824)' }
  },
  {
    id: 'froh-munter', group: 'christmas',
    title: { de: 'Lasst uns froh und munter sein', en: 'Let Us All Be Glad and Gay' },
    meter: '4/4', bpm: 132,
    melody: 'G4 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 E4 E4:2 | F4 F4 F4:.5 G4:.5 F4:.5 E4:.5 | D4 D4 D4:2 | ' +
      'C4 D4 E4 F4 | G4:.5 A4:.5 G4:.5 A4:.5 G4:2 | C5 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 D4 G4:2 | ' +
      'C5 G4 G4:.5 A4:.5 G4:.5 F4:.5 | E4 D4 C4:2',
    lyrics: ['Lasst uns froh _ und _ mun-ter sein und uns recht _ von _ Her-zen freun! Lus-tig, lus-tig, tra-la-la-la-la, ' +
      'bald ist Ni-ko-laus-_-a-bend da, bald ist Ni-ko-laus-_-a-bend da!'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'leise-rieselt', group: 'christmas',
    title: { de: 'Leise rieselt der Schnee', en: 'Softly Falls the Snow' },
    meter: '3/4', bpm: 100,
    melody: 'E4:2 E4 | D4 E4 D4 | C4:3~ | C4:2 r | C4:2 A3 | C4 B3 A3 | G3:3~ | G3:2 r | ' +
      'D4 C#4 D4 | F4 E4 D4 | C4:3~ | C4:2 r | D4:1.5 A3:.5 A3 | B3 A3 B3 | C4:3~ | C4:2 r',
    lyrics: ['Lei-se rie-selt der Schnee, _ still und starr ruht der See, _ weih-nacht-lich glän-zet der Wald. _ Freu-e dich, Christ-kind kommt bald! _'],
    credits: { melody: 'Eduard Ebel (1895)', text: 'Eduard Ebel (1895)' }
  },
  {
    id: 'morgen-kinder', group: 'christmas',
    title: { de: 'Morgen, Kinder, wird’s was geben', en: 'Tomorrow, Children, There’ll Be Presents' },
    meter: '2/4', bpm: 120,
    melody: 'C4 G3 | A3 G3 | A3:.5 C4:.5 B3:.5 D4:.5 | C4 G3 | E4 E4:.5 F4:.5 | G4 E4 | F4 E4 | D4:2 | ' +
      'C4 G3 | A3 G3 | A3:.5 C4:.5 B3:.5 D4:.5 | C4 G3 | E4 E4:.5 F4:.5 | G4 E4 | F4 E4 | D4:2 | ' +
      'F4 F4 | A4 A4 | D4 D4 | G4:2 | C4 C4 | F4 F4 | E4:.5 D4:.5 C4:.5 B3:.5 | C4:2',
    lyrics: ['Mor-gen, Kin-der, wird’s _ was _ ge-ben, mor-gen _ wer-den wir uns freun! Welch ein Ju-bel, welch _ ein _ Le-ben ' +
      'wird in _ un-serm Hau-se sein! Ein-mal wer-den wir noch wach, hei-ßa, dann ist Weih-_-nachts-_-tag!'],
    credits: { melody: 'Carl Gottlieb Hering (1809)', text: 'Karl Friedrich Splittegarb (1795)' }
  },
  {
    id: 'ros', group: 'christmas', eg: 30,
    title: { de: 'Es ist ein Ros entsprungen', en: 'Lo, How a Rose E’er Blooming' },
    meter: '4/4', bpm: 84, upbeat: 2,
    melody: 'G4:2 | G4 G4 A4 G4 | G4:2 E4:2 | F4:2 E4 D4~ | D4 C4:2 B3 | C4:2 G4:2 | G4 G4 A4 G4 | G4:2 E4:2 | ' +
      'F4:2 E4 D4~ | D4 C4:2 B3 | C4:2 r E4 | D4 B3 C4 A3 | G3:2 r G4 | G4 G4 A4 G4 | G4:2 E4:2 | F4:2 E4 D4~ | ' +
      'D4 C4:2 B3 | C4:4',
    lyrics: ['Es ist ein Ros ent-sprun-gen aus ei-ner _ Wur-zel zart, wie uns die Al-ten sun-gen, von Jes-se _ kam die Art ' +
      'und hat ein Blüm-lein bracht mit-ten im kal-ten Win-ter wohl zu der _ hal-ben Nacht.'],
    credits: { melody: 'Köln (1599)', text: 'Speyer (1599)' }
  },
  {
    id: 'tochter-zion', group: 'christmas', eg: 13,
    title: { de: 'Tochter Zion, freue dich', en: 'Daughter Zion, Rejoice' },
    meter: '4/4', bpm: 108,
    melody: 'G4:2 E4:1.5 F4:.5 | G4:2 C4:2 | D4:.5 E4:.5 F4:.5 G4:.5 F4 E4 | D4:4 | G4:.5 F4:.5 G4:.5 A4:.5 G4 G4 | ' +
      'C5:2 G4:2 | F4 E4 D4 D4 | C4:4 | E4:.5 D4:.5 E4:.5 F4:.5 E4 E4 | D4:2 C4:2 | F4 E4 D4 C4 | B3:4 | ' +
      'C4:.5 B3:.5 C4:.5 D4:.5 C4 C4 | A4:2 F#4:2 | G4 A4:.5 G4:.5 F#4:1.5 G4:.5 | G4:4 | G4:2 E4:1.5 F4:.5 | ' +
      'G4:2 C4:2 | D4:.5 E4:.5 F4:.5 G4:.5 F4 E4 | D4:4 | G4:.5 F4:.5 G4:.5 A4:.5 G4 G4 | C5:2 G4:2 | ' +
      'F4 E4 D4 D4 | C4:4',
    lyrics: ['Toch-ter _ Zi-on, freu-_-_-_-_-e dich, jauch-_-_-_-_-ze laut, Je-ru-_-_-sa-lem! Sieh, _ _ _ _ dein Kö-nig ' +
      'kommt _ _ zu dir, ja, _ _ _ _ er kommt, der Frie-_-_-_-de-fürst. Toch-ter _ Zi-on, freu-_-_-_-_-e dich, ' +
      'jauch-_-_-_-_-ze laut, Je-ru-_-_-sa-lem!',
      'Ho-si-_-an-na, Da-_-_-_-_-vids Sohn, sei _ _ _ _ ge-seg-net dei-_-_-nem Volk! Grün-_-_-_-_-de nun dein ' +
      'ew-_-_-ges Reich, Ho-_-_-_-_-si-an-na in _ _ _ der Höh! Ho-si-_-an-na, Da-_-_-_-_-vids Sohn, sei _ _ _ _ ' +
      'ge-seg-net dei-_-_-nem Volk!',
      'Ho-si-_-an-na, Da-_-_-_-_-vids Sohn, sei _ _ _ _ ge-grü-ßet, Kö-_-_-nig mild! E-_-_-_-_-wig steht dein ' +
      'Frie-_-_-dens-thron, du, _ _ _ _ des ew-gen Va-_-_-_-ters Kind. Ho-si-_-an-na, Da-_-_-_-_-vids Sohn, sei ' +
      '_ _ _ _ ge-grü-ßet, Kö-_-_-nig mild!'],
    credits: { melody: 'Georg Friedrich Händel (1747)', text: 'Friedrich Heinrich Ranke (um 1820)' }
  },
  {
    id: 'wie-soll-ich', group: 'christmas', eg: 11,
    title: { de: 'Wie soll ich dich empfangen', en: 'How Shall I Fitly Meet Thee' },
    meter: '4/4', bpm: 100, upbeat: 1,
    melody: 'C4 | E4 F4 G4 G4 | F4:2 E4 F4 | E4 C4 D4 D4 | C4:2 r C4 | E4 F4 G4 G4 | F4:2 E4 F4 | E4 C4 D4 D4 | ' +
      'C4:2 r G4 | C5:2 B4:2 | A4 G4 G4 F#4 | G4:2 r E4 | G4 G4 F4 E4 | D4:2 r E4 | C4 C4 D4 E4 | F4:2 E4 G4 | ' +
      'F4 E4 D4 D4 | C4:3',
    lyrics: ['Wie soll ich dich emp-fan-gen und wie be-gegn ich dir, o al-ler Welt Ver-lan-gen, o mei-ner See-len Zier? ' +
      'O Je-su, Je-su, set-_-ze mir selbst die Fa-ckel bei, da-mit, was dich er-göt-ze, mir kund und wis-send ' +
      'sei.',
      'Dein Zi-on streut dir Pal-men und grü-ne Zwei-ge hin, und ich will dir in Psal-men er-mun-tern mei-nen ' +
      'Sinn. Mein Her-ze soll dir grü-_-nen in ste-tem Lob und Preis und dei-nem Na-men die-nen, so gut es kann ' +
      'und weiß.'],
    credits: { melody: 'Johann Crüger (1653)', text: 'Paul Gerhardt (1653)' }
  },
  {
    id: 'vom-himmel-hoch', group: 'christmas', eg: 24,
    title: { de: 'Vom Himmel hoch, da komm ich her', en: 'From Heaven Above to Earth I Come' },
    meter: '4/4', bpm: 144, upbeat: 2,
    melody: 'C5:2 | B4:2 A4:2 | B4:2 G4:2 | A4:2 B4:2 | C5:2 C5:2 | C5:2 G4:2 | G4:2 E4:2 | G4:2 F4:2 | E4:2 E4:2 | ' +
      'A4:2 A4:2 | G4:2 B4:2 | C5:2 A4:2 | G4:2 C5:2 | B4:2 A4:2 | G4:2 A4:2 | F4:2 D4:2 | C4:2',
    lyrics: ['Vom Him-mel hoch, da komm ich her, ich bring euch gu-te neu-e Mär; der gu-ten Mär bring ich so viel, ' +
      'da-von ich singn und sa-gen will.',
      'Euch ist ein Kind-lein heut ge-born von ei-ner Jung-frau aus-er-korn, ein Kin-de-lein so zart und fein, ' +
      'das soll eu’r Freud und Won-ne sein.',
      'Es ist der Herr Christ, un-ser Gott, der will euch führn aus al-ler Not, er will eu’r Hei-land sel-ber ' +
      'sein, von al-len Sün-den ma-chen rein.'],
    credits: { melody: 'Martin Luther (1539)', text: 'Martin Luther (1535)' }
  },
  {
    id: 'o-du-froehliche', group: 'christmas', eg: 44,
    title: { de: 'O du fröhliche', en: 'O How Joyfully' },
    meter: '4/4', bpm: 120,
    melody: 'G4:2 A4:2 | G4:1.5 F4:.5 E4 F4 | G4:2 A4:2 | G4:1.5 F4:.5 E4 F4 | G4:2 G4:2 | A4:2 B4 C5 | B4:2 A4:2 | ' +
      'G4:4 | D4:1.5 E4:.5 D4 E4 | F4:1.5 G4:.5 F4:2 | E4:1.5 F4:.5 E4 F4 | G4:1.5 A4:.5 G4:2 | C5 B4 A4 G4 | ' +
      'C5 A4 G4 F4 | E4:2 D4:2 | C4:4',
    lyrics: ['O du fröh-li-che, _ o du se-li-ge, _ gna-den-brin-gen-de Weih-nachts-zeit! Welt _ ging ver-lo-_-ren, ' +
      'Christ _ ist ge-bo-_-ren: Freu-_-e, _ freu-e dich, o Chris-ten-heit!',
      'O du fröh-li-che, _ o du se-li-ge, _ gna-den-brin-gen-de Weih-nachts-zeit! Christ _ ist er-schie-_-nen, ' +
      'uns _ zu ver-süh-_-nen: Freu-_-e, _ freu-e dich, o Chris-ten-heit!',
      'O du fröh-li-che, _ o du se-li-ge, _ gna-den-brin-gen-de Weih-nachts-zeit! Himm-_-li-sche Hee-_-re ' +
      'jauch-_-zen dir Eh-_-re: Freu-_-e, _ freu-e dich, o Chris-ten-heit!'],
    credits: { melody: 'Sizilien (18. Jh.)', text: 'Johannes Daniel Falk (1816), Heinrich Holzschuher (1829)' }
  },
  {
    id: 'lobt-gott-christen', group: 'christmas', eg: 27,
    title: { de: 'Lobt Gott, ihr Christen alle gleich', en: 'Praise God, You Christians, One and All' },
    meter: '4/4', bpm: 112, upbeat: 1,
    melody: 'C4 | G4 G4 G4 G4 | A4 G4:.5 F4:.5 E4 E4 | F4 G4 A4 A4 | G4:2 r G4 | G4 G4 G4 E4 | G4 F4:.5 E4:.5 D4 G4 | ' +
      'E4 D4:.5 C4:.5 D4 D4 | C4:2 E4:2 | G4 F4:.5 E4:.5 D4 D4 | C4:2 r',
    lyrics: ['Lobt Gott, ihr Chris-ten al-le _ gleich, in sei-nem höchs-ten Thron, der heut schließt auf sein ' +
      'Him-mel-_-reich und schenkt uns _ sei-nen Sohn, und schenkt uns _ sei-nen Sohn.',
      'Er kommt aus sei-nes Va-ters _ Schoß und wird ein Kind-lein klein, er liegt dort e-lend, nackt und _ bloß ' +
      'in ei-nem _ Krip-pe-lein, in ei-nem _ Krip-pe-lein.',
      'Heut schließt er wie-der auf die _ Tür zum schö-nen Pa-ra-deis; der Che-rub steht nicht mehr da-_-für. ' +
      'Gott sei Lob, _ Ehr und Preis, Gott sei Lob, _ Ehr und Preis.'],
    credits: { melody: 'Nikolaus Herman (1554)', text: 'Nikolaus Herman (1560)' }
  },
  {
    id: 'kommet-ihr-hirten', group: 'christmas', eg: 48,
    title: { de: 'Kommet, ihr Hirten', en: 'Come, All You Shepherds' },
    meter: '3/4', bpm: 100,
    melody: 'G4 G4:.5 E4:.5 A4:.5 F4:.5 | G4 G4:.5 E4:.5 A4:.5 F4:.5 | G4 E4:.5 G4:.5 D4:.5 E4:.5 | C4:2 r | ' +
      'G4 G4:.5 E4:.5 A4:.5 F4:.5 | G4 G4:.5 E4:.5 A4:.5 F4:.5 | G4 E4:.5 G4:.5 D4:.5 E4:.5 | C4:2 r | ' +
      'C4 E4:.5 C4:.5 E4:.5 G4:.5 | C4 E4:.5 C4:.5 D4:.5 G3:.5 | C4 E4:.5 C4:.5 E4:.5 G4:.5 | ' +
      'C4 E4:.5 C4:.5 D4:.5 G3:.5 | G4 E4:.5 G4:.5 D4:.5 E4:.5 | C4:2',
    lyrics: ['Kom-met, _ ihr _ Hir-ten, _ ihr _ Män-ner _ und _ Fraun, kom-met, _ das _ lieb-li-_-che _ Kind-lein _ zu ' +
      '_ schaun, Chris-tus, der Herr, ist heu-te ge-bo-ren, den Gott zum Hei-land euch hat er-ko-ren. Fürch-tet ' +
      '_ euch _ nicht!',
      'Las-set _ uns _ se-hen _ in _ Beth-le-_-hems _ Stall, was uns _ ver-_-hei-ßen _ der _ himm-li-_-sche _ ' +
      'Schall; was wir dort fin-den, las-set uns kün-den, las-set uns prei-sen in from-men Wei-sen: ' +
      'Hal-le-_-lu-_-ja!',
      'Wahr-lich, _ die _ En-gel _ ver-_-kün-di-_-gen _ heut Beth-le-_-hems _ Hir-ten-_-volk _ gar gro-_-ße _ ' +
      'Freud: Nun soll es wer-den Frie-de auf Er-den, den Men-schen al-len ein Wohl-ge-fal-len: Eh-re _ sei _ ' +
      'Gott!'],
    credits: { melody: 'Olmütz (1847)', text: 'Carl Riedel (1870)' }
  },
  {
    id: 'macht-hoch', group: 'church', eg: 1,
    title: { de: 'Macht hoch die Tür', en: 'Lift Up Your Heads, Ye Mighty Gates' },
    meter: '6/4', bpm: 132, upbeat: 1,
    melody: 'E4 | G4:2 F4 E4:2 D4 | C4 D4 E4 D4:2 G4 | F4:2 F4 E4:2 E4 | D4 C4 D4 C4:2 E4 | D4:2 D4 E4 F#4 G4 | ' +
      'G4 A4 F#4 G4:2 D4 | E4:2 D4 E4 F#4 G4 | G4 A4 F#4 G4:2 G4 | A4:2 G4 A4:2 G4 | A4 G4 F4 E4:2 G4 | ' +
      'A4:2 G4 A4:2 G4 | A4 G4 F4 E4:2 G4 | C4:2 C4 F4:2 E4 | D4:3~ D4:2 G4 | F4:2 E4 D4 C4 D4 | C4:3',
    lyrics: ['Macht hoch die Tür, die Tor _ macht weit; es kommt der Herr der Herr-_-lich-keit, ein Kö-nig al-_-ler Kö-_-nig-reich, ' +
      'ein Hei-land al-_-ler Welt _ zu-gleich, der Heil und Le-ben mit _ sich bringt; der-hal-ben jauchzt, mit Freu-_-den singt: ' +
      'Ge-lo-bet sei mein Gott, _ mein Schöp-fer reich _ von Rat.'],
    credits: { melody: 'Halle (1704)', text: 'Georg Weissel (1623)' }
  },
  {
    id: 'lobe-den-herren', group: 'church', eg: 316,
    title: { de: 'Lobe den Herren', en: 'Praise to the Lord, the Almighty' },
    meter: '3/4', bpm: 120,
    melody: 'C4 C4 G4 | E4:1.5 D4:.5 C4 | B3 A3 G3 | A3 B3 C4 | D4:3 | C4:3 | ' +
      'C4 C4 G4 | E4:1.5 D4:.5 C4 | B3 A3 G3 | A3 B3 C4 | D4:3 | C4:3 | ' +
      'G4 G4 G4 | A4:3 | E4 F4 G4 | G4:1.5 F4:.5 E4 | D4:3 | G3 A3 B3 | C4 D4 E4 | D4:3 | C4:3',
    lyrics: ['Lo-be den Her-ren, den mäch-ti-gen Kö-nig der Eh-ren; lob ihn, o See-le, ver-eint mit den himm-li-schen Chö-ren. ' +
      'Kom-met zu Hauf, Psal-ter und Har-fe, wacht auf, las-set den Lob-ge-sang hö-ren!'],
    credits: { melody: 'Stralsund (1665)', text: 'Joachim Neander (1680)' }
  },
  {
    id: 'lasst-uns-erfreuen', group: 'church',
    title: { de: 'Lasst uns erfreuen', en: 'Let Us Rejoice' },
    meter: '4/4', bpm: 120,
    melody: 'C4:2 C4 D4 | E4 C4 E4 F4 | G4:2 C5 B4 | A4:2 G4:2 | C4:2 C4 D4 | E4 C4 E4 F4 | G4:2 C5 B4 | A4:2 G4:2 | ' +
      'r C5 C5 G4 | G4 F4 E4 F4 | G4:2 F4 E4 | D4:2 C4:2 | r C5 C5 G4 | G4 F4 E4 F4 | G4:2 F4 E4 | D4:2 C4:2 | ' +
      'C5 B4 A4:2 | G4:2 C5 B4 | A4:2 G4:2 | F4 E4 D4:2 | C4:2',
    lyrics: ['Lasst uns er-freu-en herz-lich sehr: Hal-le-lu-ja! Ma-ri-a seufzt und weint nicht mehr: Hal-le-lu-ja! ' +
      'Ver-schwun-den sind die Ne-bel all: Hal-le-lu-ja! Jetzt glänzt der lie-ben Son-ne Strahl: Hal-le-lu-ja! ' +
      'Hal-le-lu-ja, Hal-le-lu-ja, Hal-le-lu-ja!'],
    credits: { melody: 'Köln (1623)', text: 'Friedrich Spee (1623)' }
  },
  {
    id: 'mond', group: 'church', eg: 482,
    title: { de: 'Der Mond ist aufgegangen', en: 'The Moon Has Risen' },
    meter: '4/4', bpm: 100, upbeat: 1,
    melody: 'C4 | D4 C4 F4 E4 | D4:2 C4 E4 | E4 E4 A4 G4 | F4:2 E4 E4 | E4 E4 F4 E4 | D4:3 C4 | ' +
      'D4 C4 F4 E4 | D4:2 C4 E4 | E4 E4 A4 G4 | F4:2 E4 E4 | E4 E4 F4 E4 | D4 D4 C4',
    lyrics: ['Der Mond ist auf-ge-gan-gen, die gold-nen Stern-lein pran-gen am Him-mel hell und klar. ' +
      'Der Wald steht schwarz und schwei-get, und aus den Wie-sen stei-get der wei-ße Ne-bel wun-der-bar.'],
    credits: { melody: 'Johann Abraham Peter Schulz (1790)', text: 'Matthias Claudius (1779)' }
  },
  {
    id: 'nun-danket', group: 'church', eg: 321,
    title: { de: 'Nun danket alle Gott', en: 'Now Thank We All Our God' },
    meter: '4/4', bpm: 100, upbeat: 1,
    melody: 'G4 | G4 G4 A4 A4 | G4:3 E4 | F4 E4 D4 E4:.5 F4:.5 | D4:2 C4 G4 | G4 G4 A4 A4 | G4:3 E4 | ' +
      'F4 E4 D4 E4:.5 F4:.5 | D4:2 C4 D4 | D4 D4 E4 E4 | D4:3 D4 | E4:.5 F#4:.5 G4 G4 F#4 | G4:3 G4 | ' +
      'A4 G4 F4 E4 | F4:3 E4 | D4 E4:.5 F4:.5 D4:1.5 C4:.5 | C4:3',
    lyrics: ['Nun dan-ket al-le Gott mit Her-zen, Mund und _ Hän-den, der gro-ße Din-ge tut an uns und al-len _ En-den, ' +
      'der uns von Mut-ter-leib und Kin-_-des-bei-nen an un-zäh-lig viel zu-gut bis hier-her _ hat ge-tan.',
      'Der e-wig-rei-che Gott woll uns bei un-serm _ Le-ben ein im-mer fröh-lich Herz und ed-len Frie-den _ ' +
      'ge-ben und uns in sei-ner Gnad er-hal-_-ten fort und fort und uns aus al-ler Not er-lö-sen _ hier und ' +
      'dort.',
      'Lob, Ehr und Preis sei Gott, dem Va-ter und dem _ Soh-ne und Gott, dem Heil-gen Geist im höchs-ten ' +
      'Him-mels-_-thro-ne, ihm, dem drei-ein-gen Gott, wie es _ im An-fang war und ist und blei-ben wird so ' +
      'jetzt und _ im-mer-dar.'],
    credits: { melody: 'Johann Crüger (1647)', text: 'Martin Rinckart (1636)' }
  },
  {
    id: 'grosser-gott', group: 'church', eg: 331,
    title: { de: 'Großer Gott, wir loben dich', en: 'Holy God, We Praise Thy Name' },
    meter: '3/4', bpm: 108,
    melody: 'C4:2 C4 | C4 B3 C4 | D4 E4 D4 | C4:3 | E4:2 E4 | E4 D4 C4 | G4 F4 E4 | E4 D4 r | C4:2 C4 | C4 B3 C4 | ' +
      'D4 E4 D4 | C4:3 | E4:2 E4 | E4 D4 C4 | G4 F4 E4 | E4 D4 r | D4:2 E4 | F4 E4 D4 | E4:2 F4 | G4:3 | A4:2 A4 | ' +
      'G4 F4 E4 | F4 E4 D4 | C4:3',
    lyrics: ['Gro-ßer Gott, _ wir lo-_-ben dich; Herr, wir prei-_-sen dei-_-ne Stär-ke. Vor dir neigt _ die Er-_-de ' +
      'sich und be-wun-_-dert dei-_-ne Wer-ke. Wie du warst _ vor al-ler Zeit, so bleibst du _ in E-_-wig-keit.',
      'Al-les, was _ dich prei-_-sen kann, Che-ru-bim _ und Se-_-ra-phi-nen stim-men dir _ ein Lob-_-lied an; ' +
      'al-le En-_-gel, die _ dir die-nen, ru-fen dir _ stets oh-ne Ruh „Hei-lig, hei-_-lig, hei-_-lig“ zu.',
      'Hei-lig, Herr _ Gott Ze-_-ba-oth! Hei-lig, Herr _ der Him-_-mels-hee-re! Star-ker Hel-_-fer in _ der Not! ' +
      'Him-mel, Er-_-de, Luft _ und Mee-re sind er-füllt _ von dei-nem Ruhm; al-les ist _ dein Ei-_-gen-tum.'],
    credits: { melody: 'Wien (1776)', text: 'Ignaz Franz (1771)' }
  },
  {
    id: 'ich-singe-dir', group: 'church', eg: 324,
    title: { de: 'Ich singe dir mit Herz und Mund', en: 'I Sing to You with Heart and Mouth' },
    meter: '3/2', bpm: 140, upbeat: 2,
    melody: 'C4:2 | A3 G3 C4:2 D4:2 | E4 E4 D4:2 r E4 | G4 F4 E4:2 D4:2 | C4:4 G4:2 | E4 G4 A4:2 G4:2 | ' +
      'F4 E4 D4:2 r G4 | C4 F4 E4:2 D4:2 | C4:4',
    lyrics: ['Ich sin-ge dir mit Herz und Mund, Herr, mei-nes Her-zens Lust; ich sing und mach auf Er-den kund, was mir ' +
      'von dir be-wusst.',
      'Ich weiß, dass du der Brunn der Gnad und ew-ge Quel-le seist, dar-aus uns al-len früh und spat viel Heil ' +
      'und Gu-tes fleußt.',
      'Was sind wir doch? Was ha-ben wir auf die-ser gan-zen Erd, das uns, o Va-ter, nicht von dir al-lein ' +
      'ge-ge-ben werd?'],
    credits: { melody: 'Johann Crüger (1653)', text: 'Paul Gerhardt (1653)' }
  },
  {
    id: 'wer-nur-den-lieben-gott', group: 'church', eg: 369,
    title: { de: 'Wer nur den lieben Gott lässt walten', en: 'If You But Trust in God to Guide You' },
    meter: '3/2', bpm: 160,
    melody: 'E4:2 A4:2 B4:2 | C5:4 B4:2 | A4:4 B4:2 | G#4:2 E4:2 r:2 | G4:2 G4:2 F#4:2 | E4:4 A4:2 | A4:4 G#4:2 | A4:6 | ' +
      'E4:2 A4:2 B4:2 | C5:4 B4:2 | A4:4 B4:2 | G#4:2 E4:2 r:2 | G4:2 G4:2 F#4:2 | E4:4 A4:2 | A4:4 G#4:2 | A4:6 | ' +
      'C5:2 C5:2 D5:2 | E5:4 E5:2 | D5:4 C5:2 | C5:6 | C5:2 B4:2 A4:2 | G#4:4 A4:2 | A4:4 G#4:2 | A4:6',
    lyrics: ['Wer nur den lie-ben Gott lässt wal-ten und hof-fet auf ihn al-le-zeit, den wird er wun-der-bar er-hal-ten ' +
      'in al-ler Not und Trau-rig-keit. Wer Gott, dem Al-ler-höchs-ten, traut, der hat auf kei-nen Sand ge-baut.',
      'Was hel-fen uns die schwe-ren Sor-gen, was hilft uns un-ser Weh und Ach? Was hilft es, dass wir al-le ' +
      'Mor-gen be-seuf-zen un-ser Un-ge-mach? Wir ma-chen un-ser Kreuz und Leid nur grö-ßer durch die ' +
      'Trau-rig-keit.',
      'Sing, bet und geh auf Got-tes We-gen, ver-richt das Dei-ne nur ge-treu und trau des Him-mels rei-chem ' +
      'Se-gen, so wird er bei dir wer-den neu. Denn wel-cher sei-ne Zu-ver-sicht auf Gott setzt, den ver-lässt ' +
      'er nicht.'],
    credits: { melody: 'Georg Neumark (1657)', text: 'Georg Neumark (1657)' }
  },
  {
    id: 'gueldne-sonne', group: 'church', eg: 449,
    title: { de: 'Die güldne Sonne', en: 'The Golden Sun' },
    meter: '3/4', bpm: 120,
    melody: 'G4 G4 A4 | G4:1.5 F4:.5 E4 | G4 F4 D4 | E4:1.5 D4:.5 C4 | E4 F4 G4 | A4 A4:2 | D4 E4 F4 | G4 G4:2 | ' +
      'C4 C4 D4 | E4:1.5 F4:.5 G4 | D4 C4 B3 | C4:3 | G4 G4 F4 | E4 E4 D4 | C4 B3 A3 | B3 G3:2 | C4 C4 D4 | ' +
      'E4 E4 D4 | E4 E4 F4 | G4 G4:2 | E4 C4 D4 | E4:1.5 F4:.5 G4 | D4 C4 B3 | C4:3',
    lyrics: ['Die güld-ne Son-_-ne voll Freud und Won-_-ne bringt un-sern Gren-zen mit ih-rem Glän-zen ein ' +
      'herz-er-quick-en-des, lieb-li-ches Licht. Mein Haupt und Glie-der, die la-gen dar-nie-der; a-ber nun steh ' +
      'ich, bin mun-ter und fröh-lich, schau-e den Him-mel mit mei-nem Ge-sicht.',
      'Mein Au-ge schau-_-et, was Gott ge-bau-_-et zu sei-nen Eh-ren und uns zu leh-ren, wie sein Ver-mö-gen sei ' +
      'mäch-tig und groß, und wo die From-men dann sol-len hin-kom-men, wann sie mit Frie-den von hin-nen ' +
      'ge-schie-den aus die-ser Er-den ver-gäng-li-chem Schoß.'],
    credits: { melody: 'Johann Georg Ebeling (1666)', text: 'Paul Gerhardt (1666)' }
  },
  {
    id: 'geh-aus', group: 'church', eg: 503,
    title: { de: 'Geh aus, mein Herz, und suche Freud', en: 'Go Forth, My Heart, and Seek Delight' },
    meter: '4/4', bpm: 132, upbeat: 1,
    melody: 'G4 | G4:1.5 F4:.5 E4 E4 | E4:.5 F4:.5 E4:.5 D4:.5 C4 G4 | ' +
      'C5 B4:.5 A4:.5 G4 E4 | D4:.5 E4:.5 F4:.5 G4:.5 E4 E4 | ' +
      'D4:1.5 G4:.5 B4:.5 A4:.5 G4:.5 F#4:.5 | A4:2 G4 G3 | F4:1.5 E4:.5 D4 D4 | ' +
      'G4:.5 A4:.5 G4:.5 F4:.5 E4 G3 | F4:1.5 E4:.5 D4 D4 | ' +
      'G4:.5 A4:.5 G4:.5 F4:.5 E4 E4:.5 F4:.5 | G4 E4:.5 F4:.5 G4 E4:.5 F4:.5 | ' +
      'G4:2 E4 G4 | C5:1.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 | D4:2 C4',
    lyrics: ['Geh aus, mein Herz, und su-_-che _ Freud in die-ser _ lie-ben Som-_-mer-_-zeit an dei-nes Got-_-tes _ ' +
      'Ga-ben; schau an der schö-nen Gär-_-ten _ Zier und sie-he, wie sie mir _ und _ dir sich _ ' +
      'aus-ge-_-schmü-cket _ ha-ben, sich aus-ge-schmü-_-cket _ ha-ben.',
      'Die Bäu-me ste-hen vol-_-ler _ Laub, das Erd-reich _ de-cket sei-_-nen _ Staub mit ei-nem grü-_-nen _ ' +
      'Klei-de; Nar-zis-sus und die Tu-_-li-_-pan, die zie-hen sich viel schö-_-ner _ an als _ Sa-lo-_-mo-nis _ ' +
      'Sei-de, als Sa-lo-mo-_-nis _ Sei-de.',
      'Die Ler-che schwingt sich in _ die _ Luft, das Täub-lein _ fliegt aus sei-_-ner _ Kluft und macht sich in ' +
      '_ die _ Wäl-der; die hoch-be-gab-te Nach-_-ti-_-gall er-götzt und füllt mit ih-_-rem _ Schall Berg, _ ' +
      'Hü-gel, _ Tal und _ Fel-der, Berg, Hü-gel, Tal _ und _ Fel-der.'],
    credits: { melody: 'August Harder (1813)', text: 'Paul Gerhardt (1653)' }
  },
  {
    id: 'sternlein', group: 'church', eg: 511,
    title: { de: 'Weißt du, wie viel Sternlein stehen', en: 'Do You Know How Many Stars' },
    meter: '3/4', bpm: 92, upbeat: 1,
    melody: 'C4:.5 D4:.5 | E4 E4 F4:.5 D4:.5 | A4:.5 G4:.5 G4 E4:.5 G4:.5 | G4:.5 F4:.5 F4 G4:.5 F4:.5 | ' +
      'E4:2 C4:.5 D4:.5 | E4 E4 F4:.5 D4:.5 | A4:.5 G4:.5 G4 E4:.5 G4:.5 | G4:.5 F4:.5 F4 G4:.5 F4:.5 | ' +
      'E4:2 G4:.5 E4:.5 | E4:.5 D4:.5 D4 A4:.5 F4:.5 | F4:.5 E4:.5 E4 G4:.5 E4:.5 | E4:.5 D4:.5 D4 A4:.5 F4:.5 | ' +
      'F4:.5 E4:.5 E4 C4:.5 D4:.5 | E4 E4 F4:.5 D4:.5 | A4 G4 E4:.5 G4:.5 | G4:.5 F4:.5 F4 G4:.5 F4:.5 | E4:2',
    lyrics: ['Weißt du, wie viel Stern-lein ste-_-hen an dem blau-_-en Him-mels-zelt? Weißt du, wie viel Wol-ken ' +
      'ge-_-hen weit-hin ü-_-ber al-le Welt? Gott der Herr _ hat sie ge-zäh-_-let, dass ihm auch _ nicht ei-nes ' +
      'feh-_-let an der gan-zen gro-ßen Zahl, _ an der gan-_-zen gro-ßen Zahl.',
      'Weißt du, wie viel Mück-lein spie-_-len in der hei-_-ßen Son-nen-glut, wie viel Fisch-lein auch sich ' +
      'küh-_-len in der hel-_-len Was-ser-flut? Gott der Herr _ rief sie mit Na-_-men, dass sie all _ ins Le-ben ' +
      'ka-_-men, dass sie nun so fröh-lich sind, _ dass sie nun _ so fröh-lich sind.',
      'Weißt du, wie viel Kin-der frü-_-he stehn aus ih-_-ren Bett-lein auf, dass sie oh-ne Sorg und Mü-_-he ' +
      'fröh-lich sind _ im Ta-ges-lauf? Gott im Him-_-mel hat an al-_-len sei-ne Lust, _ sein Wohl-ge-fal-_-len, ' +
      'kennt auch dich und hat dich lieb, _ kennt auch dich _ und hat dich lieb.'],
    credits: { melody: 'trad', text: 'Wilhelm Hey (1837)' }
  },
  {
    id: 'ein-feste-burg', group: 'church', eg: 362,
    title: { de: 'Ein feste Burg ist unser Gott', en: 'A Mighty Fortress Is Our God' },
    meter: '4/4', bpm: 112, upbeat: 1,
    melody: 'C5 | C5 C5 G4 B4 | C5:.5 B4:.5 A4 G4:2 | r C5 B4 A4 | G4 A4 F4:.5 E4:.5 D4 | C4:2 r C5 | C5 C5 G4 B4 | ' +
      'C5:.5 B4:.5 A4 G4:2 | r C5 B4 A4 | G4 A4 F4:.5 E4:.5 D4 | C4:2 r C4 | G4 A4:.5 G4:.5 F#4 G4~ | ' +
      'G4 C4 G4 A4 | B4 C5:2 B4 | C5 B4 A4 G4~ | G4 r A4 A4 | G4 A4 F4 E4~ | E4 r C5 B4 | A4 G4 A4 F4:.5 E4:.5 | ' +
      'D4 C4:2',
    lyrics: ['Ein fes-te Burg ist un-_-ser Gott, ein gu-te Wehr und Waf-_-_-fen. Er hilft uns frei aus al-_-ler Not, ' +
      'die uns jetzt hat be-trof-_-_-fen. Der alt bö-_-se Feind _ mit Ernst er’s jetzt meint; groß Macht und ' +
      'viel List _ sein grau-sam Rüs-tung ist, _ auf Erd ist nicht seins-glei-_-_-chen.',
      'Mit uns-rer Macht ist nichts _ ge-tan, wir sind gar bald ver-lo-_-_-ren; es streit für uns der rech-_-te ' +
      'Mann, den Gott hat selbst er-ko-_-_-ren. Fragst du, wer _ der ist? _ Er heißt Je-sus Christ, der Herr ' +
      'Ze-ba-oth, _ und ist kein an-drer Gott, _ das Feld muss er be-hal-_-_-ten.',
      'Und wenn die Welt voll Teu-_-fel wär und wollt uns gar ver-schlin-_-_-gen, so fürch-ten wir uns nicht _ ' +
      'so sehr, es soll uns doch ge-lin-_-_-gen. Der Fürst die-_-ser Welt, _ wie saur er sich stellt, tut er uns ' +
      'doch nicht; _ das macht, er ist ge-richt: _ ein Wört-lein kann ihn fäl-_-_-len.',
      'Das Wort sie sol-len las-_-sen stahn und kein Dank da-zu ha-_-_-ben; er ist bei uns wohl auf _ dem Plan ' +
      'mit sei-nem Geist und Ga-_-_-ben. Neh-men sie _ den Leib, _ Gut, Ehr, Kind und Weib: lass fah-ren da-hin, ' +
      '_ sie ha-bens kein Ge-winn, _ das Reich muss uns doch blei-_-_-ben.'],
    credits: { melody: 'Martin Luther (1529)', text: 'Martin Luther (1529)' }
  },
  {
    id: 'o-haupt', group: 'church', eg: 85,
    title: { de: 'O Haupt voll Blut und Wunden', en: 'O Sacred Head, Now Wounded' },
    meter: '3/2', bpm: 132, upbeat: 2,
    melody: 'E4:2 | A4:2 G4 F4:2 E4 | D4:2 E4:2 B4:2 | C5:2 C5 B4:2 B4 | A4:4 E4:2 | A4:2 G4 F4:2 E4 | D4:2 E4:2 B4:2 | ' +
      'C5:2 C5 B4:2 B4 | A4:3 C5 B4 G4 | A4 B4 C5:2 C5 G4 | A4 G4 A4 F4 E4:2~ | E4:2 C5:2 B4:2 | D5 C5:2 B4 A4:2 | ' +
      'B4:2 E4:2 F4:2 | E4 D4:2 D4 E4:2~ | E4:2',
    lyrics: ['O Haupt voll Blut und Wun-den, voll Schmerz und vol-ler Hohn, o Haupt, zum Spott ge-bun-den mit ei-ner ' +
      'Dor-nen-kron, o Haupt, sonst schön ge-zie-ret mit höchs-ter Ehr und Zier, _ jetzt a-ber hoch ' +
      'schimp-fie-ret: ge-grü-ßet seist du mir! _',
      'Du ed-les An-ge-sich-te, da-vor sonst schrickt und scheut das gro-ße Welt-ge-wich-te: wie bist du so ' +
      'be-speit, wie bist du so er-blei-chet! Wer hat dein Au-gen-licht, _ dem sonst kein Licht nicht glei-chet, ' +
      'so schänd-lich zu-ge-richt? _',
      'Wenn ich ein-mal soll schei-den, so schei-de nicht von mir, wenn ich den Tod soll lei-den, so tritt du ' +
      'dann her-für; wenn mir am al-ler-bängs-ten wird um das Her-ze sein, _ so reiß mich aus den Ängs-ten kraft ' +
      'dei-ner Angst und Pein. _'],
    credits: { melody: 'Hans Leo Haßler (1601)', text: 'Paul Gerhardt (1656)' }
  },
  {
    id: 'befiehl', group: 'church', eg: 361,
    title: { de: 'Befiehl du deine Wege', en: 'Commit Whatever Grieves Thee' },
    meter: '4/4', bpm: 112, upbeat: 1,
    melody: 'D4 | F4 E4 F4 G4 | A4:2 A4 C5 | B4 A4 A4 G#4 | A4:2 r D4 | F4 E4 F4 G4 | A4:2 A4 C5 | B4 A4 A4 G#4 | ' +
      'A4:2 r A4 | B4 C5 D5 B4 | C5:2 A4 A4 | G4 F4 F4 E4 | F4:2 r A4 | F4 G4 A4 G4 | F4:2 E4 F4 | G4 A4 F4 E4 | ' +
      'D4:3',
    lyrics: ['Be-fiehl du dei-ne We-ge und was dein Her-ze kränkt der al-ler-treus-ten Pfle-ge des, der den Him-mel ' +
      'lenkt. Der Wol-ken, Luft und Win-den gibt We-ge, Lauf und Bahn, der wird auch We-ge fin-den, da dein Fuß ' +
      'ge-hen kann.',
      'Dem Her-ren musst du trau-en, wenn dir’s soll wohl-er-gehn; auf sein Werk musst du schau-en, wenn dein ' +
      'Werk soll be-stehn. Mit Sor-gen und mit Grä-men und mit selbst-eig-ner Pein lässt Gott sich gar nichts ' +
      'neh-men, es muss er-be-ten sein.',
      'Mach End, o Herr, mach En-de mit al-ler uns-rer Not; stärk uns-re Füß und Hän-de und lass bis in den Tod ' +
      'uns all-zeit dei-ner Pfle-ge und Treu emp-foh-len sein, so ge-hen uns-re We-ge ge-wiss zum Him-mel ein.'],
    credits: { melody: 'Bartholomäus Gesius (1603)', text: 'Paul Gerhardt (1653)' }
  },
  {
    id: 'wir-pfluegen', group: 'church', eg: 508,
    title: { de: 'Wir pflügen und wir streuen', en: 'We Plough the Fields and Scatter' },
    meter: '4/4', bpm: 116, upbeat: 1,
    melody: 'G4 | C5 C5 G4 G4 | E5:2 C5 G4 | F4 E4 D4 C4 | G4:2 r C5 | B4 A4 G4 E5 | D5 C5 B4 G4 | A4 E5 D5 F#4 | ' +
      'G4:2 r G4 | D5 D5 E5 E5 | F5:2 D5 G4 | G5 G5 F5 E5 | D5:2 r G4 | C5 C5 G4 G4 | A4:2 E4 E4 | ' +
      'F4:1.5 D4:.5 G4 B4 | C5:3 r | C5 C5 C5 C5 | D5:2 D5 D5 | E5 G5 F5 E5 | D5:2 r D5 | E5 D5 E5:1.5 D5:.5 | ' +
      'C5 B4 C5:1.5 G4:.5 | A4 D5 C5 B4 | C5:2',
    lyrics: ['Wir pflü-gen und wir streu-en den Sa-men auf das Land, doch Wachs-tum und Ge-dei-_-hen steht in des ' +
      'Him-mels Hand: der tut mit lei-sem We-hen sich mild und heim-lich auf und träuft, wenn heim wir ge-hen, ' +
      'Wuchs und Ge-dei-hen drauf. Al-le gu-te Ga-be kommt her von Gott, dem Herrn, drum dankt ihm, dankt, drum ' +
      'dankt ihm, dankt und hofft _ _ auf ihn!',
      'Er sen-det Tau und Re-gen und Sonn und Mon-den-schein, er wi-ckelt sei-nen Se-_-gen gar zart und ' +
      'künst-lich ein und bringt ihn dann be-hen-de in un-ser Feld und Brot: es geht durch uns-re Hän-de, kommt ' +
      'a-ber her von Gott. Al-le gu-te Ga-be kommt her von Gott, dem Herrn, drum dankt ihm, dankt, drum dankt ' +
      'ihm, dankt und hofft _ _ auf ihn!',
      'Was nah ist und was fer-ne, von Gott kommt al-les her, der Stroh-halm und die Ster-_-ne, der Sper-ling ' +
      'und das Meer. Von ihm sind Büsch und Blät-ter und Korn und Obst von ihm, das schö-ne Früh-lings-wet-ter ' +
      'und Schnee und Un-ge-stüm. Al-le gu-te Ga-be kommt her von Gott, dem Herrn, drum dankt ihm, dankt, drum ' +
      'dankt ihm, dankt und hofft _ _ auf ihn!'],
    credits: { melody: 'Johann Abraham Peter Schulz (1800)', text: 'Matthias Claudius (1783)' }
  },
  {
    id: 'hymne-deutschland', group: 'anthems', country: { de: 'Deutschland', en: 'Germany' },
    title: { de: 'Einigkeit und Recht und Freiheit', en: 'Einigkeit und Recht und Freiheit' },
    meter: '4/4', bpm: 88, upbeat: 2,
    melody: 'C4:1.5 D4:.5 | E4 D4 F4 E4 | D4:.5 B3:.5 C4 A4 G4 | F4 E4 D4 E4:.5 C4:.5 | G4:2 C4:1.5 D4:.5 | ' +
      'E4 D4 F4 E4 | D4:.5 B3:.5 C4 A4 G4 | F4 E4 D4 E4:.5 C4:.5 | G4:2 D4 E4 | D4:.5 B3:.5 G3 F4 E4 | ' +
      'D4:.5 B3:.5 G3 G4 F4 | E4:1.5 E4:.5 F#4 F#4:.5 G4:.5 | G4:2 C5:1.5 B4:.5 | B4:.5 A4:.5 G4 A4:1.5 G4:.5 | ' +
      'G4:.5 F4:.5 E4 D4:1.5 E4:.25 F4:.25 | G4:.5 A4:.5 F4:.5 D4:.5 C4 E4:.5 D4:.5 | C4:2 C5:1.5 B4:.5 | ' +
      'B4:.5 A4:.5 G4 A4:1.5 G4:.5 | G4:.5 F4:.5 E4 D4:1.5 E4:.25 F4:.25 | G4:.5 A4:.5 F4:.5 D4:.5 C4 E4:.5 D4:.5 | C4:2',
    lyrics: ['Ei-nig-keit und Recht und Frei-_-heit für das deut-sche Va-ter-_-land! Da-nach lasst uns al-le ' +
      'stre-_-ben brü-der-lich mit Herz und _ Hand! Ei-nig-keit _ und Recht und Frei-_-heit sind des Glü-ckes ' +
      'Un-ter-_-pfand. Blüh im Glan-_-ze die-ses Glü-_-ckes, blü-he, _ deut-_-sches _ Va-ter-_-land! ' +
      'Blüh im Glan-_-ze die-ses Glü-_-ckes, blü-he, _ deut-_-sches _ Va-ter-_-land!'],
    credits: { melody: 'Joseph Haydn (1797)', text: 'August Heinrich Hoffmann von Fallersleben (1841)' }
  },
  {
    id: 'hymne-frankreich', group: 'anthems', country: { de: 'Frankreich', en: 'France' },
    title: { de: 'La Marseillaise', en: 'La Marseillaise' },
    meter: '4/4', bpm: 112, upbeat: 1.25,
    melody: 'G4:.25 G4:.75 G4:.25 | C5 C5 D5 D5 | G5:1.5 E5:.5 C5:.5 r:.25 C5:.25 E5:.75 C5:.25 | A4 F5:2 D5:.75 ' +
      'B4:.25 | C5:2 r C5:.75 D5:.25 | E5 E5 E5 F5:.75 E5:.25 | E5 D5 r D5:.75 E5:.25 | F5 F5 F5 G5:.75 ' +
      'F5:.25 | E5:2 r G5:.75 G5:.25 | G5 E5:.75 C5:.25 G5 E5:.75 C5:.25 | G4:2 r:.75 G4:.25 G4:.75 G4:.25 ' +
      '| D5:2 F5 D5:.75 B4:.25 | C5 C5 Bb4:2 | A4 C5:.75 C5:.25 C5 B4:.75 C5:.25 | D5:3 r:.5 D5:.5 | ' +
      'Eb5:1.5 Eb5:.5 Eb5:.5 Eb5:.5 F5:.75 Eb5:.25 | D5:3 Eb5:.75 D5:.25 | C5:1.5 C5:.5 Eb5 D5:.75 C5:.25 ' +
      '| C5 B4 r r:.75 G5:.25 | G5:2~ G5:.75 G5:.25 E5:.75 C5:.25 | D5:3 r:.75 G5:.25 | G5:2~ G5:.75 ' +
      'G5:.25 E5:.75 C5:.25 | D5:2 r G4 | C5:2 r C5 | E5:2 r:2 | F5:2 G5 A5 | D5:3 A5:.75 G5:.25 | G5:2~ ' +
      'G5:.75 E5:.25 F5:.75 D5:.25 | C5:2',
    lyrics: ['Al-lons en-fants de la Pa-tri-_-e, le jour de gloi-re‿est ar-ri-vé! Con-tre nous de la ty-ran-ni-e ' +
      'l’é-ten-dard san-glant est le-vé, l’é-ten-dard _ san-glant est le-vé! En-ten-dez-vous dans les ' +
      'cam-pa-gnes mu-gir ces fé-ro-ces sol-dats? Ils vien-nent jus-que dans vos bras é-gor-ger vos fils, ' +
      'vos com-pa-gnes! Aux ar-_-mes, ci-toy-ens! For-mez _ vos ba-tail-lons! Mar-chons, mar-chons! Qu’un ' +
      'sang im-pur a-_-breu-_-ve nos sil-lons!'],
    credits: { melody: 'Claude Joseph Rouget de Lisle (1792)', text: 'Claude Joseph Rouget de Lisle (1792)' }
  },
  {
    id: 'hymne-grossbritannien', group: 'anthems', country: { de: 'Vereinigtes Königreich (England)', en: 'United Kingdom (England)' },
    title: { de: 'God Save the King', en: 'God Save the King' },
    meter: '3/4', bpm: 92,
    melody: 'C4 C4 D4 | B3:1.5 C4:.5 D4 | E4 E4 F4 | E4:1.5 D4:.5 C4 | D4 C4 B3 | C4:3 | G4 G4 G4 | ' +
      'G4:1.5 F4:.5 E4 | F4 F4 F4 | F4:1.5 E4:.5 D4 | E4 F4:.5 E4:.5 D4:.5 C4:.5 | E4:1.5 F4:.5 G4 | ' +
      'A4:.5 F4:.5 E4 D4 | C4:3',
    lyrics: ['God save our gra-cious King! Long live our no-ble King! God save the King! Send him vic-to-ri-ous, ' +
      'hap-py and glo-ri-ous, long to _ reign _ o-ver us, God _ save the King!'],
    credits: { melody: 'trad', text: 'trad' }
  },
  {
    id: 'hymne-usa', group: 'anthems', country: { de: 'Vereinigte Staaten (USA)', en: 'United States (USA)' },
    title: { de: 'The Star-Spangled Banner', en: 'The Star-Spangled Banner' },
    meter: '3/4', bpm: 96, upbeat: 1,
    melody: 'G4:.75 E4:.25 | C4 E4 G4 | C5:2 E5:.75 D5:.25 | C5 E4 F#4 | G4:2 G4:.5 G4:.5 | E5:1.5 D5:.5 C5 | ' +
      'B4:2 A4:.5 B4:.5 | C5 C5 G4 | E4 C4 G4:.75 E4:.25 | C4 E4 G4 | C5:2 E5:.75 D5:.25 | C5 E4 F#4 | ' +
      'G4:2 G4:.5 G4:.5 | E5:1.5 D5:.5 C5 | B4:2 A4:.5 B4:.5 | C5 C5 G4 | E4 C4 E5:.5 E5:.5 | E5 F5 G5 | ' +
      'G5:2 F5:.5 E5:.5 | D5 E5 F5 | F5:2 F5 | E5:1.5 D5:.5 C5 | B4:2 A4:.5 B4:.5 | C5 E4 F#4 | G4:2 G4 | ' +
      'C5 C5 C5:.5 B4:.5 | A4 A4 A4 | D5 F5:.5 E5:.5 D5:.5 C5:.5 | C5 B4 G4:.5 G4:.5 | C5:1.5 D5:.5 E5:.5 F5:.5 | ' +
      'G5:2 C5:.5 D5:.5 | E5:1.5 F5:.5 D5 | C5:2',
    lyrics: ['O _ say, can you see, by the dawn’s ear-ly light, what so proud-ly we hailed at the twi-light’s last ' +
      'gleam-ing, whose broad stripes and bright stars, through the per-il-ous fight, o’er the ram-parts we watched, ' +
      'were so gal-lant-ly stream-ing? And the rock-ets’ red glare, the bombs burst-ing in air, gave proof through ' +
      'the night that our flag was still there. O say, does that _ star-span-gled ban-ner _ yet _ wave _ o’er the ' +
      'land of the _ free and the home of the brave?'],
    credits: { melody: 'John Stafford Smith (um 1775)', text: 'Francis Scott Key (1814)' }
  },
  {
    // Melody as in Valerius' Gedenck-Clanck (1626), the basis of today's anthem: 4/4, second half 3/4
    id: 'hymne-niederlande', group: 'anthems', country: { de: 'Niederlande', en: 'Netherlands' },
    title: { de: 'Wilhelmus', en: 'Wilhelmus' },
    meter: '4/4', bpm: 84, upbeat: 1,
    melody: 'G3 | C4 C4 D4:.5 E4:.5 F4:.5 D4:.5 | E4 D4:.5 E4:.5 F4 E4 | D4:.5 C4:.5 D4 C4 G3 | ' +
      'C4 C4 D4:.5 E4:.5 F4:.5 D4:.5 | E4 D4:.5 E4:.5 F4 E4 | D4:.5 C4:.5 D4 C4 E4:.5 F4:.5 | ' +
      '[3/4] G4:2 A4 | G4:2 F4 | E4 D4:.5 E4:.5 F4 | E4 D4 C4 | D4:2 G3 | C4:.5 B3:.5 C4:.5 D4:.5 E4 | D4:2 C4 | ' +
      'B3 G3 A3:.5 B3:.5 | C4 D4 B3 | C4:2',
    lyrics: ['Wil-hel-mus van _ Nas-_-sou-we ben ik van Duit-_-sen bloed, den va-der-land _ ge-_-trou-we blijf ' +
      'ik tot in _ den dood. Een _ Prin-se van O-ran-je ben ik, vrij, on-ver-veerd, den Ko-_-ning _ van ' +
      'His-pan-je heb ik _ al-tijd ge-eerd.'],
    credits: { melody: 'Adriaen Valerius (1626)', text: 'trad' }
  },
  {
    id: 'hymne-belgien', group: 'anthems', country: { de: 'Belgien', en: 'Belgium' },
    title: { de: 'La Brabançonne', en: 'La Brabançonne' },
    meter: '4/4', bpm: 96, upbeat: 1.25,
    melody: 'G4:.25 E4:.75 F4:.25 | G4 A4:.75 B4:.25 C5:.75 B4:.25 C5:.75 E5:.25 | G4:1.5 B4:.25 A4:.25 G4 ' +
      'B4:.75 C5:.25 | D5~ D5:.75 D5:.25 D5:.75 D5:.25 C5:.75 B4:.25 | C5 r r:.75 B4:.25 C5:.75 A4:.25 | ' +
      'G4 A4:.75 B4:.25 C5:.75 B4:.25 C5:.75 D5:.25 | B4:1.5 D5:.25 C5:.25 B4 B4:.75 A4:.25 | G4~ G4:.75 ' +
      'B4:.25 D5 C5:.75 A4:.25 | G4:2 r A4:.75 G4:.25 | G4:1.75 G4:.25 G4 A4:.75 B4:.25 | D5:2 C5 r:.75 ' +
      'C5:.25 | B4 B4:.75 B4:.25 C5:.75 B4:.25 C5:.75 E5:.25 | D5:2 r:.75 G4:.25 A4:.75 B4:.25 | C5 C5:.75 ' +
      'C5:.25 C5 D5:.75 C5:.25 | B4:1.75 C5:.25 D5 r:.75 D5:.25 | C5:1.75 C5:.25 C5:.75 E5:.25 D5:.75 ' +
      'C5:.25 | B4:2 r:.75 G4:.25 A4:.75 B4:.25 | C5 G4:.75 G4:.25 E5:.75 D5:.25 C5:.75 B4:.25 | A4:1.5 ' +
      'C5:.25 B4:.25 A4 r:.75 D5:.25 | C5:1.75 C5:.25 B4:.75 A4:.25 B4:.75 D5:.25 | C5:3 G4:.75 E5:.25 | ' +
      'E5:1.75 C5:.25 B4:.75 G4:.25 A4:.75 G4:.25 | G4:2 r G4:.75 E5:.25 | E5:1.75 C5:.25 B4:.75 A4:.25 ' +
      'B4:.75 D5:.25 | C5',
    lyrics: ['Ô _ Bel-gi-que, ô mè-_-re ché-ri-_-_-e, à _ toi _ nos cœurs, à toi nos bras, à toi _ no-_-tre sang, ' +
      '_ ô Pa-tri-_-_-e! Nous le ju-_-rons tous, tu vi-vras! Tu vi-vras tou-jours gran-de‿et bel-le et ton ' +
      'in-vin-ci-_-ble‿u-ni-té au-_-_-ra pour de-vi-se‿im-mor-tel-_-le: le Roi, la Loi, la Li-ber-té! ' +
      'Au-_-_-ra pour de-vi-_-se‿im-mor-tel-_-_-le: le Roi, la Loi, la Li-ber-té! Le _ Roi, la Loi, la ' +
      'Li-ber-té! Le _ Roi, la Loi, la Li-ber-té!'],
    credits: { melody: 'François Van Campenhout (1830)', text: 'Charles Rogier (1860)' }
  },
  {
    id: 'hymne-spanien', group: 'anthems', country: { de: 'Spanien', en: 'Spain' },
    title: { de: 'Marcha Real', en: 'Marcha Real' },
    meter: '4/4', bpm: 76,
    melody: 'C5 G4 E5 C5:.5 G5:.5 | F5:.5 E5:.5 D5:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 | C5 D5 E5 r:.5 G5:.5 | ' +
      'F5:.5 E5:.5 D5:.5 C5:.5 G5:2 | C5 G4 E5 C5:.5 G5:.5 | F5:.5 E5:.5 D5:.5 C5:.5 C5:.5 B4:.5 A4:.5 ' +
      'G4:.5 | C5 D5 E5 r:.5 G5:.5 | F5:.5 E5:.5 D5:.5 C5:.5 G5:2 | G5 E5:.75 G5:.25 F5 D5:.75 F5:.25 | E5 ' +
      'C5:.75 E5:.25 D5:.5 G4:.5 A4:.5 B4:.5 | C5 D5 E5:.75 F5:.25 G5:.75 F5:.25 | E5 D5 C5 r | G5 E5:.75 ' +
      'G5:.25 F5 D5:.75 F5:.25 | E5 C5:.75 E5:.25 D5:.5 G4:.5 A4:.5 B4:.5 | C5 D5 E5:.75 F5:.25 G5:.75 ' +
      'F5:.25 | E5 D5 C5 r',
    lyrics: [],
    credits: { melody: 'trad' }
  },
  {
    // only Sontonga's hymn: the other half of today's anthem (Die Stem, M. L. de Villiers, d. 1977) is protected
    id: 'hymne-suedafrika', group: 'anthems', country: { de: 'Südafrika (Ursprung der Hymne)', en: 'South Africa (origin of the anthem)' },
    title: { de: 'Nkosi Sikelel’ iAfrika', en: 'Nkosi Sikelel’ iAfrika' },
    meter: '4/4', bpm: 80,
    melody: 'C5:.5 B4:.5 C5:.5 D5:.5 E5 E5 | D5 D5 C5:2 | E5:.5 E5:.5 D5:.5 E5:.5 F5 F5 | E5 E5 D5:2 | C5:.5 ' +
      'B4:.5 C5:.5 D5:.5 E5 E5 | D5 F5 E5:2 | D5:2 C5:2 | B4:.5 C5:.5 D5:.5 B4:.5 C5:2 | D5:2 C5:2 | B4:.5 ' +
      'C5:.5 D5:.5 B4:.5 C5:2 | C5 B4:.5 A4:.5 G4:2~ | G4:4 | C5 B4:.5 A4:.5 G4:2~ | G4:4 | C5 D5:.5 E5:.5 ' +
      'A4:2 | F5:.5 E5:.5 D5 C5:2 | B4:.5 C5:.5 D5 C5:2',
    lyrics: ['Nko-si, si-ke-lel’ i-A-fri-ka, ma-lu-pha-kam’ u-phon-do lwa-yo, yi-va ne-mi-than-da-zo ye-thu, ' +
      'u-si-si-ke-le-_-le, u-si-si-ke-le-_-le. Yih-la Mo-ya, _ yih-la Mo-ya, _ yih-la Mo-ya ' +
      'O-_-_-ying-cwe-_-_-le.'],
    credits: { melody: 'Enoch Sontonga (1897)', text: 'Enoch Sontonga (1897)' }
  },
  {
    // words of 1947 (author d. 1951); the wording changed in 2012 ("Töchter und Söhne") is not used here
    id: 'hymne-oesterreich', group: 'anthems', country: { de: 'Österreich', en: 'Austria' },
    title: { de: 'Land der Berge, Land am Strome', en: 'Land der Berge, Land am Strome' },
    meter: '3/4', bpm: 104,
    melody: 'G4:2 F4 | E4:2 F4:.5 G4:.5 | A4:2 G4 | G4:.5 F4:.5 F4:2 | F4:2 E4 | D4:2 E4:.5 F4:.5 | G4:2 F4 | ' +
      'F4:.5 E4:.5 E4:2 | F#4:2 G4 | A4:2 B4 | C5 A4 F#4 | G4:3 | D4:2 E4 | G4 F4 D4 | E4:2 A4:.5 F4:.5 | ' +
      'E4 D4:2 | D4:2 E4 | G4 F4 D4 | E4:2 A4:.5 F4:.5 | E4 D4:2 | F4:2 E4 | A4:2 G4 | G4:.5 F4:.5 E4 D4 | ' +
      'E4:3 | A4:2 G4 | B4:2 C5:.5 G4:.5 | G4:.5 F4:.5 E4 D4 | C4:3',
    lyrics: ['Land der Ber-ge, _ Land am Stro-_-me, Land der Ä-cker, _ Land der Do-_-me, Land der Häm-mer, ' +
      'zu-_-kunfts-reich! Hei-mat bist _ du gro-ßer _ Söh-ne, Volk, be-gna-_-det für das _ Schö-ne, ' +
      'viel-ge-rühm-tes Ös-_-_-ter-reich, viel-ge-rühm-tes _ Ös-_-_-ter-reich!'],
    credits: { melody: 'Johann Holzer zugeschrieben (1791)', text: 'Paula von Preradović (1947)' }
  },
  {
    id: 'hymne-schweiz', group: 'anthems', country: { de: 'Schweiz', en: 'Switzerland' },
    title: { de: 'Schweizerpsalm', en: 'Schweizerpsalm' },
    meter: '3/4', bpm: 77,
    melody: 'G4:.75 G4:.25 G4 C5 | C5:.75 B4:.25 B4:2 | G4:.75 G4:.25 G4 D5 | D5:.75 C5:.25 C5:2 | E5:1.5 E5:.5 ' +
      'D5:.5 D5:.5 | D5:1.5 C5:.5 B4 | A4:2 F#4 | G4:3 | B4:.75 B4:.25 B4 B4 | C5:1.5 B4:.5 A4:.5 G4:.5 | ' +
      'G4:3 | G4:3 | B4:.75 B4:.25 B4 B4 | C5:1.5 D5:.5 E5 | D5:2 C5 | B4:3 | G4:.75 G4:.25 G4 C5 | Bb4:.75 ' +
      'A4:.25 A4:2 | A4:.75 A4:.25 A4 D5 | C5:.75 B4:.25 B4:2 | E5:1.5 E5:.5 F5:.5 D5:.5 | C5:2 B4 | C5:3 | ' +
      'E5:1.5 E5:.5 F5:.5 D5:.5 | C5:2 C5 | C5 B4:.5 A4:.5 B4 | C5:3',
    lyrics: ['Trittst im Mor-gen-rot da-her, seh ich dich im Strah-len-meer, dich, du Hoch-er-ha-be-ner, ' +
      'Herr-li-cher! Wenn der Al-pen-firn _ sich _ rö-tet, be-tet, frei-e Schwei-_-zer, be-_-tet! Eu-re ' +
      'from-me See-le ahnt, eu-re from-me See-le ahnt Gott im heh-ren Va-ter-land, Gott, den Herrn, im ' +
      'heh-ren Va-_-_-ter-land.'],
    credits: { melody: 'Alberich Zwyssig (1841)', text: 'Leonhard Widmer (1841)' }
  },
  {
    id: 'hymne-daenemark', group: 'anthems', country: { de: 'Dänemark', en: 'Denmark' },
    title: { de: 'Der er et yndigt land', en: 'Der er et yndigt land' },
    meter: '4/4', bpm: 95, upbeat: 0.5,
    melody: 'C4:.5 | G4:1.5 G4:.5 E4 C4 | A4:2 r:1.5 C4:.5 | C5:1.5 C5:.5 B4 A4 | A4 G4:2 G4 | B3:1.5 B3:.5 C4 D4 ' +
      '| E4 F#4 G4 A4 | G4:2 F#4:2 | G4:2 r:1.5 G4:.5 | B4:1.5 B4:.5 A4 G4 | G4:1.5 C5:.5 C5 E4 | A4:1.5 ' +
      'A4:.5 A4 A4 | A4:2 G#4 r:.5 G4:.5 | G4 F#4 F4 E4 | A4 C5:1.5 C5:.5 B4:.75 A4:.25 | A4 G4:2 B3 | C4:3',
    lyrics: ['Der er et yn-digt land, det står med bre-de bø-ge nær sal-ten øs-ter-strand, nær sal-ten ' +
      'øs-ter-strand. Det bug-ter sig i bak-ke, dal, det hed-der gam-le Dan-mark, og det er Fre-jas sal, og ' +
      'det er _ Fre-_-jas sal.'],
    credits: { melody: 'Hans Ernst Krøyer (1835)', text: 'Adam Oehlenschläger (1819)' }
  },
  {
    id: 'hymne-schweden', group: 'anthems', country: { de: 'Schweden', en: 'Sweden' },
    title: { de: 'Du gamla, du fria', en: 'Du gamla, du fria' },
    meter: '4/4', bpm: 76, upbeat: 0.5,
    melody: 'E5:.5 | E5 C5:.5 C5:.5 C5 D5:.5 E5:.5 | E5 D5:.5 C5:.5 B4 r:.5 D5:.5 | D5 B4:.5 C5:.5 D5:.5 B4:.5 ' +
      'E5:.75 C5:.25 | A4:2 G4 r:.5 G4:.5 | C5 C5:.5 D5:.5 B4 B4:.5 C5:.5 | A4:.75 G4:.25 A4:.5 B4:.5 G4 ' +
      'r:.5 G4:.5 | C5:.75 B4:.25 C5:.5 D5:.5 E5:.5 C5:.5 F5:.5 E5:.5 | D5:2 C5 r:.5 G4:.5 | C5:.75 B4:.25 ' +
      'C5:.5 D5:.5 E5:.5 C5:.5 F5:.5 E5:.5 | D5:2 C5',
    lyrics: ['Du gam-la, du fri-a, du fjäll-hö-ga nord, du tys-ta, du gläd-je-ri-ka skö-na! Jag häl-sar dig, ' +
      'vä-nas-te land _ up-på jord, din sol, din him-mel, di-na äng-der grö-na, din sol, din him-mel, di-na ' +
      'äng-der grö-na.'],
    credits: { melody: 'trad', text: 'Richard Dybeck (1844)' }
  },
  {
    // the Swedish original; the Finnish words (Maamme) are sung to the same notes
    id: 'hymne-finnland', group: 'anthems', country: { de: 'Finnland', en: 'Finland' },
    title: { de: 'Maamme (Vårt land)', en: 'Maamme (Vårt land)' },
    meter: '3/4', bpm: 90, upbeat: 1.5,
    melody: 'G4:.5 E4:.5 F4:.5 | G4:1.5 C5:.5 D5:.75 G4:.25 | E5:2 C5 | A4:.75 D5:.25 C5 B4 | C5:2 G4 | D5:.75 ' +
      'C5:.25 B4:.5 A4:.5 G4:.5 F4:.5 | E4:.5 A4:.5 G4 G4 | D5:.75 C5:.25 B4:.5 A4:.5 G4:.5 F4:.5 | E4:.5 ' +
      'A4:.5 G4:1.5 G4:.5 | C5:.75 G4:.25 E4:.5 G4:.5 C5:.5 D5:.5 | E5:2 C5 | A4:.75 D5:.25 C5 B4 | C5:1.5',
    lyrics: ['Vårt land, vårt land, vårt fos-ter-land, ljud högt, o dy-ra ord! Ej lyfts en höjd _ mot _ him-lens ' +
      'rand, ej sänks en dal, _ ej _ sköljs en strand, mer äls-kad än vår bygd i nord, än vå-ra fä-ders ' +
      'jord!'],
    credits: { melody: 'Fredrik Pacius (1848)', text: 'Johan Ludvig Runeberg (1846)' }
  },
  {
    id: 'hymne-polen', group: 'anthems', country: { de: 'Polen', en: 'Poland' },
    title: { de: 'Mazurek Dąbrowskiego', en: 'Mazurek Dąbrowskiego' },
    meter: '3/4', bpm: 116,
    melody: 'E4:.75 F4:.25 G4 G4 | G4:.75 E4:.25 A4:.5 G4:.5 F4:.5 E4:.5 | D4:.75 D4:.25 G4:1.5 F4:.5 | F4 E4 r | ' +
      'E4:.75 F4:.25 G4 G4 | G4:.75 E4:.25 A4:.5 G4:.5 F4:.5 E4:.5 | D4:.75 D4:.25 G4:1.5 B3:.5 | D4 C4 r | ' +
      'D4 D4:1.5 F4:.5 | F4:.5 E4:.5 E4:2 | F4:.75 F4:.25 F4 F4:.5 A4:.5 | A4 G4:2 | E4:.5 G4:.5 C5:1.5 ' +
      'B4:.5 | B4:.5 A4:.5 A4:2 | G4:.5 G4:.5 F4:1.5 B3:.5 | D4 C4',
    lyrics: ['Jesz-cze Pol-ska nie zgi-nę-_-ła, _ kie-dy my ży-je-my. Co nam ob-ca prze-moc wzię-_-ła, _ szab-lą ' +
      'od-bie-rze-my. Marsz, marsz, Dą-brow-_-ski, z‿zie-mi wło-skiej do Pol-ski. Za two-im prze-wo-_-dem ' +
      'złą-czym się z‿na-ro-dem.'],
    credits: { melody: 'trad', text: 'Józef Wybicki (1797)' }
  },
  {
    id: 'hymne-slowakei', group: 'anthems', country: { de: 'Slowakei', en: 'Slovakia' },
    title: { de: 'Nad Tatrou sa blýska', en: 'Nad Tatrou sa blýska' },
    meter: '2/4', bpm: 88,
    melody: 'A4:.5 B4:.5 C5 | C5 C5:.5 C5:.5 | B4:.5 C5:.5 D5:.5 C5:.5 | B4 A4 | C5:.5 D5:.5 E5 | E5 E5:.5 E5:.5 ' +
      '| D5:.5 E5:.5 F5:.5 E5:.5 | D5 C5 | E5:.5 E5:.5 E5 | D5 D5:.5 D5:.5 | D5:.5 E5:.5 D5 | C5 C5:.5 ' +
      'C5:.5 | B4:.5 C5:.5 D5:.5 C5:.5 | B4 A4 | E5:.5 E5:.5 E5 | D5 D5:.5 D5:.5 | D5:.5 E5:.5 D5 | C5 ' +
      'C5:.5 C5:.5 | B4:.5 C5:.5 D5:.5 C5:.5 | B4 A4',
    lyrics: ['Nad Tat-rou sa blýs-ka, hro-my di-vo bi-jú, nad Tat-rou sa blýs-ka, hro-my di-vo bi-jú. Za-stav-me ' +
      'ich, bra-tia, veď sa o-ny stra-tia, Slo-vá-ci o-ži-jú. Za-stav-me ich, bra-tia, veď sa o-ny ' +
      'stra-tia, Slo-vá-ci o-ži-jú.'],
    credits: { melody: 'trad', text: 'Janko Matúška (1844)' }
  },
  {
    id: 'hymne-ungarn', group: 'anthems', country: { de: 'Ungarn', en: 'Hungary' },
    title: { de: 'Himnusz', en: 'Himnusz' },
    meter: '4/4', bpm: 72,
    melody: 'E4:1.5 F4:.5 G4 C5 | G4 F4 E4:2 | A4 G4 F4 E4 | D4 E4 F4:2 | D4:1.5 E4:.5 F4 D5 | F4 E4 D4:2 | G4 F4 ' +
      'E4 D4 | C4 D4 E4:2 | C5:1.5 B4:.5 A4 G#4 | A4 B4 E4:2 | E5:1.5 D5:.5 C5 B4 | C5 D5 G4:2 | F5:1.5 ' +
      'E5:.5 D5 C5 | B4:1.5 A4:.5 G4 F4 | E4 E4 D4 D4:.5 E4:.5 | C4:3',
    lyrics: ['Is-ten, áldd meg a ma-gyart jó kedv-vel, bő-ség-_-gel, nyújts fe-lé-je vé-dő kart, ha küzd ' +
      'el-len-ség-_-gel; bal sors a-kit ré-gen tép, hozz _ rá víg esz-ten-dőt, meg-bűn-hőd-te már e nép a ' +
      'múl-tat s‿jö-ven-_-dőt!'],
    credits: { melody: 'Ferenc Erkel (1844)', text: 'Ferenc Kölcsey (1823)' }
  },
  {
    id: 'hymne-italien', group: 'anthems', country: { de: 'Italien', en: 'Italy' },
    title: { de: 'Il Canto degli Italiani (Fratelli d’Italia)', en: 'Il Canto degli Italiani (Fratelli d’Italia)' },
    meter: '4/4', bpm: 112, upbeat: 2.25,
    melody: 'E4:.25 E4 E4:.75 D4:.25 | F4 E4:.5 r:.25 G4:.25 G4 G4:.75 F#4:.25 | A4 G4:.5 r:.25 G4:.25 G4 A4:.75 ' +
      'B4:.25 | C5 E4:.75 F4:.25 A4 G4:.75 E4:.25 | F4 D4:.5 r:.25 D4:.25 D4 D4:.75 C#4:.25 | E4 D4:.5 ' +
      'r:.25 F4:.25 F4 F4:.75 E4:.25 | G4 F4:.5 r:.25 D5:.25 D5 D5:.75 C5:.25 | B4 B4:.75 A4:.25 G4 G4:.75 ' +
      'F4:.25 | E4 r:.75 E4:.25 E4 E4:.75 D#4:.25 | F4 E4:.5 r:.25 E4:.25 E4 D4:.75 C4:.25 | D4 B3:.5 r:.25 ' +
      'E4:.25 E4 E4:.75 D#4:.25 | F4 E4:.5 r:.25 E4:.25 E4 D4:.75 C4:.25 | B3 r:.75 E4:.25 E4 E4:.75 D4:.25 ' +
      '| F4 E4:.5 r:.25 G4:.25 G4 F#4:.75 G4:.25 | B4 A4:.5 r:.25 A4:.25 A4:.75 B4:.25 C5:.75 D5:.25 | E5 ' +
      'E5:.75 E5:.25 D5 D5:.75 D5:.25 | C5',
    lyrics: ['Fra-tel-li d’I-ta-lia, l’I-ta-lia s’è de-sta, del-l’el-mo di Sci-pio s’è cin-ta la te-sta. Do-v’è la ' +
      'Vit-to-ria? Le por-ga la chio-ma, ché schia-va di Ro-ma Id-dio la cre-ò. Strin-giam-ci‿a co-or-te, ' +
      'siam pron-ti‿al-la mor-te, siam pron-ti‿al-la mor-te, l’I-ta-lia chia-mò. Strin-giam-ci‿a co-or-te, ' +
      'siam pron-ti‿al-la mor-te, siam pron-ti al-la mor-te, l’I-ta-lia chia-mò!'],
    credits: { melody: 'Michele Novaro (1847)', text: 'Goffredo Mameli (1847)' }
  },
  {
    // Greek in Latin letters
    id: 'hymne-griechenland', group: 'anthems', country: { de: 'Griechenland', en: 'Greece' },
    title: { de: 'Ýmnos is tin Eleftherían', en: 'Ýmnos is tin Eleftherían' },
    meter: '3/4', bpm: 100, upbeat: 1,
    melody: 'E4:.75 F4:.25 | G4:1.75 F4:.25 E4:.75 F4:.25 | G4 E4 F4:.75 G4:.25 | A4:1.75 A4:.25 B4:.75 B4:.25 | ' +
      'C5:2 D4:.75 E4:.25 | F4:1.75 E4:.25 D4:.75 E4:.25 | F4 D4 G4:.75 G4:.25 | B4:1.75 A4:.25 G4:.75 ' +
      'F4:.25 | E4:2 E4:.75 E4:.25 | A4:1.75 C5:.25 B4:.75 G#4:.25 | A4 E4 E4:.75 E4:.25 | A4:1.75 C5:.25 ' +
      'B4:.75 G#4:.25 | A4:2 G4:.75 G4:.25 | G4 B4 G4:.75 G4:.25 | G4 C5 G4:.75 G4:.25 | G4 B4:.75 G4:.25 ' +
      'A4:.75 B4:.25 | C5:2 C5:.75 B4:.25 | B4 A4 A4:.75 G4:.25 | G4 F4 A4:.75 A4:.25 | G4:1.75 E4:.25 ' +
      'F4:.75 D4:.25 | F4 E4 C5:.75 B4:.25 | B4 A4 A4:.75 G4:.25 | G4 F4 A4:.75 A4:.25 | G4:1.75 E4:.25 ' +
      'F4:.75 D4:.25 | C4:2',
    lyrics: ['Se gno-rí-zo‿a-pó tin kó-psi tou spa-thioú tin tro-me-rí, se gno-rí-zo‿a-pó tin ó-psi pou me viá ' +
      'me-trái ti gi. Ap’ ta kó-ka-la vgal-mé-ni ton El-lí-non ta ie-rá, kai san pró-ta‿an-dri-o-mé-ni, ' +
      'chaí-re‿o chaí-re, e-lef-the-riá! Kai san pró-ta‿an-dri-o-mé-ni, chaí-re‿o chaí-re‿e-lef-the-rí-a, ' +
      'kai san pró-ta‿an-dri-o-mé-ni, chaí-re‿o chaí-re‿e-lef-the-riá!'],
    credits: { melody: 'Nikolaos Mantzaros (1828)', text: 'Dionysios Solomos (1823)' }
  },
  {
    // the original words of 1878 – Australia claims rights in the wording used today
    id: 'hymne-australien', group: 'anthems', country: { de: 'Australien', en: 'Australia' },
    title: { de: 'Advance Australia Fair', en: 'Advance Australia Fair' },
    meter: '4/4', bpm: 108, upbeat: 1,
    melody: 'G4 | C5 G4 E4 G4 | C5:1.5 C5:.5 C5 E5 | D5 C5 B4 C5 | D5:3 G4 | C5 G4 E4 C4 | G4:1.5 G4:.5 G4 E5 | ' +
      'D5 C5 B4 A4 | G4:3 G4 | A4:1.5 B4:.5 C5 A4 | G4:1.5 E4:.5 E4 G4 | A4 C5 F5 E5 | D5:3 G4 | A4:1.5 ' +
      'B4:.5 C5 A4 | G4:1.5 C5:.5 C5 D5 | E5:1.5 C5:.5 D5:1.5 B4:.5 | C5:3 E5 | F5 E5 D5 C5 | B4 A4 G4 C5 | ' +
      'E5:1.5 C5:.5 D5:1.5 B4:.5 | C5:3',
    lyrics: ['Aus-tra-lia’s sons, let us re-joice, for we are young and free; we’ve gol-den soil and wealth for ' +
      'toil, our home is girt by sea; our land a-bounds in Na-ture’s gifts of beau-ty rich and rare; in ' +
      'his-t’ry’s page, let ev-’ry stage ad-vance Aus-tra-lia fair! In joy-ful strains then let us sing, ' +
      'ad-vance Aus-tra-lia fair!'],
    credits: { melody: 'Peter Dodds McCormick (1878)', text: 'Peter Dodds McCormick (1878)' }
  },
  {
    // the French original; the English words were changed until 2018
    id: 'hymne-kanada', group: 'anthems', country: { de: 'Kanada', en: 'Canada' },
    title: { de: 'Ô Canada', en: 'Ô Canada' },
    meter: '4/4', bpm: 100,
    melody: 'E4:2 G4:1.5 G4:.5 | C4:3 D4 | E4 F4 G4 A4 | D4:4 | E4:2 F#4:1.5 F#4:.5 | G4:3 A4 | B4 B4 A4 A4 | ' +
      'G4:3 D4:.75 E4:.25 | F4:1.5 E4:.5 D4 E4:.75 F4:.25 | G4:1.5 F4:.5 E4 F4:.75 G4:.25 | A4 G4 F4 E4 | ' +
      'D4:3 D4:.75 E4:.25 | F4:1.5 E4:.5 D4 E4:.75 F4:.25 | G4:1.5 F4:.5 E4 E4 | D4 G4 G4:.5 F#4:.5 E4:.5 ' +
      'F#4:.5 | G4:4 | E4:2 G4:1.5 G4:.5 | C4:4 | F4:2 A4:1.5 A4:.5 | D4:4 | G4:2 G#4:1.5 G#4:.5 | A4 F4 E4 ' +
      'D4 | C4:2 D4:2 | E4:4 | G4:2 C5:1.5 C5:.5 | A4 F4 E4 D4 | G4:2 B3:2 | C4:4',
    lyrics: ['Ô Ca-na-da! Ter-re de nos aï-eux, ton front est ceint de fleu-rons glo-ri-eux! Car _ ton bras sait ' +
      'por-_-ter l’é-pée, il _ sait por-ter la croix! Ton _ his-toi-re‿est u-_-ne‿é-po-pée des plus ' +
      'bril-lants _ ex-_-ploits. Et ta va-leur, de foi trem-pée, pro-té-ge-ra nos foy-ers et nos droits, ' +
      'pro-té-ge-ra nos foy-ers et nos droits.'],
    credits: { melody: 'Calixa Lavallée (1880)', text: 'Adolphe-Basile Routhier (1880)' }
  },
  {
    id: 'hymne-indonesien', group: 'anthems', country: { de: 'Indonesien', en: 'Indonesia' },
    title: { de: 'Indonesia Raya', en: 'Indonesia Raya' },
    meter: '4/4', bpm: 96, upbeat: 1,
    melody: 'E4:.75 F4:.25 | G4 E5:1.75 E5:.25 D5:.75 D5:.25 | C5 G4:1.5 r:.5 G4:.75 G4:.25 | A4 G4 F4 E4 | ' +
      'D4:2.5 r:.5 D4:.75 E4:.25 | F4 D5:1.75 D5:.25 C5:.75 C5:.25 | B4 A4:1.5 r:.5 G4:.75 G4:.25 | B4 A4 ' +
      'G4 F4 | E4:2.5 r:.5 E4:.75 F4:.25 | G4 E5:1.75 E5:.25 D5:.75 D5:.25 | C5 G4:1.5 r:.5 G4:.75 G4:.25 | ' +
      'A4 G4 C5 D5 | B4:2 A4:.5 r:.5 A4:.75 A4:.25 | F5 F5 E5 D5 | G5:2 C5:.5 r:.5 B4:.75 A4:.25 | G4 F5 E5 ' +
      'D5 | C5:2.5 r:.5 G4:.75 G4:.25 | A4 F5:.75 F5:.25 F5 F5:.75 F5:.25 | E5 C5:.75 C5:.25 C5 B4:.75 ' +
      'C5:.25 | D5 G5:.75 G5:.25 G5 F5:.75 F5:.25 | E5:2 C5:.5 r:.5 G4:.75 G4:.25 | A4 F5:.75 F5:.25 F5 ' +
      'F5:.75 F5:.25 | E5 C5:.75 C5:.25 C5 B4:.75 C5:.25 | D5 G5 G5 E5:.75 D5:.25 | C5:2.5 r:.5 C5:.75 ' +
      'C5:.25 | F5 A5:.75 A5:.25 A5 A5:.75 A5:.25 | G5 E5:.75 E5:.25 E5 G5:.75 G5:.25 | F5 D5:.75 D5:.25 D5 ' +
      'G5:.75 F5:.25 | E5:2 C5:.5 r:.5 C5:.75 C5:.25 | F5 A5:.75 A5:.25 A5 A5:.75 A5:.25 | G5 E5:.75 E5:.25 ' +
      'E5 G5:.75 G5:.25 | G5 F5:.75 E5:.25 D5 E5:.75 D5:.25 | C5:2.5',
    lyrics: ['In-do-ne-sia, ta-nah a-ir-ku, ta-nah tum-pah da-rah-ku, di sa-na-lah a-ku ber-di-ri, ja-di pan-du ' +
      'i-bu-ku. In-do-ne-sia, ke-bang-sa-an-ku, bang-sa dan ta-nah a-ir-ku, ma-ri-lah ki-ta ber-se-ru: ' +
      'In-do-ne-sia ber-sa-tu! Hi-dup-lah ta-nah-ku, hi-dup-lah ne-ge‿ri-ku, bang-sa-ku, rak-yat-ku, ' +
      'se-mu-a-nya, ba-ngun-lah ji-wa-nya, ba-ngun-lah ba-dan-nya un-tuk In-do-ne-sia Ra-ya! In-do-ne-sia ' +
      'Ra-ya, mer-de-ka, mer-de-ka! Ta-nah-ku, ne-ge‿ri-ku yang ku-cin-ta. In-do-ne-sia Ra-ya, mer-de-ka, ' +
      'mer-de-ka! Hi-dup-lah In-do-ne-sia Ra-ya!'],
    credits: { melody: 'Wage Rudolf Supratman (1928)', text: 'Wage Rudolf Supratman (1928)' }
  },
  {
    // Hebrew in Latin letters
    id: 'hymne-israel', group: 'anthems', country: { de: 'Israel', en: 'Israel' },
    title: { de: 'Hatikva', en: 'Hatikva' },
    meter: '4/4', bpm: 84,
    melody: 'A3:.5 B3:.5 C4:.5 D4:.5 E4 E4 | F4:.5 E4:.5 F4:.5 A4:.5 E4:2 | D4 D4:.5 D4:.5 C4 C4 | B3:.5 A3:.5 ' +
      'B3:.5 C4:.5 A3:1.5 E3:.5 | A3:.5 B3:.5 C4:.5 D4:.5 E4 E4 | F4:.5 E4:.5 F4:.5 A4:.5 E4:2 | D4 D4:.5 ' +
      'D4:.5 C4 C4 | B3:.5 A3:.5 B3:.5 C4:.5 A3:2 | A3 A4 A4 A4 | G4:.5 A4:.5 G4:.5 F4:.5 E4:2 | A3 A4 A4 ' +
      'A4 | G4:.5 A4:.5 G4:.5 F4:.5 E4:2 | G4 G4:.5 G4:.5 C4 C4 | D4:.5 E4:.5 F4:.5 G4:.5 E4 D4:.5 C4:.5 | ' +
      'D4 D4 C4 C4:.5 C4:.5 | B3:.5 A3:.5 B3:.5 C4:.5 A3:2',
    lyrics: ['Kol od ba-le-vav p’-ni-_-_-_-mah, ne-fesh y’-hu-di ho-mi-_-_-yah, ul-fa-’a-tei miz-rach ' +
      'ka-di-_-_-_-mah, a-yin l’-Tsi-yon tso-fi-_-_-yah. Od lo av-dah tik-va-te-_-nu, ha-tik-vah bat shnot ' +
      'al-pa-_-yim, lih-yot am chof-shi b’-ar-tse-_-nu, _ _ e-rets Tsi-yon vi-ru-sha-la-_-yim.'],
    credits: { melody: 'Samuel Cohen (1888)', text: 'Naftali Herz Imber (1878)' }
  },
  {
    // Japanese in Latin letters
    id: 'hymne-japan', group: 'anthems', country: { de: 'Japan', en: 'Japan' },
    title: { de: 'Kimigayo', en: 'Kimigayo' },
    meter: '4/4', bpm: 66,
    melody: 'D4 C4 D4 E4 | G4 E4 D4:2 | E4 G4 A4 G4:.5 A4:.5 | D5 B4 A4 G4 | E4 G4 A4:2 | D5 C5 D5 r | E4 G4 A4 ' +
      'G4 | E4:1.5 G4:.5 D4 r | A4 C5 D5:2 | C5 D5 A4 G4 | A4 G4:.5 E4:.5 D4:2',
    lyrics: ['Ki-mi ga _ yo _ wa chi-yo ni _ _ ya-chi-yo ni sa-za-re i-shi no i-wa o to na-ri te ko-ke no mu-_-su ' +
      '_ ma-_-_-de.'],
    credits: { melody: 'Hayashi Hiromori (1880)', text: 'trad' }
  },
  {
    // as printed in the official score of 1933
    id: 'hymne-tschechien', group: 'anthems', country: { de: 'Tschechien', en: 'Czechia' },
    title: { de: 'Kde domov můj', en: 'Kde domov můj' },
    meter: '4/4', bpm: 88, upbeat: 3,
    melody: 'G4:2 A4:.5 G4:.5 | D4 F4:2 E4:.5 D4:.5 | C4:2 r C4:.5 C4:.5 | C4:.75 F4:.25 F4:2 G4:.5 A4:.5 | G4:.5 ' +
      'E4:.5 C4 r C4:.5 C4:.5 | C4:.5 F4:.5 F4:.5 A4:.5 C5 B4:.5 A4:.5 | A4 G4 r G4:.5 G4:.5 | G4:2.5 A4:.5 ' +
      'G4:.5 F4:.5 | E4:2 r G4:.5 G4:.5 | B4:2.5 A4:.5 G4:.5 F4:.5 | E4:2 r E4:.5 E4:.5 | E4:1.5 E4:.5 E4 ' +
      'F#4:.5 G#4:.5 | G#4:.5 A4:.5 A4 r A4:.5 A4:.5 | A4:.5 G4:.5 G4:2 F4:.5 G4:.5 | E4 C5:2 B4:.5 A4:.5 | ' +
      'A4 G4:2 D4:.5 E4:.5 | C4:2',
    lyrics: ['Kde do-mov můj, kde do-mov můj? Vo-da hu-_-čí po lu-či-_-nách, bo-ry šu-_-mí _ po _ ska-li-nách, ' +
      'v‿sa-dě skví se ja-ra květ, zem-ský ráj to na po-hled! A to je ta krá-_-sná ze-_-mě, ze-mě če-_-ská ' +
      'do-mov můj, _ ze-mě če-ská do-mov můj!'],
    credits: { melody: 'František Škroup (1834)', text: 'Josef Kajetán Tyl (1834)' }
  },
  {
    // Ukrainian in Latin letters; wording of the law of 2003 (Chubynsky, hardly changed), only the melody
    id: 'hymne-ukraine', group: 'anthems', country: { de: 'Ukraine', en: 'Ukraine' },
    title: { de: 'Shche ne vmerla Ukrayiny', en: 'Shche ne vmerla Ukrayiny' },
    meter: '4/4', bpm: 78,
    melody: 'E4:1.5 E4:.5 E4:.5 D4:.5 E4:.5 F4:.5 | G4:1.5 F4:.5 E4 D4 | C4 E4 B3 E4 | A3:1.5 B3:.5 C4 D4 | ' +
      'E4:1.5 E4:.5 E4:.5 D4:.5 E4:.5 F4:.5 | G4:1.5 F4:.5 E4 D4 | C4 E4 B3 E4 | A3:2 A3 r | B3:1.5 B3:.5 ' +
      'E4:.5 D4:.5 C4:.5 B3:.5 | A3:.5 B3:.5 C4:.5 A3:.5 B3 B3 | C4 C4 D4 D4 | E4:2 E4 r | B3:1.5 B3:.5 ' +
      'E4:.5 D4:.5 C4:.5 B3:.5 | A3:.5 B3:.5 C4:.5 A3:.5 B3 B3 | C4 E4 B3 E4 | A3:1.5 B3:.5 C4:.5 D4:.5 ' +
      'E4:.5 F4:.5 | G4:1.5 F#4:.5 G4 E4 | D4 D4 G4:.5 F4:.5 E4:.5 D4:.5 | C4 C4 D4 D4 | E4:1.5 D4:.5 C4:.5 ' +
      'D4:.5 E4:.5 F4:.5 | G4:1.5 F#4:.5 G4 E4 | D4 D4 G4:.5 F4:.5 E4:.5 D4:.5 | C4 E4 B3 E4 | A3:2 A3 r | ' +
      'G4:1.5 F#4:.5 G4 E4 | D4 D4 G4:.5 F4:.5 E4:.5 D4:.5 | C4 C4 D4 D4 | E4:1.5 D4:.5 C4:.5 D4:.5 E4:.5 ' +
      'F4:.5 | G4:1.5 F#4:.5 G4 E4 | D4 D4 G4:.5 F4:.5 E4:.5 D4:.5 | C4 E4 B3 E4 | A4:2 A4',
    lyrics: ['Shche ne vmer-_-_-la U-kra-yi-ny i sla-va, i vo-_-_-lia, shche nam, brat-_-_-tia mo-lo-di-yi, ' +
      'u-smikh-net-sia do-lia. Zhy-nut na-_-_-shi vo-_-_-ri-zhen-ky, yak ro-sa na son-tsi. Za-pa-nu-_-_-yem ' +
      'i _ _ my, brat-tia, u svo-yiy sto-ron-_-_-_-tsi. _ Du-shu‿y ti-lo my po-lo-_-_-zhym za na-shu ' +
      'svo-bo-_-_-_-_-du, i po-ka-zhem, shcho my, brat-_-_-tia, ko-zats-ko-ho ro-du. Du-shu‿y ti-lo my ' +
      'po-lo-_-_-zhym za na-shu svo-bo-_-_-_-_-du, i po-ka-zhem, shcho my, brat-_-_-tia, ko-zats-ko-ho ' +
      'ro-du.'],
    credits: { melody: 'Mykhailo Verbytsky (1863)', text: 'Pavlo Chubynsky (1862)' }
  },
  {
    id: 'hymne-albanien', group: 'anthems', country: { de: 'Albanien', en: 'Albania' },
    title: { de: 'Himni i Flamurit', en: 'Himni i Flamurit' },
    meter: '4/4', bpm: 96, upbeat: 1,
    melody: 'G4 | C5:1.5 G4:.5 E4:.5 G4:.5 C5:.75 D5:.25 | E5 C5:1.5 C5:.5 B4:.5 C5:.5 | D5:1.5 C#5:.5 D5 G5 | ' +
      'E5:2 r G4 | C5:1.5 G4:.5 E4:.5 G4:.5 C5:.75 D5:.25 | E5 C5:1.5 C5:.5 B4:.5 C5:.5 | D5:1.5 C5:.5 A4 ' +
      'B4 | G4:2 r G4 | D5:1.5 D5:.5 C#5:.5 D5:.5 E5:.5 F5:.5 | G5:1.5 E5:.5 C5:.5 C5:.5 C5:.5 C5:.5 | D5 ' +
      'E5 F5 G5 | A5:3 A5 | G5:1.5 E5:.5 F5 D5 | E5:.75 D5:.25 E5:.75 F5:.25 G5 A5 | G5:1.5 E5:.5 F5:.5 ' +
      'E5:.5 D5:.5 D5:.5 | C5:3',
    lyrics: ['Rreth fla-mu-rit të për-bash-kuar, me një dë-shi-rë dhe një që-llim, të gji-thë a-tij duk’ iu ' +
      'be-tuar, të li-dhim be-sën për shpë-tim. Prej luf-te veç _ ai _ lar-go-het, që ësh-të lin-dur ' +
      'tra-dhë-tor. Kush ësh-të bur-rë nuk fri-ko-_-het, po vdes, po vdes si një dësh-mor!'],
    credits: { melody: 'Ciprian Porumbescu (1880)', text: 'Asdreni (Aleksander Stavre Drenova, 1912)' }
  },
  {
    id: 'hymne-neuseeland', group: 'anthems', country: { de: 'Neuseeland', en: 'New Zealand' },
    title: { de: 'God Defend New Zealand', en: 'God Defend New Zealand' },
    meter: '4/4', bpm: 96,
    melody: 'C5 B4 C5 G4 | E5 E5:.75 D5:.25 C5:2 | A4 F5 G4 E5 | D5:.5 C5:.5 B4:.5 A4:.5 G4:2 | C5 G4 A4 B4 | C5 ' +
      'D5 E5:2 | E5 C5 A4 D5 | C5 B4 C5:2 | G5 G5 C5 E5 | G5 G5:.5 A5:.5 G5:2 | D5 E5 F5:.5 E5:.5 D5:.5 ' +
      'C5:.5 | B4:.5 C5:.5 B4:.5 A4:.5 G4:2 | C5 G4 A4 B4 | C5 D5 G5:2 | G5 F5 E5 F5 | E5 D5 C5:2',
    lyrics: ['God of na-tions, at Thy _ feet, in the bonds of love _ we _ meet, hear our voi-ces, we en-treat, God ' +
      'de-fend our free _ land. Guard Pa-ci-fic’s tri-ple _ star from the shafts _ of _ strife _ and _ war, ' +
      'make her prai-ses heard a-far, God de-fend New Zea-_-land.'],
    credits: { melody: 'John Joseph Woods (1876)', text: 'Thomas Bracken (um 1875)' }
  },
  {
    // the hymn part of Gounod's march, without the modern words
    id: 'hymne-vatikan', group: 'anthems', country: { de: 'Vatikanstadt', en: 'Vatican City' },
    title: { de: 'Inno Pontificio', en: 'Inno Pontificio' },
    meter: '4/4', bpm: 100,
    melody: 'C4:2 G3 C4:.75 D4:.25 | E4:2 C4 E4:.75 F4:.25 | G4 G4 A4:1.5 G4:.5 | G4:2 E4:2 | G4:1.5 G4:.5 E4 ' +
      'C4:.75 E4:.25 | G4:1.5 G4:.5 E4 C4:.75 E4:.25 | D4 G4:.75 A4:.25 G4 F#4 | G4:3 r | A4:2 G4 E4:.75 ' +
      'C4:.25 | G4 F4 E4:2 | A4:1.5 G4:.5 A4:.5 G4:.5 F4:.5 E4:.5 | F4 E4 D4:2 | C4:1.5 G3:.5 A3:.5 B3:.5 ' +
      'C4:.5 D4:.5 | E4:.5 D4:.5 E4:.5 F4:.5 G4 A4 | C4:1.5 E4:.5 D4:1.5 C4:.5 | C4:4',
    lyrics: [],
    credits: { melody: 'Charles Gounod (1869)' }
  },
  {
    // the chorus, as printed in 1887 (Face to Face with the Mexicans)
    id: 'hymne-mexiko', group: 'anthems', country: { de: 'Mexiko', en: 'Mexico' },
    title: { de: 'Himno Nacional Mexicano', en: 'Himno Nacional Mexicano' },
    meter: '4/4', bpm: 104, upbeat: 1,
    melody: 'C4:.75 E4:.25 | G4 G4:.75 G4:.25 G4 G4:.5t A4:.5t B4:.5t | C5:2 G4 E4:.75 E4:.25 | D4 E4:.75 E4:.25 F4 G4:.75 G4:.25 | ' +
      'E4 C4:2 C5:.75 C5:.25 | B4 Bb4:.75 Bb4:.25 A4 Ab4:.75 Ab4:.25 | G4 C5:2 A4:.75 B4:.25 | C5 E4:.75 F4:.25 G4 F4:.5t E4:.5t D4:.5t | C4:3',
    lyrics: ['Me-xi-ca-nos, al gri-to _ de gue-rra el a-ce-ro a-pres-tad y‿el bri-dón, y re-tiem-ble‿en sus cen-tros ' +
      'la tie-rra al so-no-ro ru-gir del _ ca-ñón!'],
    credits: { melody: 'Jaime Nunó (1854)', text: 'Francisco González Bocanegra (1853)' }
  },
  {
    id: 'ode', group: 'classical',
    title: { de: 'Ode an die Freude', en: 'Ode to Joy' },
    meter: '4/4', bpm: 100,
    melody: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | ' +
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 | ' +
      'D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2 | ' +
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2',
    lyrics: ['Freu-de, schö-ner Göt-ter-fun-ken, Toch-ter aus E-ly-si-um, wir be-tre-ten feu-er-trun-ken, ' +
      'Himm-li-sche, dein Hei-lig-tum! Dei-ne Zau-ber bin-den _ wie-der, was die _ Mo-de streng ge-teilt; ' +
      'al-le Men-schen wer-den Brü-der, wo dein sanf-ter Flü-gel weilt.'],
    credits: { melody: 'Ludwig van Beethoven (1824)', text: 'Friedrich Schiller (1785/1803)' },
    piano: { parts: { de: ['Rechte Hand', 'Linke Hand'], en: ['Right hand', 'Left hand'] },
      voices: ['C3:4 G2:4 C3:4 G2:4 C3:4 G2:4 C3:4 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 G2:2 C3:2 C3:2 G2:2 C3:4 G2:4 C3:4 G2:2 C3:2'] }
  },
  {
    id: 'fuer-elise', group: 'classical',
    title: { de: 'Für Elise (Anfang)', en: 'Für Elise (opening)' },
    meter: '3/8', bpm: 66, upbeat: 0.5,
    melody: 'E5:.25 D#5:.25 | E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 | A4:.5 r:.25 C4:.25 E4:.25 A4:.25 | ' +
      'B4:.5 r:.25 E4:.25 G#4:.25 B4:.25 | C5:.5 r:.25 E4:.25 E5:.25 D#5:.25 | ' +
      'E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 | A4:.5 r:.25 C4:.25 E4:.25 A4:.25 | ' +
      'B4:.5 r:.25 E4:.25 C5:.25 B4:.25 | A4:.5 r:.5',
    lyrics: [],
    credits: { melody: 'Ludwig van Beethoven (1810)' },
    piano: { parts: { de: ['Rechte Hand', 'Linke Hand'], en: ['Right hand', 'Left hand'] },
      voices: ['r:.5 | r:1.5 | A2:.25 E3:.25 A3:.25 r:.75 | E2:.25 E3:.25 G#3:.25 r:.75 | A2:.25 E3:.25 A3:.25 r:.75 | ' +
        'r:1.5 | A2:.25 E3:.25 A3:.25 r:.75 | E2:.25 E3:.25 G#3:.25 r:.75 | A2:.25 E3:.25 A3:.25 r:.25'] }
  },
  {
    id: 'flohwalzer', group: 'piano',
    title: { de: 'Flohwalzer', en: 'Flea Waltz' },
    meter: '2/4', bpm: 132, upbeat: 0.5,
    melody: FLOH.top,
    lyrics: [],
    credits: { melody: 'trad' },
    piano: { parts: { de: ['Rechte Hand', 'Rechte Hand (Akkord)', 'Linke Hand'], en: ['Right hand', 'Right hand (chord)', 'Left hand'] },
      voices: [FLOH.low, FLOH.bass] }
  }
];

// "C4", "F#3", "Bb5", "H3" (German B) → MIDI number, or null
function parseNote(s) {
  const m = /^([A-Ha-h])([#b]?)(-?\d)$/.exec(String(s).trim());
  if (!m) return null;
  const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, h: 11 }[m[1].toLowerCase()];
  return (Number(m[3]) + 1) * 12 + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

// Errors with a code and values, so that pages can show them in their language
class SongError extends Error {
  constructor(code, params, text) { super(text); this.code = code; this.params = params; }
}

// Tokens of one voice: [{ n (MIDI number, null = rest), letter ('C'…'B'), acc ('#', 'b', ''), oct, t, d, bar, tie }]
// triplet notes also have w (written length, d = 2/3 of it); the first one of a triplet has triplet = number of its notes
// t and d in beats (quarter notes); bar = a "|" follows this note; tie = held into the next note;
// meter = the meter changes to this one before the note ("[3/4]"), otherwise missing
function tokens(str) {
  const out = [];
  let t = 0, i = 0, meter = null, tri = null;   // tri: the open triplet { at (index of its first note), sum (beats) }
  const open = () => { if (tri) throw new SongError('triplet', { n: tri.at + 1 }, `The triplet from note ${tri.at + 1} on is not complete`); };
  for (const raw of String(str).trim().split(/\s+/)) {
    if (!raw) continue;
    if (raw === '|') { open(); if (out.length) out[out.length - 1].bar = true; continue; }
    const change = /^\[(\d{1,2}\/(?:1|2|4|8|16))\]$/.exec(raw);
    if (change && barBeats(change[1]) > 0) { meter = change[1]; continue; }
    i++;
    const add = tok => {
      if (meter) { tok.meter = meter; meter = null; }
      if (trip) {
        tok.w = tok.d; tok.d = tok.w * 2 / 3;
        tri = tri || { at: out.length, sum: 0 };
        tri.sum += tok.d;
      } else open();
      out.push(tok); t += tok.d;
      // Complete as soon as it fills an eighth, a quarter, a half …
      if (tri && Math.abs(tri.sum * 2 - Math.round(tri.sum * 2)) < 1e-9) { out[tri.at].triplet = out.length - tri.at; tri = null; t = Math.round(t * 4) / 4; }
    };
    const tie = raw.endsWith('~'), tok = tie ? raw.slice(0, -1) : raw;
    const [nm, length, extra] = tok.split(':');
    const trip = /[\d.]t$/.test(length || ''), len = trip ? length.slice(0, -1) : length;
    const d = len == null || len === '' ? 1 : Number(len);
    if (extra != null || !(d > 0) || d > 64 || Math.round(d * 4) !== d * 4)
      throw new SongError('length', { token: raw, n: i }, `Bad length in "${raw}"`);
    if (nm === 'r' || nm === 'R') {
      if (tie) throw new SongError('note', { token: raw, n: i }, `A rest cannot be tied: "${raw}"`);
      add({ n: null, t, d, bar: false, tie: false }); continue;
    }
    const n = parseNote(nm);
    if (n == null || n < 21 || n > 108) throw new SongError('note', { token: raw, n: i }, `Bad note "${raw}"`);
    const m = /^([A-Ha-h])([#b]?)/.exec(nm);
    let letter = m[1].toUpperCase();
    if (letter === 'H') letter = 'B';
    add({ n, letter, acc: m[2], oct: Number(nm.slice(m[0].length)), t, d, bar: false, tie });
  }
  open();
  out.forEach((x, k) => {
    if (x.tie && !(out[k + 1] && out[k + 1].n === x.n))
      throw new SongError('tie', { n: k + 1 }, `Note ${k + 1} is tied to a different note`);
  });
  return out;
}

// Beats per bar (quarter notes): 4/4 → 4, 6/8 → 3, 3/8 → 1.5
const barBeats = meter => { const [a, b] = meter.split('/').map(Number); return a * 4 / b; };

// Splits the melody into bars and checks them against the meter: [[token, …], …]
// The first bar may be an upbeat (song.upbeat beats); the last one may be short (by as much, or more).
function bars(song) {
  let len = barBeats(song.meter);
  const up = song.upbeat || 0;
  const list = tokens(song.melody), out = [];
  let cur = [], filled = 0, need = up || len;
  const close = () => { out.push(cur); cur = []; filled = 0; need = len; };
  list.forEach((tok, i) => {
    if (tok.meter) {   // only at the start of a bar
      if (cur.length) throw new SongError('bar', { bar: out.length + 1, beats: filled, need }, `${song.id}: the meter changes inside bar ${out.length + 1}`);
      len = barBeats(tok.meter);
      if (out.length || !up) need = len;
    }
    cur.push(tok);
    filled += tok.d;
    if (filled > need + 1e-9) throw new SongError('cross', { n: i + 1, bar: out.length + 1 }, `${song.id}: note ${i + 1} crosses the bar line`);
    const full = Math.abs(filled - need) < 1e-9;
    if (tok.bar && !full) throw new SongError('bar', { bar: out.length + 1, beats: filled, need }, `${song.id}: bar ${out.length + 1} has ${filled} beats, expected ${need}`);
    if (full) close();
  });
  if (cur.length) {
    // Last bar: usually completes the upbeat, may also be shorter (it never crosses the bar line, see above)
    out.push(cur);
  }
  return out;
}

// Parts for the Klavier app: [{ name: {de, en}, notes: [{ n, t, d }] }] – t and d in beats, rests left out
function parts(song) {
  const names = song.piano && song.piano.parts || { de: ['Melodie'], en: ['Melody'] };
  const voices = [song.melody, ...(song.piano && song.piano.voices || [])];
  return voices.map((v, i) => ({
    name: { de: names.de[i] || '', en: names.en[i] || '' },
    notes: sounding(tokens(v))
  }));
}
// Notes as they sound: rests left out, tied notes joined – [{ n, t, d, i (index of the first token) }]
function sounding(list) {
  const out = [];
  list.forEach((x, i) => {
    if (x.n == null) return;
    const prev = list[i - 1];
    if (prev && prev.tie && out.length) { out[out.length - 1].d += x.d; return; }
    out.push({ n: x.n, t: x.t, d: x.d, i });
  });
  return out;
}

// Number of lyric units (syllables, "_", "*") of a verse – one per note, rests excluded
const syllables = verse => String(verse).trim() ? String(verse).trim().split(/\s+/).flatMap(w => w === '_' || w === '*' ? [w] : w.split('-')).length : 0;

// Groups in the order the apps show them
const GROUPS = [
  { id: 'kids', title: { de: 'Kinderlieder', en: 'Children’s songs' } },
  { id: 'lantern', title: { de: 'Laternenlieder', en: 'Lantern songs' } },
  { id: 'christmas', title: { de: 'Advent & Weihnachten', en: 'Advent & Christmas' } },
  { id: 'church', title: { de: 'Kirchenlieder', en: 'Hymns' } },
  { id: 'anthems', title: { de: 'Nationalhymnen', en: 'National anthems' } },
  { id: 'classical', title: { de: 'Klassik', en: 'Classical' } },
  { id: 'piano', title: { de: 'Klavierstücke', en: 'Piano pieces' } }
];

const byId = new Map(LIST.map(s => [s.id, s]));
window.Songs = {
  list: LIST,
  groups: GROUPS,
  get: id => byId.get(id) || null,
  parseNote, tokens, bars, barBeats, parts, sounding, syllables, SongError
};
})();
