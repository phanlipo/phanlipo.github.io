/* IQ-Test: word analogies ("a : b = c : ?"), written for this app – window.IQWords.
   band: 0 (easy) … 4 (hard), the assumed difficulty stands next to W(band) in engine.js.
   de/en: [a, b, c, right answer, four wrong answers …], why: the relation in both languages.
   A running test stores only positions in this list: append new entries at the end, never reorder (or raise
   IQ.VERSION in engine.js, which drops running tests). */
'use strict';
(root => {
  const w = (band, de, en, whyDe, whyEn) => ({ band, de: de.split('|'), en: en.split('|'), why: { de: whyDe, en: whyEn } });
  root.IQWords = [
    w(0, 'Vogel|Nest|Biene|Bienenstock|Honig|Blüte|Stachel|Flügel', 'bird|nest|bee|hive|honey|blossom|sting|wing', 'Tier und seine Behausung.', 'An animal and its home.'),
    w(0, 'Fuß|Schuh|Hand|Handschuh|Finger|Ring|Arm|Ärmel', 'foot|shoe|hand|glove|finger|ring|arm|sleeve', 'Körperteil und seine Bekleidung.', 'A part of the body and what covers it.'),
    w(0, 'Tag|Nacht|Sommer|Winter|Sonne|Juli|Wärme|Urlaub', 'day|night|summer|winter|sun|July|warmth|holiday', 'Gegenteile.', 'Opposites.'),
    w(0, 'Auto|Straße|Zug|Schiene|Bahnhof|Lokführer|Fahrkarte|Waggon', 'car|road|train|track|station|driver|ticket|carriage', 'Fahrzeug und worauf es fährt.', 'A vehicle and what it runs on.'),
    w(0, 'Auge|sehen|Ohr|hören|Kopf|Lärm|Musik|sprechen', 'eye|see|ear|hear|head|noise|music|speak', 'Sinnesorgan und was es tut.', 'A sense organ and what it does.'),
    w(0, 'Hund|Welpe|Kuh|Kalb|Milch|Stier|Stall|Herde', 'dog|puppy|cow|calf|milk|bull|barn|herd', 'Tier und sein Junges.', 'An animal and its young.'),
    w(1, 'Maler|Pinsel|Schreiner|Säge|Holz|Tisch|Werkstatt|Regal', 'painter|brush|carpenter|saw|wood|table|workshop|shelf', 'Beruf und Werkzeug.', 'A trade and its tool.'),
    w(1, 'Buchstabe|Wort|Wort|Satz|Silbe|Sprache|Laut|Lexikon', 'letter|word|word|sentence|syllable|language|sound|dictionary', 'Teil und das nächstgrößere Ganze.', 'A part and the next larger whole.'),
    w(1, 'Thermometer|Temperatur|Waage|Gewicht|Kilogramm|Obst|Küche|Metall', 'thermometer|temperature|scales|weight|kilogram|fruit|kitchen|metal', 'Messgerät und gemessene Größe (Kilogramm ist nur die Einheit).', 'An instrument and the quantity it measures (kilogram is only the unit).'),
    w(1, 'Hunger|essen|Müdigkeit|schlafen|gähnen|Bett|Nacht|Traum', 'hunger|eat|tiredness|sleep|yawn|bed|night|dream', 'Bedürfnis und was es stillt.', 'A need and what satisfies it.'),
    w(1, 'Kapitän|Schiff|Dirigent|Orchester|Taktstock|Konzert|Noten|Geige', 'captain|ship|conductor|orchestra|baton|concert|sheet music|violin', 'Person und was sie leitet.', 'A person and what they lead.'),
    w(1, 'Mehl|Brot|Trauben|Wein|Rebe|Flasche|Obst|Winzer', 'flour|bread|grapes|wine|vine|bottle|fruit|winemaker', 'Rohstoff und Erzeugnis.', 'An ingredient and its product.'),
    w(2, 'Insel|Wasser|Oase|Wüste|Palme|Kamel|Brunnen|Karawane', 'island|water|oasis|desert|palm tree|camel|well|caravan', 'Ort und was ihn ringsum umgibt.', 'A place and what surrounds it.'),
    w(2, 'flüstern|schreien|tröpfeln|strömen|Wasser|nass|verdunsten|gefrieren', 'whisper|shout|trickle|gush|water|wet|evaporate|freeze', 'Schwache und starke Form desselben Vorgangs.', 'The weak and the strong form of the same thing.'),
    w(2, 'Quadrat|Würfel|Kreis|Kugel|Zylinder|Ring|Radius|Scheibe', 'square|cube|circle|sphere|cylinder|ring|radius|disc', 'Ebene Figur und der entsprechende Körper.', 'A flat figure and the matching solid.'),
    w(2, 'Arzt|Diagnose|Richter|Urteil|Gericht|Anwalt|Gesetz|Robe', 'doctor|diagnosis|judge|verdict|court|lawyer|law|robe', 'Beruf und die Feststellung, zu der er kommt.', 'A profession and the finding it arrives at.'),
    w(2, 'Rinde|Baum|Haut|Mensch|Haar|Creme|Knochen|Pore', 'bark|tree|skin|human|hair|lotion|bone|pore', 'Äußere Hülle und das Lebewesen.', 'The outer layer and the living thing.'),
    w(2, 'Vorwort|Buch|Ouvertüre|Oper|Bühne|Dirigent|Arie|Applaus', 'preface|book|overture|opera|stage|conductor|aria|applause', 'Einleitung und das ganze Werk.', 'An opening and the whole work.'),
    w(3, 'selten|nie|oft|immer|manchmal|häufig|bald|wieder', 'seldom|never|often|always|sometimes|frequently|soon|again', 'Steigerung bis zum Äußersten.', 'Taken to the extreme.'),
    w(3, 'Geiz|Sparsamkeit|Tollkühnheit|Mut|Angst|Vorsicht|Gefahr|Kraft', 'stinginess|thrift|recklessness|courage|fear|caution|danger|strength', 'Übertreibung und die Tugend dahinter.', 'An excess and the virtue behind it.'),
    w(3, 'Chronologie|Zeit|Hierarchie|Rang|Firma|König|Treppe|Familie', 'chronology|time|hierarchy|rank|company|king|staircase|family', 'Ordnung und wonach sie ordnet.', 'An order and what it sorts by.'),
    w(3, 'Symptom|Krankheit|Rauch|Feuer|Asche|Schornstein|Luft|Nebel', 'symptom|illness|smoke|fire|ash|chimney|air|fog', 'Anzeichen und seine Ursache.', 'A sign and its cause.'),
    w(3, 'Landkarte|Gelände|Partitur|Musik|Papier|Dirigent|Bühne|Notenschlüssel', 'map|terrain|score|music|paper|conductor|stage|clef', 'Aufzeichnung und was sie abbildet.', 'A notation and what it represents.'),
    w(3, 'Zweifel|Gewissheit|Unruhe|Gelassenheit|Eile|Lärm|Nervosität|Schlaf', 'doubt|certainty|restlessness|calm|haste|noise|nervousness|sleep', 'Gegenteilige innere Zustände.', 'Opposite states of mind.'),
    w(4, 'Axiom|Beweis|Fundament|Gebäude|Beton|Architekt|Keller|Grundstück', 'axiom|proof|foundation|building|concrete|architect|cellar|plot of land', 'Grundlage und was darauf aufbaut.', 'A basis and what is built on it.'),
    w(4, 'Ellipse|Kreis|Rechteck|Quadrat|Dreieck|Würfel|Linie|Trapez', 'ellipse|circle|rectangle|square|triangle|cube|line|trapezium', 'Allgemeine Form und ihr Sonderfall mit gleichen Maßen.', 'A general shape and its special case with equal measures.'),
    w(4, 'Induktion|Einzelfall|Deduktion|Regel|Irrtum|Zahl|Versuch|Zufall', 'induction|single case|deduction|rule|error|number|attempt|chance', 'Schlussweise und wovon sie ausgeht.', 'A way of reasoning and what it starts from.'),
    w(4, 'notwendig|möglich|alle|einige|keine|jeder|beide|niemand', 'necessary|possible|all|some|none|everyone|both|nobody', 'Starke Aussage und die schwächere, die aus ihr folgt.', 'A strong statement and the weaker one that follows from it.'),
    w(4, 'Katalysator|Reaktion|Vermittler|Einigung|Streit|Partei|Honorar|Gericht', 'catalyst|reaction|mediator|agreement|dispute|party|fee|courtroom', 'Was etwas in Gang bringt, ohne selbst Teil des Ergebnisses zu sein.', 'Something that brings a result about without being part of it.'),
    w(4, 'Halbwertszeit|Zerfall|Verdopplungszeit|Wachstum|Stillstand|Zeitpunkt|Hälfte|Alter', 'half-life|decay|doubling time|growth|standstill|moment|half|age', 'Maß für das Tempo und der gemessene Vorgang.', 'A measure of speed and the process it describes.'),
    w(4, 'Hypothese|Experiment|Anklage|Prozess|Strafe|Richter|Gefängnis|Täter', 'hypothesis|experiment|charge|trial|punishment|judge|prison|offender', 'Behauptung und das Verfahren, das sie prüft.', 'A claim and the procedure that tests it.'),
  ];
})(typeof window === 'undefined' ? globalThis : window);
