/* Public domain poems for the app Gedichte (poems/).
   Only poems whose authors died more than 70 years ago (or traditional rhymes without a known author),
   so the texts are free in Germany, the EU and the USA. Spelling as in common historical editions.
   Fields: id = stable key (favourites are stored by it – never change an id), title, author ('' = traditional),
   life = years of the author, lang = language of the poem ('de' | 'en' | 'ru', used for the voice when reading aloud),
   Russian poems also have tr = { de, en } (title translated), authorEn and authorOrig (name in English spelling and in Cyrillic),
   cats = categories (keys from CATEGORIES in index.html), note = optional remark ('excerpt'),
   text = stanzas separated by an empty line, lines by a line break. */
window.POEMS = [
{
  id: 'knecht-ruprecht', title: 'Knecht Ruprecht', author: 'Theodor Storm', life: '1817–1888', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Von drauß’ vom Walde komm ich her;
Ich muß euch sagen, es weihnachtet sehr!
Allüberall auf den Tannenspitzen
Sah ich goldene Lichtlein sitzen;
Und droben aus dem Himmelsthor
Sah mit großen Augen das Christkind hervor,
Und wie ich so strolcht’ durch den finstern Tann,
Da rief’s mich mit heller Stimme an:
„Knecht Ruprecht“, rief es, „alter Gesell,
Hebe die Beine und spute dich schnell!
Die Kerzen fangen zu brennen an,
Das Himmelsthor ist aufgethan,
Alt’ und Junge sollen nun
Von der Jagd des Lebens einmal ruhn;
Und morgen flieg’ ich hinab zur Erden,
Denn es soll wieder Weihnachten werden!“
Ich sprach: „O lieber Herre Christ,
Meine Reise fast zu Ende ist;
Ich soll nur noch in diese Stadt,
Wo’s eitel gute Kinder hat.“
– „Hast denn das Säcklein auch bei dir?“
Ich sprach: „Das Säcklein das ist hier:
Denn Aepfel, Nuß und Mandelkern
Fressen fromme Kinder gern.“
– „Hast denn die Ruthe auch bei dir?“
Ich sprach: „Die Ruthe, die ist hier:
Doch für die Kinder nur, die schlechten,
Die trifft sie auf den Theil den rechten.“
Christkindlein sprach: „So ist es recht;
So geh mit Gott, mein treuer Knecht!“

Von drauß’ vom Walde komm ich her;
Ich muß euch sagen, es weihnachtet sehr!
Nun sprecht, wie ich’s hierinnen find’!
Sind’s gute Kind’, sind’s böse Kind’?`,
},
{
  id: 'vom-christkind', title: 'Vom Christkind', author: 'Anna Ritter', life: '1865–1921', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Denkt euch, ich habe das Christkind gesehen!
Es kam aus dem Walde, das Mützchen voll Schnee,
mit rotgefrorenem Näschen.
Die kleinen Hände taten ihm weh,
denn es trug einen Sack, der war gar schwer,
schleppte und polterte hinter ihm her.
Was drin war, möchtet ihr wissen?
Ihr Naseweise, ihr Schelmenpack –
denkt ihr, er wäre offen, der Sack?
Zugebunden bis oben hin!
Doch war gewiss etwas Schönes drin!
Es roch so nach Äpfeln und Nüssen!`,
},
{
  id: 'advent-advent', title: 'Advent, Advent', author: '', life: '', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Advent, Advent,
ein Lichtlein brennt.
Erst eins, dann zwei,
dann drei, dann vier,
dann steht das Christkind vor der Tür.`,
},
{
  id: 'lieber-guter-weihnachtsmann', title: 'Lieber, guter Weihnachtsmann', author: '', life: '', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Lieber, guter Weihnachtsmann,
schau mich nicht so böse an,
stecke deine Rute ein,
ich will auch immer artig sein.`,
},
{
  id: 'weihnachten-eichendorff', title: 'Weihnachten', author: 'Joseph von Eichendorff', life: '1788–1857', lang: 'de', cats: ['weihnachten', 'winter'],
  text: `Markt und Straßen stehn verlassen,
Still erleuchtet jedes Haus,
Sinnend geh’ ich durch die Gassen,
Alles sieht so festlich aus.

An den Fenstern haben Frauen
Buntes Spielzeug fromm geschmückt,
Tausend Kindlein stehn und schauen,
Sind so wunderstill beglückt.

Und ich wandre aus den Mauern
Bis hinaus in’s freie Feld,
Hehres Glänzen, heil’ges Schauern!
Wie so weit und still die Welt!

Sterne hoch die Kreise schlingen,
Aus des Schneees Einsamkeit
Steigt’s wie wunderbares Singen –
O du gnadenreiche Zeit!`,
},
{
  id: 'advent-rilke', title: 'Advent', author: 'Rainer Maria Rilke', life: '1875–1926', lang: 'de', cats: ['weihnachten', 'winter', 'natur'],
  text: `Es treibt der Wind im Winterwalde
Die Flockenheerde wie ein Hirt,
Und manche Tanne ahnt, wie balde
Sie fromm und lichterheilig wird;
Und lauscht hinaus. Den weissen Wegen
Streckt sie die Zweige hin – bereit,
Und wehrt dem Wind und wächst entgegen
Der einen Nacht der Herrlichkeit.`,
},
{
  id: 'weihnachtslied-storm', title: 'Weihnachtslied', author: 'Theodor Storm', life: '1817–1888', lang: 'de', cats: ['weihnachten', 'winter'],
  text: `Vom Himmel in die tiefsten Klüfte
Ein milder Stern herniederlacht;
Vom Tannenwalde steigen Düfte
Und hauchen durch die Winterlüfte,
Und kerzenhelle wird die Nacht.

Mir ist das Herz so froh erschrocken,
Das ist die liebe Weihnachtszeit!
Ich höre fernher Kirchenglocken
Mich lieblich heimathlich verlocken
In märchenstille Herrlichkeit.

Ein frommer Zauber hält mich wieder,
Anbetend, staunend muß ich stehn;
Es sinkt auf meine Augenlider
Ein goldner Kindertraum hernieder,
Ich fühl’s, ein Wunder ist geschehn.`,
},
{
  id: 'wunderweisse-naechte', title: 'Es gibt so wunderweiße Nächte', author: 'Rainer Maria Rilke', life: '1875–1926', lang: 'de', cats: ['weihnachten', 'winter', 'abend'],
  text: `Es gibt so wunderweiße Nächte,
drin alle Dinge Silber sind.
Da schimmert mancher Stern so lind,
als ob er fromme Hirten brächte
zu einem neuen Jesuskind.

Weit wie mit dichtem Demantstaube
bestreut, erscheinen Flur und Flut,
und in die Herzen, traumgemut,
steigt ein kapellenloser Glaube,
der leise seine Wunder tut.`,
},
{
  id: 'weihnachtsbaeumlein', title: 'Das Weihnachtsbäumlein', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Es war einmal ein Tännelein,
mit braunen Kuchenherzlein
und Glitzergold und Äpflein fein
und vielen bunten Kerzlein:
Das war am Weihnachtsfest so grün,
als fing es eben an zu blühn.

Doch nach nicht gar zu langer Zeit,
da stand’s im Garten unten,
und seine ganze Herrlichkeit
war, ach, dahingeschwunden.
Die grünen Nadeln war’n verdorrt,
die Herzlein und die Kerzlein fort.

Bis eines Tags der Gärtner kam,
den fror zu Haus im Dunkeln,
und es in seinen Ofen nahm –
hei! tat’s da sprühn und funkeln!
Und flammte heim- und himmelwärts
in hundert Flämmlein an Gottes Herz.`,
},
{
  id: 'weihnachtsbaum-reinick', title: 'Der Weihnachtsbaum', author: 'Robert Reinick', life: '1805–1852', lang: 'de', cats: ['weihnachten', 'kinder', 'winter'],
  text: `Juchheissassa, juchheissassa,
Wir bringen ihn gebracht
Den Christbaum, den Tannenbaum,
Der alles lustig macht! –

Du armer, armer Tannenbaum,
Wie war dir draußen weh! –
Du strecktest deine Arme aus
Und trugst doch nichts als Schnee!

So sag uns doch, du schmucker Baum,
Was wirst du morgen tragen?
Hoho, so darf man Narren wohl,
Doch keinen Christbaum fragen. –

Juchheissassa, juchheissassa!
Wie ist der Schnee so weiß,
Wie grün ist doch der Tannenbaum!
Der weiß schon, was er weiß! – –`,
},
{
  id: 'weihnachtslied-liliencron', title: 'Weihnachtslied', author: 'Detlev von Liliencron', life: '1844–1909', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Seht! der jetzt hier vor euch steht,
Ist ein Engel aus dem Himmel,
Von den Sternen hergeweht,
Ach, ins irdische Gewimmel.

Manches hab ich angeschaut,
Ganz zuletzt die Weihnachtsbäume,
Und darunter aufgebaut
Tausend wachgewordne Träume.

Mit Knecht Ruprecht ging ich viel
Vor den schönen Christkindtagen,
Immer neu war unser Ziel,
Seinen Rucksack half ich tragen.

Unsrer Gaben Fülle lag
Fest verschlossen in Verstecken,
Daß nicht vor dem Jesustag
Naseweischen sie entdecken.

Ein Klein-Lottchen konnt ich sehn,
Mit dem Brüderchen, dem Fritzen,
Suchten emsig auf den Zehn
Schlüsselloch und Thürenritzen.

Kinder, ward der alte Mann
Böse, zeigte schon die Rute!
Doch ich that ihn in den Bann,
Bis ihm wieder lieb zu Mute.

Und nun trägt vom hellen Baum
Jeder seinen Schatz in Händen,
Und er läßt sich selbst im Traum
Die Geschenke nicht entwenden.

Ganz besonders diesmal fand
Märchenbuch ich und Geschichten,
Denn ich kam in jedes Land,
Wo die Menschen alle dichten.

Bleibt ihr artig, kleine Schar,
Wird Knecht Ruprecht an euch denken,
Bringt euch auch im nächsten Jahr
Einen Sack voll von Geschenken.

Und dann steht ihr wie im Traum.
Und noch einmal seht ihr wieder
Kerzenglanz und Tannenbaum
Und hört alte Weihnachtslieder.`,
},
{
  id: 'vorfreude-auf-weihnachten', title: 'Vorfreude auf Weihnachten', author: 'Joachim Ringelnatz', life: '1883–1934', lang: 'de', cats: ['weihnachten'],
  text: `Ein Kind – von einem Schiefertafel-Schwämmchen
Umhüpft – rennt froh durch mein Gemüt.

Bald ist es Weihnacht! – Wenn der Christbaum blüht,
Dann blüht er Flämmchen.
Und Flämmchen heizen. Und die Wärme stimmt
Uns mild. – Es werden Lieder, Düfte fächeln. –

Wer nicht mehr Flämmchen hat, wem nur noch Fünkchen glimmt,
Wird dann doch gütig lächeln.

Wenn wir im Traume eines ewigen Traumes
Alle unfeindlich sind – einmal im Jahr! –
Uns alle Kinder fühlen eines Baumes.

Wie es sein soll, wie’s allen einmal war.`,
},
{
  id: 'weihnachtsbaum-arndt', title: 'Der Weihnachtsbaum', author: 'Ernst Moritz Arndt', life: '1769–1860', lang: 'de', cats: ['weihnachten'],
  text: `Steht er da der Weihnachtsbaum
Wie ein bunter goldner Traum,
Spiegelt Unschuldkinderglück,
All sein Paradies zurück.

Und wir schau’n und denken dann,
Wie uns heut das Heil begann,
Wie das Kindlein Jesus Christ
Heut zur Welt geboren ist;

Wie das Kind von Himmelsart
Lag auf Stroh und Halmen hart,
Wie der Menschheit Hort und Trost
Erdenelend hat erloost.

Also steh’n und schauen wir
Gottes Lust und Gnade hier:
Was uns in dem Kindlein zart
Alles heut geboren ward.

Blüh’ denn, leuchte, goldner Baum,
Erdentraum und Himmelstraum,
Blüh’ und leucht’ in Ewigkeit
Durch die arme Zeitlichkeit!

Sei uns Bild und sei uns Schein,
Daß wir sollen fröhlich sein,
Fröhlich durch den süßen Christ,
Der des Lebens Leuchte ist.

Sei uns Bild und sei uns Schein,
Daß wir sollen tapfer sein
Auf des Lebens Pilgerbahn,
Kämpfend gegen Lug und Wahn.

Sei uns Bild und sei uns Schein,
Daß wir sollen heilig sein,
Rein wie Licht und himmelklar,
Wie das Kindlein Jesus war.`,
},
{
  id: 'morgen-kommt-der-weihnachtsmann', title: 'Morgen kommt der Weihnachtsmann', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['weihnachten', 'kinder'],
  text: `Morgen kommt der Weihnachtsmann,
Kommt mit seinen Gaben.
Trommel, Pfeifen und Gewehr,
Fahn’ und Säbel, und noch mehr,
Ja, ein ganzes Kriegesheer
Möcht’ ich gerne haben!

Bring’ uns, lieber Weihnachtsmann,
Bring’ auch morgen, bringe
Musketier und Grenadier,
Zottelbär und Pantherthier,
Roß und Esel, Schaf und Stier,
Lauter schöne Dinge!

Doch du weißt ja unsern Wunsch,
Kennst ja unsre Herzen.
Kinder, Vater und Mama,
Auch sogar der Großpapa,
Alle, alle sind wir da,
Warten dein mit Schmerzen.`,
},
{
  id: 'fremdes-kind', title: 'Des fremden Kindes heiliger Christ', author: 'Friedrich Rückert', life: '1788–1866', lang: 'de', cats: ['weihnachten', 'kinder', 'ballade'],
  text: `Es läuft ein fremdes Kind
Am Abend vor Weihnachten
Durch eine Stadt geschwind,
Die Lichter zu betrachten,
Die angezündet sind.

Es steht vor jedem Haus
Und sieht die hellen Räume,
Die drinnen schaun heraus,
Die lampenvollen Bäume;
Weh wird’s ihm überaus.

Das Kindlein weint und spricht:
„Ein jedes Kind hat heute
Ein Bäumchen und ein Licht,
Und hat daran seine Freude,
Nur blos ich armes nicht!

An der Geschwister Hand,
Als ich daheim gesessen,
Hat es mir auch gebrannt;
Doch hier bin ich vergessen
In diesem fremden Land.

Läßt mich denn Niemand ein
Und gönnt mir auch ein Fleckchen?
In all’ den Häuserreih’n,
Ist denn für mich kein Eckchen,
Und wär’ es noch so klein?

Läßt mich denn niemand ein?
Ich will ja selbst Nichts haben,
Ich will ja nur am Schein
Der fremden Weihnachtsgaben
Mich laben ganz allein!“

Es klopft an Thür und Thor,
An Fenster und an Laden,
Doch Niemand tritt hervor,
Das Kindlein einzuladen;
Sie haben drin’ kein Ohr.

Ein jeder Vater lenkt
Den Sinn auf seine Kinder;
Die Mutter sie beschenkt,
Denkt sonst nichts mehr noch minder.
An’s Kindlein niemand denkt.

„O lieber, heil’ger Christ!
Nicht Mutter und nicht Vater
Hab ich, wenn du’s nicht bist.
O, sei du mein Berather,
Weil man mich hier vergißt!“

Das Kindlein reibt die Hand,
Sie ist von Frost erstarret;
Es kriecht in sein Gewand
Und in dem Gäßlein harret,
Den Blick hinaus gewandt.

Da kommt mit einem Licht
Durch’s Gäßlein hergewallet,
Im weißen Kleide schlicht,
Ein ander Kind; – wie schallet
Es lieblich, da es spricht:

„Ich bin der heil’ge Christ,
War auch ein Kind vordessen,
Wie du ein Kindlein bist.
Ich will dich nicht vergessen,
Wenn alles dich vergißt;

Ich bin mit meinem Wort
Bei Allen gleichermaßen;
Ich biete meinen Hort
So gut hier auf den Straßen,
Wie in den Zimmern dort.

Ich will dir deinen Baum,
Fremd Kind, hier lassen schimmern
Auf diesem offnen Raum,
So schön, daß die in Zimmern
So schön sein sollen kaum.“

Da deutet mit der Hand
Christkindlein auf zum Himmel,
Und droben leuchtend stand
Ein Baum voll Sterngewimmel
Vielästig ausgespannt.

So fern und doch so nah,
Wie funkelten die Kerzen!
Wie ward dem Kindlein da,
Dem fremden, still zu Herzen,
Das seinen Christbaum sah!

Es ward ihm wie im Traum;
Da langten hergebogen
Englein herab vom Baum
Zum Kindlein, das sie zogen
Hinauf zum lichten Raum.

Das fremde Kindlein ist
Zur Heimat nun gekehret,
Bei seinem heil’gen Christ;
Und was hier wird bescheeret,
Es dorten leicht vergißt.`,
},
{
  id: 'weihnachten-ringelnatz', title: 'Weihnachten', author: 'Joachim Ringelnatz', life: '1883–1934', lang: 'de', cats: ['weihnachten'],
  text: `Liebeläutend zieht durch Kerzenhelle,
Mild, wie Wälderduft, die Weihnachtszeit
Und ein schlichtes Glück streut auf die Schwelle
Schöne Blumen der Vergangenheit.

Hand schmiegt sich an Hand im engen Kreise
Und das alte Lied von Gott und Christ
Bebt durch Seelen und verkündet leise,
Daß die kleinste Welt die größte ist.`,
},
{
  id: 'einsiedlers-heiliger-abend', title: 'Einsiedlers heiliger Abend', author: 'Joachim Ringelnatz', life: '1883–1934', lang: 'de', cats: ['weihnachten', 'lustig'],
  text: `Ich hab’ in den Weihnachtstagen –
Ich weiß auch, warum –
Mir selbst einen Christbaum geschlagen,
Der ist ganz verkrüppelt und krumm.

Ich bohrte ein Loch in die Diele
Und steckte ihn da hinein
Und stellte rings um ihn viele
Flaschen Burgunderwein.

Und zierte, um Baumschmuck und Lichter
Zu sparen, ihn abends noch spät
Mit Löffeln, Gabeln und Trichter
Und anderem blanken Gerät.

Ich kochte zur heiligen Stunde
Mir Erbsensuppe mit Speck
Und gab meinem fröhlichen Hunde
Gulasch und litt seinen Dreck.

Und sang aus burgundernder Kehle
Das Pfannenflickerlied.
Und pries mit bewundernder Seele
Alles das, was ich mied.

Es glimmte petroleumbetrunken
Später der Lampendocht.
Ich saß in Gedanken versunken.
Da hat’s an der Türe gepocht,

Und pochte wieder und wieder.
Es konnte das Christkind sein.
Und klang’s nicht wie Weihnachtslieder?
Ich aber rief nicht: „Herein!“

Ich zog mich aus und ging leise
Zu Bett, ohne Angst, ohne Spott,
Und dankte auf krumme Weise
Lallend dem lieben Gott.`,
},
{
  id: 'weihnachten-thoma', title: 'Weihnachten', author: 'Ludwig Thoma', life: '1867–1921', lang: 'de', cats: ['weihnachten', 'lustig'],
  text: `Christabend.
Knirschender Schnee.
Eisige Blumen
An allen Fenstern.
Wie sitzt es sich wohlig
Im warmen Zimmer
Hinter der dampfenden
Punschterrine,
Lachende Augen um mich herum.
Fröhliche Worte
Und frohe Herzen.
Ei, Kinder, wie ist das behaglich!
Da wird einem warm,
Ruft Erinnerung wach
An die helle, freundliche Jugendzeit.
Und weißt du es noch?
Und wie ’s damals war
In dem alten, traulichen Försterhaus?
Das will ich erzählen.
In der Winternacht,
Die Berge wie riesige Zuckerhüte,
Mit Demanten bestreut,
Und alle die Tannen
Mit Reif bedeckt,
Ein Glitzern und Flimmern
Um Strauch und Baum,
Als hätten die Englein,
Den Herrn zu ehren,
Viel tausend Lichter
Rings aufgesetzt.
Und die Sterne funkeln
So mild und hell.
Drinnen im Haus
Die kleine Schar
Erwartungsfreudig, voll Ungeduld.
Da führt uns die Mutter
Zum Fenster hinan.
In banger Scheu
Blicken die glänzenden Kinderaugen
In das Glitzern und Flimmern,
In die schweigende Nacht.
Und horcht!
Ein Singen und Klingen
Geht durch die Luft,
Christkindlein kommt,
Christkindlein zieht durch den Wald,
Wie klopfen die Herzen!
Wie glühen die Wangen!
Schon ist es da,
Öffnet die Tür,
Und im hellen Schein
Strahlet wieder der Weihnachtsbaum!
Jubelnde Stimmen.
Glückliche Kinder.
Wißt Ihr es noch?
Wißt Ihr, wie ’s damals war?
Stille wird es im Kreise,
Und in jedem erwacht
Mächtig Erinnerung
An die helle,
An die sonnige Jugendzeit.
Alle schweigen. Nur eine spricht,
Nur ein älteres Fräulein spricht.
Seufzend sagt sie, wer so erzählt,
Hat doch eigentlich ein Gemüt,
Und er sollte, sobald es geht,
Sich verheiraten.`,
},
{
  id: 'grossstadt-weihnachten', title: 'Großstadt-Weihnachten', author: 'Kurt Tucholsky', life: '1890–1935', lang: 'de', cats: ['weihnachten', 'lustig'],
  text: `Nun senkt sich wieder auf die heim’schen Fluren
die Weihenacht! die Weihenacht!
Was die Mamas bepackt nach Hause fuhren,
wir kriegens jetzo freundlich dargebracht.

Der Asphalt glitscht. Kann Emil das gebrauchen?
Die Braut kramt schämig in dem Portemonnaie.
Sie schenkt ihm, teils zum Schmuck und teils zum Rauchen,
den Aschenbecher aus Emalch glasé.

Das Christkind kommt! Wir jungen Leute lauschen
auf einen stillen heiligen Grammophon.
Das Christkind kommt und ist bereit zu tauschen
den Schlips, die Puppe und das Lexikohn.

Und sitzt der wackre Bürger bei den Seinen,
voll Karpfen, still im Stuhl, um halber Zehn,
dann ist er mit sich selbst zufrieden und im Reinen:
„Ach ja. so’n Christfest is doch ooch janz scheen!“

Und frohgelaunt spricht er vom ‚Weihnachtswetter‘,
mag es nun regnen oder mag es schnei’n.
Jovial und schmauchend liest er seine Morgenblätter,
die trächtig sind von süßen Plauderei’n.

So trifft denn nur auf eitel Glück hinieden
in dieser Residenz Christkindleins Flug?
Mein Gott, sie mimen eben Weihnachtsfrieden …
„Wir spielen alle. Wer es weiß, ist klug.“`,
},
{
  id: 'visit-from-st-nicholas', title: 'A Visit from St. Nicholas', author: 'Clement Clarke Moore', life: '1779–1863', lang: 'en', cats: ['weihnachten', 'kinder'],
  text: `'Twas the night before Christmas, when all through the house
Not a creature was stirring, not even a mouse;
The stockings were hung by the chimney with care,
In hopes that St. Nicholas soon would be there;

The children were nestled all snug in their beds;
While visions of sugar-plums danced in their heads;
And mamma in her 'kerchief, and I in my cap,
Had just settled our brains for a long winter's nap,

When out on the lawn there arose such a clatter,
I sprang from my bed to see what was the matter.
Away to the window I flew like a flash,
Tore open the shutters and threw up the sash.

The moon on the breast of the new-fallen snow,
Gave a lustre of midday to objects below,
When what to my wondering eyes did appear,
But a miniature sleigh and eight tiny rein-deer,

With a little old driver so lively and quick,
I knew in a moment he must be St. Nick.
More rapid than eagles his coursers they came,
And he whistled, and shouted, and called them by name:

“Now, Dasher! now, Dancer! now Prancer and Vixen!
On, Comet! on, Cupid! on, Donder and Blitzen!
To the top of the porch! to the top of the wall!
Now dash away! dash away! dash away all!”

As leaves that before the wild hurricane fly,
When they meet with an obstacle, mount to the sky;
So up to the house-top the coursers they flew
With the sleigh full of toys, and St. Nicholas too—

And then, in a twinkling, I heard on the roof
The prancing and pawing of each little hoof.
As I drew in my head, and was turning around,
Down the chimney St. Nicholas came with a bound.

He was dressed all in fur, from his head to his foot,
And his clothes were all tarnished with ashes and soot;
A bundle of toys he had flung on his back,
And he looked like a peddler just opening his pack.

His eyes—how they twinkled! his dimples, how merry!
His cheeks were like roses, his nose like a cherry!
His droll little mouth was drawn up like a bow,
And the beard on his chin was as white as the snow;

The stump of a pipe he held tight in his teeth,
And the smoke, it encircled his head like a wreath;
He had a broad face and a little round belly
That shook when he laughed, like a bowl full of jelly.

He was chubby and plump, a right jolly old elf,
And I laughed when I saw him, in spite of myself;
A wink of his eye and a twist of his head
Soon gave me to know I had nothing to dread;

He spoke not a word, but went straight to his work,
And filled all the stockings; then turned with a jerk,
And laying his finger aside of his nose,
And giving a nod, up the chimney he rose;

He sprang to his sleigh, to his team gave a whistle,
And away they all flew like the down of a thistle.
But I heard him exclaim, ere he drove out of sight—
“Happy Christmas to all, and to all a good night!”`,
},
{
  id: 'drei-spatzen', title: 'Die drei Spatzen', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['winter', 'tiere', 'kinder', 'lustig'],
  text: `In einem leeren Haselstrauch
da sitzen drei Spatzen, Bauch an Bauch.

Der Erich rechts und links der Franz
und mittendrin der freche Hans.

Sie haben die Augen zu, ganz zu,
und obendrüber da schneit es, hu!

Sie rücken zusammen dicht an dicht.
So warm wie der Hans hat's niemand nicht.

Sie hör'n alle drei ihrer Herzlein Gepoch.
Und wenn sie nicht weg sind, so sitzen sie noch.`,
},
{
  id: 'er-ists', title: 'Er ist’s', author: 'Eduard Mörike', life: '1804–1875', lang: 'de', cats: ['fruehling', 'natur'],
  text: `Frühling läßt sein blaues Band
Wieder flattern durch die Lüfte;
Süße, wohlbekannte Düfte
Streifen ahnungsvoll das Land.
Veilchen träumen schon,
Wollen balde kommen.
– Horch, von fern ein leiser Harfenton!
Frühling, ja du bist's!
Dich hab ich vernommen!`,
},
{
  id: 'leise-zieht', title: 'Leise zieht durch mein Gemüt', author: 'Heinrich Heine', life: '1797–1856', lang: 'de', cats: ['fruehling'],
  text: `Leise zieht durch mein Gemüt
Liebliches Geläute.
Klinge, kleines Frühlingslied,
Kling hinaus ins Weite.

Kling hinaus, bis an das Haus,
Wo die Blumen sprießen.
Wenn du eine Rose schaust,
Sag, ich laß sie grüßen.`,
},
{
  id: 'fruehlingsglaube', title: 'Frühlingsglaube', author: 'Ludwig Uhland', life: '1787–1862', lang: 'de', cats: ['fruehling', 'natur'],
  text: `Die linden Lüfte sind erwacht,
Sie säuseln und weben Tag und Nacht,
Sie schaffen an allen Enden.
O frischer Duft, o neuer Klang!
Nun, armes Herze, sei nicht bang!
Nun muß sich alles, alles wenden.

Die Welt wird schöner mit jedem Tag,
Man weiß nicht, was noch werden mag,
Das Blühen will nicht enden.
Es blüht das fernste, tiefste Tal:
Nun, armes Herz, vergiß der Qual!
Nun muß sich alles, alles wenden.`,
},
{
  id: 'winter-ade', title: 'Winter, ade!', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['fruehling', 'winter', 'kinder'],
  text: `Winter, ade!
Scheiden thut weh.
Aber dein Scheiden macht,
Daß jetzt mein Herze lacht.
Winter, ade!
Scheiden thut weh.

Winter, ade!
Scheiden thut weh.
Gerne vergess’ ich dein,
Kannst immer ferne sein.
Winter, ade!
Scheiden thut weh.

Winter, ade!
Scheiden thut weh.
Gehst du nicht bald nach Haus,
Lacht dich der Kuckuck aus.
Winter, ade!
Scheiden thut weh.`,
},
{
  id: 'alle-voegel', title: 'Alle Vögel sind schon da', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['fruehling', 'tiere', 'kinder'],
  text: `Alle Vögel sind schon da,
Alle Vögel, alle!
Welch ein Singen, Musicir’n,
Pfeifen, Zwitschern, Tirelir’n,
Frühling will nun einmarschir’n,
Kommt mit Sang und Schalle.

Wie sie alle lustig sind,
Flink und froh sich regen!
Amsel, Droßel, Fink und Staar,
Und die ganze Vogelschaar
Wünschet uns ein frohes Jahr,
Lauter Heil und Segen.

Was sie uns verkündet nun,
Nehmen wir zu Herzen:
Wir auch wollen lustig sein,
Lustig wie die Vögelein,
Hier und dort, feldaus, feldein
Singen, springen, scherzen!`,
},
{
  id: 'maedchen-aus-der-fremde', title: 'Das Mädchen aus der Fremde', author: 'Friedrich Schiller', life: '1759–1805', lang: 'de', cats: ['fruehling'],
  text: `In einem Thal bey armen Hirten
Erschien mit jedem jungen Jahr,
Sobald die ersten Lerchen schwirrten,
Ein Mädchen, schön und wunderbar.

Sie war nicht in dem Thal gebohren,
Man wußte nicht, woher sie kam,
Und schnell war ihre Spur verloren,
Sobald das Mädchen Abschied nahm.

Beseligend war ihre Nähe
Und alle Herzen wurden weit,
Doch eine Würde, eine Höhe
Entfernte die Vertraulichkeit.

Sie brachte Blumen mit und Früchte,
Gereift auf einer andern Flur,
In einem andern Sonnenlichte,
In einer glücklichern Natur.

Und theilte jedem eine Gabe,
Dem Früchte, jenem Blumen aus,
Der Jüngling und der Greis am Stabe,
Ein jeder gieng beschenkt nach Haus.

Willkommen waren alle Gäste,
Doch nahte sich ein liebend Paar,
Dem reichte sie der Gaben beste,
Der Blumen allerschönste dar.`,
},
{
  id: 'osterspaziergang', title: 'Osterspaziergang', author: 'Johann Wolfgang von Goethe', life: '1749–1832', lang: 'de', cats: ['ostern', 'fruehling'], note: 'excerpt',
  text: `Vom Eise befreit sind Strom und Bäche
Durch des Frühlings holden, belebenden Blick;
Im Tale grünet Hoffnungsglück;
Der alte Winter, in seiner Schwäche,
Zog sich in rauhe Berge zurück.
Von dort her sendet er, fliehend, nur
Ohnmächtige Schauer körnigen Eises
In Streifen über die grünende Flur;
Aber die Sonne duldet kein Weißes,
Überall regt sich Bildung und Streben,
Alles will sie mit Farben beleben;
Doch an Blumen fehlt's im Revier,
Sie nimmt geputzte Menschen dafür.

Kehre dich um, von diesen Höhen
Nach der Stadt zurückzusehen.
Aus dem hohlen finstern Tor
Dringt ein buntes Gewimmel hervor.
Jeder sonnt sich heute so gern.
Sie feiern die Auferstehung des Herrn,
Denn sie sind selber auferstanden,
Aus niedriger Häuser dumpfen Gemächern,
Aus Handwerks- und Gewerbesbanden,
Aus dem Druck von Giebeln und Dächern,
Aus der Straßen quetschender Enge,
Aus der Kirchen ehrwürdiger Nacht
Sind sie alle ans Licht gebracht.

Sieh nur, sieh! wie behend sich die Menge
Durch die Gärten und Felder zerschlägt,
Wie der Fluß, in Breit' und Länge,
So manchen lustigen Nachen bewegt,
Und bis zum Sinken überladen
Entfernt sich dieser letzte Kahn.
Selbst von des Berges fernen Pfaden
Blinken uns farbige Kleider an.
Ich höre schon des Dorfs Getümmel,
Hier ist des Volkes wahrer Himmel,
Zufrieden jauchzet groß und klein:
Hier bin ich Mensch, hier darf ich's sein!`,
},
{
  id: 'gefunden', title: 'Gefunden', author: 'Johann Wolfgang von Goethe', life: '1749–1832', lang: 'de', cats: ['sommer', 'natur', 'kinder'],
  text: `Ich ging im Walde
So für mich hin,
Und nichts zu suchen,
Das war mein Sinn.

Im Schatten sah ich
Ein Blümchen stehn,
Wie Sterne leuchtend,
Wie Äuglein schön.

Ich wollt es brechen,
Da sagt' es fein:
Soll ich zum Welken
Gebrochen sein?

Ich grub's mit allen
Den Würzlein aus,
Zum Garten trug ich's
Am hübschen Haus.

Und pflanzt' es wieder
Am stillen Ort;
Nun zweigt es immer
Und blüht so fort.`,
},
{
  id: 'summ-summ-summ', title: 'Summ, summ, summ!', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['sommer', 'tiere', 'kinder'],
  text: `Summ summ summ!
Bienchen summ’ herum!
ei! wir thun dir nichts zu Leide,
flieg’ nun aus in Wald und Heide!
Summ summ summ!
Bienchen summ’ herum!

Summ summ summ!
Bienchen summ’ herum!
such’ in Blumen, such’ in Blümchen
dir ein Tröpfchen, dir ein Krümchen!
Summ summ summ!
Bienchen summ’ herum!

Summ summ summ!
Bienchen summ’ herum!
kehre heim mit reicher Habe,
bau’ uns manche volle Wabe!
Summ summ summ!
Bienchen summ’ herum!

Summ summ summ!
Bienchen summ’ herum!
bei den heilig Christ-Geschenken
wollen wir auch dein gedenken –
Summ summ summ!
Bienchen summ’ herum!

Summ summ summ!
Bienchen summ’ herum!
wenn wir mit dem Wachsstock suchen
Pfeffernüss’ und Honigkuchen.
Summ summ summ!
Bienchen summ’ herum!`,
},
{
  id: 'juli', title: 'Juli', author: 'Theodor Storm', life: '1817–1888', lang: 'de', cats: ['sommer', 'natur'],
  text: `Klingt im Wind ein Wiegenlied,
Sonne warm herniedersieht,
Seine Ähren senkt das Korn,
Rote Beere schwillt am Dorn,
Schwer von Segen ist die Flur –
Junge Frau, was sinnst du nur?`,
},
{
  id: 'herbsttag', title: 'Herbsttag', author: 'Rainer Maria Rilke', life: '1875–1926', lang: 'de', cats: ['herbst'],
  text: `Herr: es ist Zeit. Der Sommer war sehr groß.
Leg deinen Schatten auf die Sonnenuhren,
und auf den Fluren laß die Winde los.

Befiehl den letzten Früchten voll zu sein;
gib ihnen noch zwei südlichere Tage,
dränge sie zur Vollendung hin und jage
die letzte Süße in den schweren Wein.

Wer jetzt kein Haus hat, baut sich keines mehr.
Wer jetzt allein ist, wird es lange bleiben,
wird wachen, lesen, lange Briefe schreiben
und wird in den Alleen hin und her
unruhig wandern, wenn die Blätter treiben.`,
},
{
  id: 'ribbeck', title: 'Herr von Ribbeck auf Ribbeck im Havelland', author: 'Theodor Fontane', life: '1819–1898', lang: 'de', cats: ['herbst', 'ballade', 'kinder'],
  text: `Herr von Ribbeck auf Ribbeck im Havelland,
Ein Birnbaum in seinem Garten stand,
Und kam die goldene Herbsteszeit
Und die Birnen leuchteten weit und breit,
Da stopfte, wenn's Mittag vom Turme scholl,
Der von Ribbeck sich beide Taschen voll,
Und kam in Pantinen ein Junge daher,
So rief er: „Junge, wiste 'ne Beer?“
Und kam ein Mädel, so rief er: „Lütt Dirn,
Kumm man röwer, ick hebb 'ne Birn.“

So ging es viel Jahre, bis lobesam
Der von Ribbeck auf Ribbeck zu sterben kam.
Er fühlte sein Ende. 's war Herbsteszeit,
Wieder lachten die Birnen weit und breit,
Da sagte von Ribbeck: „Ich scheide nun ab.
Legt mir eine Birne mit ins Grab.“
Und drei Tage drauf, aus dem Doppeldachhaus,
Trugen von Ribbeck sie hinaus,
Alle Bauern und Büdner mit Feiergesicht
Sangen „Jesus meine Zuversicht“,
Und die Kinder klagten, das Herze schwer:
„He is dod nu. Wer giwt uns nu 'ne Beer?“

So klagten die Kinder. Das war nicht recht –
Ach, sie kannten den alten Ribbeck schlecht;
Der neue freilich, der knausert und spart,
Hält Park und Birnbaum strenge verwahrt.
Aber der alte, vorahnend schon
Und voll Mißtraun gegen den eigenen Sohn,
Der wußte genau, was damals er tat,
Als um eine Birn' ins Grab er bat,
Und im dritten Jahr aus dem stillen Haus
Ein Birnbaumsprößling sproßt heraus.

Und die Jahre gehen wohl auf und ab,
Längst wölbt sich ein Birnbaum über dem Grab,
Und in der goldenen Herbsteszeit
Leuchtet's wieder weit und breit.
Und kommt ein Jung' übern Kirchhof her,
So flüstert's im Baume: „Wiste 'ne Beer?“
Und kommt ein Mädel, so flüstert's: „Lütt Dirn,
Kumm man röwer, ick gew' di 'ne Birn.“

So spendet Segen noch immer die Hand
Des von Ribbeck auf Ribbeck im Havelland.`,
},
{
  id: 'herbstbild', title: 'Herbstbild', author: 'Friedrich Hebbel', life: '1813–1863', lang: 'de', cats: ['herbst', 'natur'],
  text: `Dies ist ein Herbsttag, wie ich keinen sah!
Die Luft ist still, als atmete man kaum,
Und dennoch fallen raschelnd, fern und nah,
Die schönsten Früchte ab von jedem Baum.

O stört sie nicht, die Feier der Natur!
Dies ist die Lese, die sie selber hält,
Denn heute löst sich von den Zweigen nur,
Was vor dem milden Strahl der Sonne fällt.`,
},
{
  id: 'septembermorgen', title: 'Septembermorgen', author: 'Eduard Mörike', life: '1804–1875', lang: 'de', cats: ['herbst', 'natur'],
  text: `Im Nebel ruhet noch die Welt,
Noch träumen Wald und Wiesen:
Bald siehst du, wenn der Schleier fällt,
Den blauen Himmel unverstellt,
Herbstkräftig die gedämpfte Welt
In warmem Golde fließen.`,
},
{
  id: 'maennlein-im-walde', title: 'Ein Männlein steht im Walde', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['herbst', 'natur', 'kinder'],
  text: `Ein Männlein steht im Walde
Ganz still und stumm,
Es hat von lauter Purpur
Ein Mäntlein um.
Sagt, wer mag das Männlein sein,
Das da steht im Wald’ allein
Mit dem purpurrothen Mäntelein?

Das Männlein steht im Walde
Auf Einem Bein
Und hat auf seinem Haupte
Schwarz Käpplein klein.
Sagt, wer mag das Männlein sein,
Das da steht im Wald’ allein
Mit dem kleinen schwarzen Käppelein?

Das Männlein dort auf Einem Bein,
Mit seinem rothen Mäntelein
Und seinem schwarzen Käppelein,
Kann nur die Hagebutte sein!`,
},
{
  id: 'abendlied', title: 'Abendlied', author: 'Matthias Claudius', life: '1740–1815', lang: 'de', cats: ['abend', 'kinder'],
  text: `Der Mond ist aufgegangen,
Die goldnen Sternlein prangen
Am Himmel hell und klar;
Der Wald steht schwarz und schweiget,
Und aus den Wiesen steiget
Der weiße Nebel wunderbar.

Wie ist die Welt so stille,
Und in der Dämmrung Hülle
So traulich und so hold!
Als eine stille Kammer,
Wo ihr des Tages Jammer
Verschlafen und vergessen sollt.

Seht ihr den Mond dort stehen?
Er ist nur halb zu sehen,
Und ist doch rund und schön!
So sind wohl manche Sachen,
Die wir getrost belachen,
Weil unsre Augen sie nicht sehn.

Wir stolze Menschenkinder
Sind eitel arme Sünder
Und wissen gar nicht viel;
Wir spinnen Luftgespinste
Und suchen viele Künste
Und kommen weiter von dem Ziel.

Gott, laß uns dein Heil schauen,
Auf nichts Vergänglichs trauen,
Nicht Eitelkeit uns freun!
Laß uns einfältig werden
Und vor dir hier auf Erden
Wie Kinder fromm und fröhlich sein!

Wollst endlich sonder Grämen
Aus dieser Welt uns nehmen
Durch einen sanften Tod!
Und, wenn du uns genommen,
Laß uns in Himmel kommen,
Du unser Herr und unser Gott!

So legt euch denn, ihr Brüder,
In Gottes Namen nieder;
Kalt ist der Abendhauch.
Verschon uns, Gott! mit Strafen,
Und laß uns ruhig schlafen!
Und unsern kranken Nachbar auch!`,
},
{
  id: 'mondnacht', title: 'Mondnacht', author: 'Joseph von Eichendorff', life: '1788–1857', lang: 'de', cats: ['abend', 'natur'],
  text: `Es war, als hätt' der Himmel
Die Erde still geküßt,
Daß sie im Blütenschimmer
Von ihm nun träumen müßt'.

Die Luft ging durch die Felder,
Die Ähren wogten sacht,
Es rauschten leis die Wälder,
So sternklar war die Nacht.

Und meine Seele spannte
Weit ihre Flügel aus,
Flog durch die stillen Lande,
Als flöge sie nach Haus.`,
},
{
  id: 'wandrers-nachtlied', title: 'Wandrers Nachtlied', author: 'Johann Wolfgang von Goethe', life: '1749–1832', lang: 'de', cats: ['abend', 'natur'],
  text: `Über allen Gipfeln
Ist Ruh,
In allen Wipfeln
Spürest du
Kaum einen Hauch;
Die Vögelein schweigen im Walde.
Warte nur, balde
Ruhest du auch.`,
},
{
  id: 'erlkoenig', title: 'Erlkönig', author: 'Johann Wolfgang von Goethe', life: '1749–1832', lang: 'de', cats: ['ballade', 'abend'],
  text: `Wer reitet so spät durch Nacht und Wind?
Es ist der Vater mit seinem Kind;
Er hat den Knaben wohl in dem Arm,
Er faßt ihn sicher, er hält ihn warm.

Mein Sohn, was birgst du so bang dein Gesicht? –
Siehst, Vater, du den Erlkönig nicht?
Den Erlenkönig mit Kron und Schweif? –
Mein Sohn, es ist ein Nebelstreif. –

„Du liebes Kind, komm, geh mit mir!
Gar schöne Spiele spiel ich mit dir;
Manch bunte Blumen sind an dem Strand,
Meine Mutter hat manch gülden Gewand.“

Mein Vater, mein Vater, und hörest du nicht,
Was Erlenkönig mir leise verspricht? –
Sei ruhig, bleibe ruhig, mein Kind;
In dürren Blättern säuselt der Wind. –

„Willst, feiner Knabe, du mit mir gehn?
Meine Töchter sollen dich warten schön;
Meine Töchter führen den nächtlichen Reihn,
Und wiegen und tanzen und singen dich ein.“

Mein Vater, mein Vater, und siehst du nicht dort
Erlkönigs Töchter am düstern Ort? –
Mein Sohn, mein Sohn, ich seh es genau:
Es scheinen die alten Weiden so grau. –

„Ich liebe dich, mich reizt deine schöne Gestalt;
Und bist du nicht willig, so brauch ich Gewalt.“
Mein Vater, mein Vater, jetzt faßt er mich an!
Erlkönig hat mir ein Leids getan! –

Dem Vater grauset's, er reitet geschwind,
Er hält in Armen das ächzende Kind,
Erreicht den Hof mit Müh und Not;
In seinen Armen das Kind war tot.`,
},
{
  id: 'zauberlehrling', title: 'Der Zauberlehrling', author: 'Johann Wolfgang von Goethe', life: '1749–1832', lang: 'de', cats: ['ballade', 'kinder'],
  text: `Hat der alte Hexenmeister
Sich doch einmal wegbegeben!
Und nun sollen seine Geister
Auch nach meinem Willen leben.
Seine Wort' und Werke
Merkt' ich, und den Brauch,
Und mit Geistesstärke
Tu' ich Wunder auch.

Walle! walle
Manche Strecke,
Daß, zum Zwecke,
Wasser fließe,
Und mit reichem vollem Schwalle
Zu dem Bade sich ergieße.

Und nun komm, du alter Besen!
Nimm die schlechten Lumpenhüllen;
Bist schon lange Knecht gewesen;
Nun erfülle meinen Willen!
Auf zwei Beinen stehe,
Oben sei ein Kopf,
Eile nun und gehe
Mit dem Wassertopf!

Walle! walle
Manche Strecke,
Daß, zum Zwecke,
Wasser fließe,
Und mit reichem vollem Schwalle
Zu dem Bade sich ergieße.

Seht, er läuft zum Ufer nieder;
Wahrlich! ist schon an dem Flusse,
Und mit Blitzesschnelle wieder
Ist er hier mit raschem Gusse.
Schon zum zweitenmale!
Wie das Becken schwillt!
Wie sich jede Schale
Voll mit Wasser füllt!

Stehe! stehe!
Denn wir haben
Deiner Gaben
Vollgemessen! –
Ach, ich merk' es! Wehe! wehe!
Hab' ich doch das Wort vergessen!

Ach das Wort, worauf am Ende
Er das wird, was er gewesen.
Ach, er läuft und bringt behende!
Wärst du doch der alte Besen!
Immer neue Güsse
Bringt er schnell herein,
Ach! und hundert Flüsse
Stürzen auf mich ein.

Nein, nicht länger
Kann ich's lassen;
Will ihn fassen.
Das ist Tücke!
Ach! nun wird mir immer bänger!
Welche Miene! welche Blicke!

O, du Ausgeburt der Hölle!
Soll das ganze Haus ersaufen?
Seh' ich über jede Schwelle
Doch schon Wasserströme laufen.
Ein verruchter Besen,
Der nicht hören will!
Stock, der du gewesen,
Steh doch wieder still!

Willst's am Ende
Gar nicht lassen?
Will dich fassen,
Will dich halten,
Und das alte Holz behende
Mit dem scharfen Beile spalten.

Seht, da kommt er schleppend wieder!
Wie ich mich nun auf dich werfe,
Gleich, o Kobold, liegst du nieder;
Krachend trifft die glatte Schärfe.
Wahrlich! brav getroffen!
Seht, er ist entzwei!
Und nun kann ich hoffen,
Und ich atme frei!

Wehe! wehe!
Beide Teile
Stehn in Eile
Schon als Knechte
Völlig fertig in die Höhe!
Helft mir, ach! ihr hohen Mächte!

Und sie laufen! Naß und nässer
Wird's im Saal und auf den Stufen.
Welch entsetzliches Gewässer!
Herr und Meister! hör' mich rufen! –
Ach da kommt der Meister!
Herr, die Not ist groß!
Die ich rief, die Geister,
Werd' ich nun nicht los.

„In die Ecke,
Besen! Besen!
Seid's gewesen.
Denn als Geister
Ruft euch nur, zu seinem Zwecke,
Erst hervor der alte Meister.“`,
},
{
  id: 'heinzelmaennchen', title: 'Die Heinzelmännchen zu Köln', author: 'August Kopisch', life: '1799–1853', lang: 'de', cats: ['ballade', 'lustig', 'kinder'],
  text: `Wie war zu Köln es doch vordem,
Mit Heinzelmännchen so bequem!
Denn, war man faul: … man legte sich
Hin auf die Bank und pflegte sich:
Da kamen bei Nacht,
Ehe man's gedacht,
Die Männlein und schwärmten
Und klappten und lärmten
Und rupften
Und zupften
Und hüpften und trabten
Und putzten und schabten …
Und eh ein Faulpelz noch erwacht, …
War all sein Tagewerk … bereits gemacht!

Die Zimmerleute streckten sich
Hin auf die Spän' und reckten sich;
Indessen kam die Geisterschar
Und sah was da zu zimmern war:
Nahm Meißel und Beil
Und die Säg' in Eil:
Sie sägten und stachen
Und hieben und brachen,
Berappten
Und kappten,
Visierten wie Falken
Und setzten die Balken …
Eh sich's der Zimmermann versah …
Klapp, stand das ganze Haus … schon fertig da!

Beim Bäckermeister war nicht Not,
Die Heinzelmännchen backten Brot.
Die faulen Burschen legten sich,
Die Heinzelmännchen regten sich –
Und ächzten daher
Mit den Säcken schwer!
Und kneteten tüchtig
Und wogen es richtig
Und hoben
Und schoben
Und fegten und backten
Und klopften und hackten.
Die Burschen schnarchten noch im Chor:
Da rückte schon das Brot, … das neue, vor!

Beim Fleischer ging es just so zu:
Gesell und Bursche lag in Ruh.
Indessen kamen die Männlein her
Und hackten das Schwein die Kreuz und Quer.
Das ging so geschwind,
Wie die Mühl' im Wind:
Die klappten mit Beilen,
Die schnitzten an Speilen,
Die spülten,
Die wühlten
Und mengten und mischten
Und stopften und wischten.
Tat der Gesell die Augen auf:
Wapp! hing die Wurst da schon im Ausverkauf!

Beim Schenken war es so: es trank
Der Küfer bis er niedersank,
Am hohlen Fasse schlief er ein,
Die Männlein sorgten um den Wein
Und schwefelten fein
Alle Fässer ein.
Und rollten und hoben
Mit Winden und Kloben,
Und schwenkten
Und senkten
Und gossen und panschten
Und mengten und manschten.
Und eh der Küfer noch erwacht:
War schon der Wein geschönt und fein gemacht!

Einst hatt' ein Schneider große Pein:
Der Staatsrock sollte fertig sein;
Warf hin das Zeug und legte sich
Hin auf das Ohr und pflegte sich.
Da schlüpften sie frisch
In den Schneidertisch;
Und schnitten und rückten
Und nähten und stickten,
Und faßten
Und paßten
Und strichen und guckten
Und zupften und ruckten,
Und eh mein Schneiderlein erwacht:
War Bürgermeisters Rock bereits gemacht!

Neugierig war des Schneiders Weib,
Und macht sich diesen Zeitvertreib:
Streut Erbsen hin die andre Nacht,
Die Heinzelmännchen kommen sacht;
Eins fähret nun aus,
Schlägt hin im Haus,
Die gleiten von Stufen
Und plumpen in Kufen,
Die fallen
Mit Schallen,
Die lärmen und schreien
Und vermaledeien!
Sie springt hinunter auf den Schall
Mit Licht: husch, husch, husch, husch! – verschwinden all!

O weh, nun sind sie alle fort
Und keines ist mehr hier am Ort!
Man kann nicht mehr wie sonsten ruh'n,
Man muß nun Alles selber tun!
Ein Jeder muß fein
Selbst fleißig sein,
Und kratzen und schaben
Und rennen und traben
Und schniegeln
Und biegeln
Und klopfen und hacken
Und kochen und backen.
Ach, daß es noch wie damals wär!
Doch kommt die schöne Zeit nicht wieder her!`,
},
{
  id: 'knabe-im-moor', title: 'Der Knabe im Moor', author: 'Annette von Droste-Hülshoff', life: '1797–1848', lang: 'de', cats: ['ballade', 'natur'],
  text: `O, schaurig ist's, übers Moor zu gehn,
Wenn es wimmelt vom Heiderauche,
Sich wie Phantome die Dünste drehn
Und die Ranke häkelt am Strauche,
Unter jedem Tritte ein Quellchen springt,
Wenn aus der Spalte es zischt und singt –
O, schaurig ist's, übers Moor zu gehn,
Wenn das Röhricht knistert im Hauche!

Fest hält die Fibel das zitternde Kind
Und rennt, als ob man es jage;
Hohl über die Fläche sauset der Wind –
Was raschelt drüben am Hage?
Das ist der gespenstige Gräberknecht,
Der dem Meister die besten Torfe verzecht;
Hu, hu, es bricht wie ein irres Rind!
Hinducket das Knäblein zage.

Vom Ufer starret Gestumpf hervor,
Unheimlich nicket die Föhre,
Der Knabe rennt, gespannt das Ohr,
Durch Riesenhalme wie Speere;
Und wie es rieselt und knittert darin!
Das ist die unselige Spinnerin,
Das ist die gebannte Spinnlenor',
Die den Haspel dreht im Geröhre!

Voran, voran, nur immer im Lauf,
Voran, als woll' es ihn holen;
Vor seinem Fuße brodelt es auf,
Es pfeift ihm unter den Sohlen
Wie eine gespenstige Melodei;
Das ist der Geigenmann ungetreu,
Das ist der diebische Fiedler Knauf,
Der den Hochzeitheller gestohlen!

Da birst das Moor, ein Seufzer geht
Hervor aus der klaffenden Höhle;
Weh, weh, da ruft die verdammte Margret:
„Ho, ho, meine arme Seele!“
Der Knabe springt wie ein wundes Reh,
Wär' nicht Schutzengel in seiner Näh',
Seine bleichenden Knöchelchen fände spät
Ein Gräber im Moorgeschwehle.

Da mählich gründet der Boden sich,
Und drüben, neben der Weide,
Die Lampe flimmert so heimatlich,
Der Knabe steht an der Scheide.
Tief atmet er auf, zum Moor zurück
Noch immer wirft er den scheuen Blick:
Ja, im Geröhre war's fürchterlich,
O, schaurig war's in der Heide!`,
},
{
  id: 'john-maynard', title: 'John Maynard', author: 'Theodor Fontane', life: '1819–1898', lang: 'de', cats: ['ballade'],
  text: `John Maynard!

„Wer ist John Maynard?“

„John Maynard war unser Steuermann,
Aushielt er bis er das Ufer gewann,
Er hat uns gerettet, er trägt die Kron',
Er starb für uns, unsre Liebe sein Lohn.
John Maynard.“

Die „Schwalbe“ fliegt über den Erie-See,
Gischt schäumt um den Bug wie Flocken von Schnee,
Von Detroit fliegt sie nach Buffalo –
Die Herzen aber sind frei und froh,
Und die Passagiere, mit Kindern und Frau'n
Im Dämmerlicht schon das Ufer schau'n
Und plaudernd an John Maynard heran
Tritt alles: „Wie weit noch, Steuermann?“
Der schaut nach vorn und schaut in die Rund':
„Noch dreißig Minuten … Halbe Stund'.“

Alle Herzen sind froh, alle Herzen sind frei –
Da klingt's aus dem Schiffsraum her wie Schrei,
„Feuer“ war es, was da klang,
Ein Qualm aus Kajütt' und Luke drang,
Ein Qualm, dann Flammen lichterloh,
Und noch zwanzig Minuten bis Buffalo.

Und die Passagiere, buntgemengt,
Am Bugspriet stehn sie zusammengedrängt,
Am Bugspriet vorn ist noch Luft und Licht,
Am Steuer aber lagert sich's dicht,
Und ein Jammern wird laut: „Wo sind wir? wo?“
Und noch fünfzehn Minuten bis Buffalo.

Der Zugwind wächst, doch die Qualmwolke steht,
Der Kapitän nach dem Steuer späht,
Er sieht nicht mehr seinen Steuermann,
Aber durchs Sprachrohr fragt er an:
„Noch da, John Maynard?“
„Ja, Herr. Ich bin.“
„Auf den Strand. In die Brandung.“
„Ich halte drauf hin.“
Und das Schiffsvolk jubelt: „Halt aus. Halloh.“
Und noch zehn Minuten bis Buffalo.

„Noch da, John Maynard?“ Und Antwort schallt's
Mit ersterbender Stimme: „Ja, Herr, ich halt's.“
Und in die Brandung, was Klippe was Stein,
Jagt er die „Schwalbe“ mitten hinein,
Soll Rettung kommen, so kommt sie nur so.
Rettung: der Strand von Buffalo.

Das Schiff geborsten. Das Feuer verschweelt.
Gerettet alle. Nur Einer fehlt!

Alle Glocken gehn; ihre Töne schwell'n
Himmelan aus Kirchen und Kapell'n,
Ein Klingen und Läuten, sonst schweigt die Stadt,
Ein Dienst nur, den sie heute hat:
Zehntausend folgen oder mehr
Und kein Aug' im Zuge, das tränenleer.

Sie lassen den Sarg in Blumen hinab,
Mit Blumen schließen sie das Grab,
Und mit goldner Schrift in den Marmorstein
Schreibt die Stadt ihren Dankspruch ein:
„Hier ruht John Maynard. In Qualm und Brand,
Hielt er das Steuer fest in der Hand,
Er hat uns gerettet, er trägt die Kron',
Er starb für uns, unsre Liebe sein Lohn.
John Maynard.“`,
},
{
  id: 'loreley', title: 'Die Loreley', author: 'Heinrich Heine', life: '1797–1856', lang: 'de', cats: ['ballade'],
  text: `Ich weiß nicht, was soll es bedeuten,
Daß ich so traurig bin;
Ein Märchen aus alten Zeiten,
Das kommt mir nicht aus dem Sinn.

Die Luft ist kühl und es dunkelt,
Und ruhig fließt der Rhein;
Der Gipfel des Berges funkelt
Im Abendsonnenschein.

Die schönste Jungfrau sitzet
Dort oben wunderbar,
Ihr goldnes Geschmeide blitzet,
Sie kämmt ihr goldenes Haar.

Sie kämmt es mit goldenem Kamme
Und singt ein Lied dabei;
Das hat eine wundersame,
Gewaltige Melodei.

Den Schiffer im kleinen Schiffe
Ergreift es mit wildem Weh;
Er schaut nicht die Felsenriffe,
Er schaut nur hinauf in die Höh'.

Ich glaube, die Wellen verschlingen
Am Ende Schiffer und Kahn;
Und das hat mit ihrem Singen
Die Loreley getan.`,
},
{
  id: 'handschuh', title: 'Der Handschuh', author: 'Friedrich Schiller', life: '1759–1805', lang: 'de', cats: ['ballade', 'tiere'],
  text: `Vor seinem Löwengarten,
Das Kampfspiel zu erwarten,
Saß König Franz,
Und um ihn die Großen der Krone,
Und rings auf hohem Balkone
Die Damen in schönem Kranz.

Und wie er winkt mit dem Finger,
Auf thut sich der weite Zwinger,
Und hinein mit bedächtigem Schritt
Ein Löwe tritt
Und sieht sich stumm
Rings um,
Mit langem Gähnen,
Und schüttelt die Mähnen
Und streckt die Glieder
Und legt sich nieder.

Und der König winkt wieder,
Da öffnet sich behend
Ein zweites Thor,
Daraus rennt
Mit wildem Sprunge
Ein Tiger hervor.
Wie der den Löwen erschaut,
Brüllt er laut,
Schlägt mit dem Schweif
Einen furchtbaren Reif
Und recket die Zunge,
Und im Kreise scheu
Umgeht er den Leu,
Grimmig schnurrend;
Drauf streckt er sich murrend
Zur Seite nieder.

Und der König winkt wieder,
Da speit das doppelt geöffnete Haus
Zwei Leoparden auf einmal aus,
Die stürzen mit muthiger Kampfbegier
Auf das Tigerthier;
Das packt sie mit seinen grimmigen Tatzen,
Und der Leu mit Gebrüll
Richtet sich auf, da wird’s still;
Und herum im Kreis,
Von Mordsucht heiß,
Lagern sich die gräulichen Katzen.

Da fällt von des Altans Rand
Ein Handschuh von schöner Hand
Zwischen den Tiger und den Leun
Mitten hinein.

Und zu Ritter Delorges spottender Weis’
Wendet sich Fräulein Kunigund:
„Herr Ritter, ist Eure Lieb’ so heiß,
Wie Ihr mir’s schwört zu jeder Stund’,
Ei, so hebt mir den Handschuh auf!“

Und der Ritter in schnellem Lauf
Steigt hinab in den furchtbaren Zwinger
Mit festem Schritte,
Und aus der Ungeheuer Mitte
Nimmt er den Handschuh mit keckem Finger.

Und mit Erstaunen und mit Grauen
Sehen’s die Ritter und Edelfrauen,
Und gelassen bringt er den Handschuh zurück.
Da schallt ihm sein Lob aus jedem Munde,
Aber mit zärtlichem Liebesblick –
Er verheißt ihm sein nahes Glück –
Empfängt ihn Fräulein Kunigunde.
Und er wirft ihr den Handschuh ins Gesicht:
„Den Dank, Dame, begehr’ ich nicht!“
Und verläßt sie zur selben Stunde.`,
},
{
  id: 'buergschaft', title: 'Die Bürgschaft', author: 'Friedrich Schiller', life: '1759–1805', lang: 'de', cats: ['ballade'],
  text: `Zu Dionys, dem Tyrannen, schlich
Damon, den Dolch im Gewande;
Ihn schlugen die Häscher in Bande.
„Was wolltest du mit dem Dolche? sprich!“
Entgegnet ihm finster der Wüterich.
„Die Stadt vom Tyrannen befreien!“
„Das sollst du am Kreuze bereuen.“

„Ich bin“, spricht jener, „zu sterben bereit
Und bitte nicht um mein Leben;
Doch willst du Gnade mir geben,
Ich flehe dich um drei Tage Zeit,
Bis ich die Schwester dem Gatten gefreit;
Ich lasse den Freund dir als Bürgen,
Ihn magst du, entrinn’ ich, erwürgen.“

Da lächelt der König mit arger List
Und spricht nach kurzem Bedenken:
„Drei Tage will ich dir schenken;
Doch wisse, wenn sie verstrichen, die Frist,
Eh’ du zurück mir gegeben bist,
So muß er statt deiner erblassen,
Doch dir ist die Strafe erlassen.“

Und er kommt zum Freunde: „Der König gebeut,
Daß ich am Kreuz mit dem Leben
Bezahle das frevelnde Streben.
Doch will er mir gönnen drei Tage Zeit,
Bis ich die Schwester dem Gatten gefreit;
So bleib du dem König zum Pfande,
Bis ich komme zu lösen die Bande.“

Und schweigend umarmt ihn der treue Freund
Und liefert sich aus dem Tyrannen;
Der andere ziehet von dannen.
Und ehe das dritte Morgenroth scheint,
Hat er schnell mit dem Gatten die Schwester vereint,
Eilt heim mit sorgender Seele,
Damit er die Frist nicht verfehle.

Da gießt unendlicher Regen herab,
Von den Bergen stürzen die Quellen,
Und die Bäche, die Ströme schwellen.
Und er kommt an’s Ufer mit wanderndem Stab,
Da reißet die Brücke der Strudel hinab,
Und donnernd sprengen die Wogen
Des Gewölbes krachenden Bogen.

Und trostlos irrt er an Ufers Rand;
Wie weit er auch spähet und blicket
Und die Stimme, die rufende, schicket,
Da stößet kein Nachen vom sichern Strand,
Der ihn setze an das gewünschte Land,
Kein Schiffer lenket die Fähre,
Und der wilde Strom wird zum Meere.

Da sinkt er an’s Ufer und weint und fleht,
Die Hände zum Zeus erhoben:
„O hemme des Stromes Toben!
Es eilen die Stunden, im Mittag steht
Die Sonne, und wenn sie niedergeht,
Und ich kann die Stadt nicht erreichen,
So muß der Freund mir erbleichen.“

Doch wachsend erneut sich des Stromes Wuth,
Und Welle auf Welle zerrinnet,
Und Stunde an Stunde entrinnet.
Da treibt ihn die Angst, da faßt er sich Muth
Und wirft sich hinein in die brausende Fluth
Und theilt mit gewaltigen Armen
Den Strom, und ein Gott hat Erbarmen.

Und gewinnt das Ufer und eilet fort
Und danket dem rettenden Gotte;
Da stürzet die raubende Rotte
Hervor aus des Waldes nächtlichem Ort,
Den Pfad ihm sperrend, und schnaubet Mord
Und hemmet des Wanderers Eile
Mit drohend geschwungener Keule.

„Was wollt ihr?“ ruft er, für Schrecken bleich,
„Ich habe nichts als mein Leben,
Das muß ich dem Könige geben!“
Und entreißt die Keule dem nächsten gleich:
„Um des Freundes willen erbarmet euch!“
Und drei mit gewaltigen Streichen
Erlegt er, die andern entweichen.

Und die Sonne versendet glühenden Brand,
Und von der unendlichen Mühe
Ermattet sinken die Kniee.
„O hast du mich gnädig aus Räubershand,
Aus dem Strom mich gerettet an’s heilige Land,
Und soll hier verschmachtend verderben,
Und der Freund mir, der liebende, sterben!“

Und horch! da sprudelt es silberhell,
Ganz nahe, wie rieselndes Rauschen,
Und stille hält er, zu lauschen;
Und sieh, aus dem Felsen, geschwätzig, schnell,
Springt murmelnd hervor ein lebendiger Quell,
Und freudig bückt er sich nieder
Und erfrischet die brennenden Glieder.

Und die Sonne blickt durch der Zweige Grün
Und malt auf den glänzenden Matten
Der Bäume gigantische Schatten;
Und zwei Wanderer sieht er die Straße ziehn,
Will eilenden Laufes vorüber fliehn,
Da hört er die Worte sie sagen:
„Jetzt wird er an’s Kreuz geschlagen.“

Und die Angst beflügelt den eilenden Fuß,
Ihn jagen der Sorge Qualen;
Da schimmern in Abendroths Strahlen
Von ferne die Zinnen von Syrakus,
Und entgegen kommt ihm Philostratus,
Des Hauses redlicher Hüter,
Der erkennet entsetzt den Gebieter:

„Zurück! du rettest den Freund nicht mehr,
So rette das eigene Leben!
Den Tod erleidet er eben.
Von Stunde zu Stunde gewartet’ er
Mit hoffender Seele der Wiederkehr,
Ihm konnte den muthigen Glauben
Der Hohn des Tyrannen nicht rauben.“

„Und ist es zu spät, und kann ich ihm nicht
Ein Retter willkommen erscheinen,
So soll mich der Tod ihm vereinen.
Deß rühme der blut’ge Tyrann sich nicht,
Daß der Freund dem Freunde gebrochen die Pflicht,
Er schlachte der Opfer zweie
Und glaube an Liebe und Treue!“

Und die Sonne geht unter, da steht er am Thor
Und sieht das Kreuz schon erhöhet,
Das die Menge gaffend umstehet;
An dem Seile schon zieht man den Freund empor,
Da zertrennt er gewaltig den dichten Chor:
„Mich, Henker!“ ruft er, „erwürget!
Da bin ich, für den er gebürget!“

Und Erstaunen ergreifet das Volk umher,
In den Armen liegen sich beide
Und weinen vor Schmerzen und Freude.
Da sieht man kein Auge thränenleer,
Und zum Könige bringt man die Wundermähr’;
Der fühlt ein menschliches Rühren,
Läßt schnell vor den Thron sie führen,

Und blicket sie lange verwundert an.
Drauf spricht er: „Es ist euch gelungen,
Ihr habt das Herz mir bezwungen;
Und die Treue, sie ist doch kein leerer Wahn –
So nehmet auch mich zum Genossen an:
Ich sei, gewährt mir die Bitte,
In eurem Bunde der Dritte!“`,
},
{
  id: 'lied-von-der-glocke', title: 'Das Lied von der Glocke', author: 'Friedrich Schiller', life: '1759–1805', lang: 'de', cats: ['ballade'],
  text: `Vivos voco. Mortuos plango. Fulgura frango.

Fest gemauert in der Erden
Steht die Form, aus Lehm gebrannt.
Heute muß die Glocke werden,
Frisch, Gesellen! seyd zur Hand.
Von der Stirne heiß
Rinnen muß der Schweiß,
Soll das Werk den Meister loben,
Doch der Segen kommt von oben.

Zum Werke, das wir ernst bereiten,
Geziemt sich wohl ein ernstes Wort;
Wenn gute Reden sie begleiten,
Dann fließt die Arbeit munter fort.
So laßt uns jetzt mit Fleiß betrachten,
Was durch die schwache Kraft entspringt,
Den schlechten Mann muß man verachten,
Der nie bedacht, was er vollbringt.
Das ist’s ja, was den Menschen zieret,
Und dazu ward ihm der Verstand,
Daß er im innern Herzen spüret,
Was er erschafft mit seiner Hand.

Nehmet Holz vom Fichtenstamme,
Doch recht trocken laßt es seyn,
Daß die eingepreßte Flamme
Schlage zu dem Schwalch hinein,
Kocht des Kupfers Brey,
Schnell das Zinn herbey,
Daß die zähe Glockenspeise
Fließe nach der rechten Weise.

Was in des Dammes tiefer Grube
Die Hand mit Feuers Hilfe baut,
Hoch auf des Thurmes Glockenstube
Da wird es von uns zeugen laut.
Noch dauern wird’s in späten Tagen
Und rühren vieler Menschen Ohr,
Und wird mit dem Betrübten klagen,
Und stimmen zu der Andacht Chor.
Was unten tief dem Erdensohne
Das wechselnde Verhängniß bringt,
Das schlägt an die metallne Krone,
Die es erbaulich weiter klingt.

Weiße Blasen seh’ ich springen,
Wohl! die Massen sind im Fluß.
Laßt’s mit Aschensalz durchdringen,
Das befördert schnell den Guß.
Auch von Schaume rein
Muß die Mischung seyn,
Daß vom reinlichen Metalle
Rein und voll die Stimme schalle.

Denn mit der Freude Feyerklange
Begrüßt sie das geliebte Kind
Auf seines Lebens erstem Gange,
Den es in Schlafes Arm beginnt;
Ihm ruhen noch im Zeitenschooße
Die schwarzen und die heitern Loose,
Der Mutterliebe zarte Sorgen
Bewachen seinen goldnen Morgen –
Die Jahre fliehen pfeilgeschwind.
Vom Mädchen reißt sich stolz der Knabe,
Er stürmt ins Leben wild hinaus,
Durchmißt die Welt am Wanderstabe,
Fremd kehrt er heim in’s Vaterhaus,
Und herrlich, in der Jugend Prangen,
Wie ein Gebild aus Himmels Höh’n,
Mit züchtigen, verschämten Wangen
Sieht er die Jungfrau vor sich stehn.
Da faßt ein namenloses Sehnen
Des Jünglings Herz, er irrt allein,
Aus seinen Augen brechen Thränen,
Er flieht der Brüder wilden Reihn.
Erröthend folgt er Ihren Spuren,
Und ist von ihrem Gruß beglückt;
Das Schönste sucht er auf den Fluren,
Womit er seine Liebe schmückt.
O! zarte Sehnsucht, süßes Hoffen,
Der ersten Liebe goldne Zeit,
Das Auge sieht den Himmel offen,
Es schwelgt das Herz in Seligkeit,
O! daß sie ewig grünen bliebe,
Die schöne Zeit der jungen Liebe!

Wie sich schon die Pfeifen bräunen!
Dieses Stäbchen tauch’ ich ein,
Sehn wir’s überglast erscheinen
Wird’s zum Gusse zeitig seyn.
Jetzt, Gesellen, frisch!
Prüft mir das Gemisch,
Ob das Spröde mit dem Weichen
Sich vereint zum guten Zeichen.

Denn wo das Strenge mit dem Zarten,
Wo Starkes sich und Mildes paarten,
Da giebt es einen guten Klang.
Drum prüfe, wer sich ewig bindet,
Ob sich das Herz zum Herzen findet!
Der Wahn ist kurz, die Reu ist lang.

Lieblich in der Bräute Locken
Spielt der jungfräuliche Kranz,
Wenn die hellen Kirchenglocken
Laden zu des Festes Glanz.
Ach! des Lebens schönste Feyer
Endigt auch den Lebens-May,
Mit dem Gürtel, mit dem Schleyer
Reißt der schöne Wahn entzwey.
Die Leidenschaft flieht,
Die Liebe muß bleiben,
Die Blume verblüht,
Die Frucht muß treiben.
Der Mann muß hinaus
In’s feindliche Leben,
Muß wirken und streben
Und pflanzen und schaffen,
Erlisten, erraffen,
Muß wetten und wagen
Das Glück zu erjagen.

Da strömet herbey die unendliche Gabe,
Es füllt sich der Speicher mit köstlicher Haabe,
Die Räume wachsen, es dehnt sich das Haus.

Und drinnen waltet
Die züchtige Hausfrau,
Die Mutter der Kinder,
Und herrschet weise
Im häuslichen Kreise,
Und lehret die Mädchen
Und wehret den Knaben,
Und reget ohn’ Ende
Die fleißigen Hände,
Und mehrt den Gewinn
Mit ordnendem Sinn,
Und füllet mit Schätzen die duftenden Laden,
Und dreht um die schnurrende Spindel den Faden,
Und sammelt im reinlich geglätteten Schrein
Die schimmernde Wolle, den schneeigten Lein,
Und füget zum Guten den Glanz und den Schimmer,
Und ruhet nimmer.

Und der Vater mit frohem Blick
Von des Hauses weitschauendem Giebel
Ueberzählet sein blühend Glück,
Siehet der Pfosten ragende Bäume,
Und der Scheunen gefüllte Räume
Und die Speicher, vom Segen gebogen,
Und des Kornes bewegte Wogen,
Rühmt sich mit stolzem Mund:
Fest wie der Erde Grund
Gegen des Unglücks Macht
Steht mir des Hauses Pracht!
Doch mit des Geschickes Mächten
Ist kein ew’ger Bund zu flechten,
Und das Unglück schreitet schnell.

Wohl! Nun kann der Guß beginnen,
Schön gezacket ist der Bruch.
Doch, bevor wir’s lassen rinnen,
Betet einen frommen Spruch!
Stoßt den Zapfen aus!
Gott bewahr’ das Haus.
Rauchend in des Henkels Bogen
Schießt’s mit feuerbraunen Wogen.

Wohlthätig ist des Feuers Macht,
Wenn sie der Mensch bezähmt, bewacht,
Und was er bildet, was er schafft,
Das dankt er dieser Himmelskraft;
Doch furchtbar wird die Himmelskraft,
Wenn sie der Fessel sich entrafft,
Einhertritt auf der eignen Spur
Die freye Tochter der Natur.
Wehe, wenn sie losgelassen
Wachsend ohne Widerstand
Durch die volkbelebten Gassen
Wälzt den ungeheuren Brand!
Denn die Elemente hassen
Das Gebild der Menschenhand.
Aus der Wolke
Quillt der Segen,
Strömt der Regen,
Aus der Wolke, ohne Wahl,
Zuckt der Strahl!
Hört ihr’s wimmern hoch vom Thurm!
Das ist Sturm!
Roth wie Blut
Ist der Himmel.
Das ist nicht des Tages Glut!
Welch Getümmel
Straßen auf!
Dampf wallt auf!
Flackernd steigt die Feuersäule,
Durch der Straße lange Zeile
Wächst es fort mit Windeseile,
Kochend wie aus Ofens Rachen
Glühn die Lüfte, Balken krachen,
Pfosten stürzen, Fenster klirren,
Kinder jammern, Mütter irren,
Thiere wimmern
Unter Trümmern,
Alles rennet, rettet, flüchtet,
Taghell ist die Nacht gelichtet,
Durch der Hände lange Kette
Um die Wette
Fliegt der Eimer, hoch im Bogen
Sprützen Quellen, Wasserwogen.
Heulend kommt der Sturm geflogen,
Der die Flamme brausend sucht,
Prasselnd in die dürre Frucht
Fällt sie, in des Speichers Räume,
In der Sparren dürre Bäume,
Und als wollte sie im Wehen
Mit sich fort der Erde Wucht
Reissen, in gewalt’ger Flucht,
Wächst sie in des Himmels Höhen
Riesengroß!
Hoffnungslos
Weicht der Mensch der Götterstärke,
Müßig sieht er seine Werke
Und bewundernd untergehen.
Leergebrannt
Ist die Stätte,
Wilder Stürme rauhes Bette,
In den öden Fensterhöhlen
Wohnt das Grauen,
Und des Himmels Wolken schauen
Hoch hinein.

Einen Blick
Nach dem Grabe
Seiner Haabe
Sendet noch der Mensch zurück –
Greift fröhlich dann zum Wanderstabe.
Was Feuers Wuth ihm auch geraubt,
Ein süßer Trost ist ihm geblieben,
Er zählt die Häupter seiner Lieben
Und sieh! ihm fehlt kein theures Haupt.

In die Erd’ ist’s aufgenommen,
Glücklich ist die Form gefüllt,
Wird’s auch schön zu Tage kommen,
Daß es Fleiß und Kunst vergilt?
Wenn der Guß mißlang?
Wenn die Form zersprang?
Ach! vielleicht indem wir hoffen
Hat uns Unheil schon getroffen.

Dem dunkeln Schooß der heil’gen Erde
Vertrauen wir der Hände That,
Vertraut der Sämann seine Saat
Und hofft, daß sie entkeimen werde
Zum Segen, nach des Himmels Rath.
Noch köstlicheren Saamen bergen
Wir traurend in der Erde Schooß,
Und hoffen, daß er aus den Särgen
Erblühen soll zu schönerm Loos.
Von dem Dome
Schwer und bang
Tönt die Glocke
Grabgesang.
Ernst begleiten ihre Trauerschläge
Einen Wandrer auf dem letzten Wege.

Ach! die Gattin ist’s, die theure,
Ach! es ist die treue Mutter,
Die der schwarze Fürst der Schatten
Wegführt aus dem Arm des Gatten,
Aus der zarten Kinder Schaar,
Die sie blühend ihm gebahr,
Die sie an der treuen Brust
Wachsen sah mit Mutterlust –
Ach! des Hauses zarte Bande
Sind gelöst auf immerdar,
Denn sie wohnt im Schattenlande,
Die des Hauses Mutter war,
Denn es fehlt ihr treues Walten,
Ihre Sorge wacht nicht mehr,
An verwaister Stätte schalten
Wird die Fremde, liebeleer.

Bis die Glocke sich verkühlet
Laßt die strenge Arbeit ruhn,
Wie im Laub der Vogel spielet
Mag sich jeder gütlich thun.
Winkt der Sterne Licht,
Ledig aller Pflicht
Hört der Pursch die Vesper schlagen,
Meister muß sich immer plagen.

Munter fördert
Seine Schritte
Fern im wilden Forst der Wandrer
Nach der lieben Heimathhütte.
Blöckend ziehen
Heim die Schaafe,
Und der Rinder
Breitgestirnte
Glatte Schaaren kommen brüllend,
Die gewohnten Ställe füllend.
Schwer herein
Schwankt der Wagen,
Kornbeladen,
Bunt von Farben
Auf den Garben
Liegt der Kranz,
Und das junge
Volk der Schnitter
Fliegt zum Tanz.

Markt und Straße
Werden stiller,
Um des Lichts gesell’ge Flamme
Sammeln sich die Hausbewohner,
Und das Stadtthor
Schließt sich knarrend.

Schwarz bedecket
Sich die Erde,
Doch den sichern Bürger schrecket
Nicht die Nacht,
Die den Bösen gräßlich wecket,
Denn das Auge des Gesetzes wacht.

Heil’ge Ordnung, segenreiche
Himmelstochter, die das Gleiche
Frey und leicht und freudig bindet,
Die der Städte Bau gegründet,
Die herein von den Gefilden
Rief den ungesell’gen Wilden,
Eintrat in der Menschen Hütten,
Sie gewöhnt zu sanften Sitten
Und das theuerste der Bande
Wob, den Trieb zum Vaterlande!
Tausend fleißge Hände regen,
Helfen sich in munterm Bund
Und in feurigem Bewegen
Werden alle Kräfte kund.
Meister rührt sich und Geselle
In der Freyheit heil’gem Schutz,
Jeder freut sich seiner Stelle,
Bietet dem Verächter Trutz,
Arbeit ist des Bürgers Zierde,
Segen ist der Mühe Preis,
Ehrt den König, seine Würde,
Ehret uns der Hände Fleiß.

Holder Friede,
Süße Eintracht,
Weilet, weilet
Freundlich über dieser Stadt!
Möge nie der Tag erscheinen,
Wo des rauhen Krieges Horden
Dieses stille Thal durchtoben,
Wo der Himmel,
Den des Abends sanfte Röthe
Lieblich malt,
Von der Dörfer, von der Städte
Wildem Brande schrecklich strahlt!

Nun zerbrecht mir das Gebäude,
Seine Absicht hat’s erfüllt,
Daß sich Herz und Auge weide
An dem wohlgelungnen Bild.
Schwingt den Hammer, schwingt,
Bis der Mantel springt,
Wenn die Glock’ soll auferstehen
Muß die Form in Stücken gehen.

Der Meister kann die Form zerbrechen
Mit weiser Hand, zur rechten Zeit,
Doch wehe, wenn in Flammenbächen
Das glühnde Erz sich selbst befreyt!
Blind wüthend mit des Donners Krachen
Zersprengt es das geborstne Haus,
Und wie aus offnem Höllenrachen
Speyt es Verderben zündend aus;
Wo rohe Kräfte sinnlos walten,
Da kann sich kein Gebild gestalten,
Wenn sich die Völker selbst befreyn,
Da kann die Wohlfahrt nicht gedeihn.

Weh, wenn sich in dem Schooß der Städte
Der Feuerzunder still gehäuft,
Das Volk, zerreissend seine Kette,
Zur Eigenhilfe schrecklich greift!
Da zerret an der Glocke Strängen
Der Aufruhr, daß sie heulend schallt,
Und nur geweiht zu Friedensklängen
Die Losung anstimmt zur Gewalt.

Freyheit und Gleichheit! hört man schallen,
Der ruh’ge Bürger greift zur Wehr,
Die Straßen füllen sich, die Hallen,
Und Würgerbanden ziehn umher,
Da werden Weiber zu Hyänen
Und treiben mit Entsetzen Scherz,
Noch zuckend, mit des Panthers Zähnen,
Zerreissen sie des Feindes Herz.
Nichts heiliges ist mehr, es lösen
Sich alle Bande frommer Scheu,
Der Gute räumt den Platz dem Bösen,
Und alle Laster walten frey.
Gefährlich ist’s den Leu zu wecken,
Und grimmig ist des Tigers Zahn,
Jedoch der schrecklichste der Schrecken
Das ist der Mensch in seinem Wahn.
Weh denen, die dem Ewigblinden
Des Lichtes Himmelsfackel leihn!
Sie leuchtet nicht, sie kann nur zünden
Und äschert Städt’ und Länder ein.

Freude hat mir Gott gegeben!
Sehet! wie ein goldner Stern
Aus der Hülse, blank und eben,
Schält sich der metallne Kern.
Von dem Helm zum Kranz
Spielt’s wie Sonnenglanz,
Auch des Wappens nette Schilder
Loben den erfahrnen Bilder.

Herein! herein!
Gesellen alle, schließt den Reihen
Daß wir die Glocke taufend weihen,
Concordia soll ihr Name seyn,
Zur Eintracht, zu herzinnigem Vereine
Versammle sie die liebende Gemeine.

Und dies sey fortan ihr Beruf,
Wozu der Meister sie erschuf:
Hoch überm niedern Erdenleben
Soll sie in blauem Himmelszelt
Die Nachbarin des Donners schweben
Und gränzen an die Sternenwelt,
Soll eine Stimme seyn von oben,
Wie der Gestirne helle Schaar,
Die ihren Schöpfer wandelnd loben
Und führen das bekränzte Jahr.
Nur ewigen und ernsten Dingen
Sey ihr metallner Mund geweiht,
Und stündlich mit den schnellen Schwingen
Berühr’ im Fluge sie die Zeit,
Dem Schicksal leihe sie die Zunge,
Selbst herzlos, ohne Mitgefühl,
Begleite sie mit ihrem Schwunge
Des Lebens wechselvolles Spiel.
Und wie der Klang im Ohr vergehet,
Der mächtig tönend ihr entschallt,
So lehre sie, daß nichts bestehet,
Daß alles Irdische verhallt.

Jetzo mit der Kraft des Stranges
Wiegt die Glock’ mir aus der Gruft.
Daß sie in das Reich des Klanges
Steige, in die Himmelsluft.
Ziehet, ziehet, hebt!
Sie bewegt sich, schwebt.
Freude dieser Stadt bedeute,
Friede sey ihr erst Geläute.`,
},
{
  id: 'panther', title: 'Der Panther', author: 'Rainer Maria Rilke', life: '1875–1926', lang: 'de', cats: ['tiere'],
  text: `Sein Blick ist vom Vorübergehn der Stäbe
so müd geworden, daß er nichts mehr hält.
Ihm ist, als ob es tausend Stäbe gäbe
und hinter tausend Stäben keine Welt.

Der weiche Gang geschmeidig starker Schritte,
der sich im allerkleinsten Kreise dreht,
ist wie ein Tanz von Kraft um eine Mitte,
in der betäubt ein großer Wille steht.

Nur manchmal schiebt der Vorhang der Pupille
sich lautlos auf –. Dann geht ein Bild hinein,
geht durch der Glieder angespannte Stille –
und hört im Herzen auf zu sein.`,
},
{
  id: 'kuckuck-und-esel', title: 'Der Kuckuck und der Esel', author: 'Hoffmann von Fallersleben', life: '1798–1874', lang: 'de', cats: ['tiere', 'lustig', 'kinder'],
  text: `Der Kuckuck und der Esel,
Die hatten großen Streit,
Wer wohl am besten sänge
Zur schönen Maienzeit.

Der Kuckuck sprach: „das kann ich!“
Und hub gleich an zu schrei’n.
„Ich aber kann es besser!“
Fiel gleich der Esel ein.

Das klang so schön und lieblich,
So schön von fern und nah:
Sie sangen alle beide
Kuku kuku ia!`,
},
{
  id: 'vogel-auf-dem-leim', title: 'Es sitzt ein Vogel auf dem Leim', author: 'Wilhelm Busch', life: '1832–1908', lang: 'de', cats: ['tiere', 'lustig'],
  text: `Es sitzt ein Vogel auf dem Leim,
Er flattert sehr und kann nicht heim.
Ein schwarzer Kater schleicht herzu,
Die Krallen scharf, die Augen gluh.
Am Baum hinauf und immer höher
Kommt er dem armen Vogel näher.

Der Vogel denkt: Weil das so ist
Und weil mich doch der Kater frißt,
So will ich keine Zeit verlieren,
Will noch ein wenig quinquilieren
Und lustig pfeifen wie zuvor.
Der Vogel, scheint mir, hat Humor.`,
},
{
  id: 'aesthetisches-wiesel', title: 'Das ästhetische Wiesel', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig', 'tiere', 'kinder'],
  text: `Ein Wiesel
saß auf einem Kiesel
inmitten Bachgeriesel.

Wißt ihr
weshalb?

Das Mondkalb
verriet es mir
im Stillen:

Das raffinier-
te Tier
tat's um des Reimes willen.`,
},
{
  id: 'werwolf', title: 'Der Werwolf', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig'],
  text: `Ein Werwolf eines Nachts entwich
von Weib und Kind und sich begab
an eines Dorfschullehrers Grab
und bat ihn: Bitte, beuge mich!

Der Dorfschulmeister stieg hinauf
auf seines Blechschilds Messingknauf
und sprach zum Wolf, der seine Pfoten
geduldig kreuzte vor dem Toten:

„Der Werwolf“ – sprach der gute Mann,
„des Weswolfs, Genitiv sodann,
dem Wemwolf, Dativ, wie man's nennt,
den Wenwolf – damit hat's ein End'.“

Dem Werwolf schmeichelten die Fälle,
er rollte seine Augenbälle.
Indessen, bat er, füge doch
zur Einzahl auch die Mehrzahl noch!

Der Dorfschulmeister aber mußte
gestehn, daß er von ihr nichts wußte.
Zwar Wölfe gäb's in großer Schar,
doch „Wer“ gäb's nur im Singular.

Der Wolf erhob sich tränenblind –
er hatte ja doch Weib und Kind!!
Doch da er kein Gelehrter eben,
so schied er dankend und ergeben.`,
},
{
  id: 'lattenzaun', title: 'Der Lattenzaun', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig', 'kinder'],
  text: `Es war einmal ein Lattenzaun,
mit Zwischenraum, hindurchzuschaun.

Ein Architekt, der dieses sah,
stand eines Abends plötzlich da –

und nahm den Zwischenraum heraus
und baute draus ein großes Haus.

Der Zaun indessen stand ganz dumm,
mit Latten ohne was herum.

Ein Anblick gräßlich und gemein.
Drum zog ihn der Senat auch ein.

Der Architekt jedoch entfloh
nach Afri- od- Ameriko.`,
},
{
  id: 'nasobem', title: 'Das Nasobēm', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig', 'tiere', 'kinder'],
  text: `Auf seinen Nasen schreitet
einher das Nasobēm,
von seinem Kind begleitet.
Es steht noch nicht im Brehm.

Es steht noch nicht im Meyer.
Und auch im Brockhaus nicht.
Es trat aus meiner Leyer
zum ersten Mal ans Licht.

Auf seinen Nasen schreitet
(wie schon gesagt) seitdem,
von seinem Kind begleitet,
einher das Nasobēm.`,
},
{
  id: 'lalula', title: 'Das große Lalulā', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig'],
  text: `Kroklokwafzi? Sem̄emem̄i!
Seiokrontro – prafriplo:
Bifzi, bafzi; hulalem̄i:
quasti basti bo …
Lalu lalu lalu lalu la!

Hontraruru miromente
zasku zes rü rü?
Entepente, leiolente
klekwapufzi lü?
Lalu lalu lalu lalu la!

Simarar kos malzipempu
silzuzankunkrei (;)!
Marjomar dos: Quempu Lempu
Siri Suri Sei []!
Lalu lalu lalu lalu la!`,
},
{
  id: 'schnupfen', title: 'Der Schnupfen', author: 'Christian Morgenstern', life: '1871–1914', lang: 'de', cats: ['lustig'],
  text: `Ein Schnupfen hockt auf der Terrasse,
auf daß er sich ein Opfer fasse

– und stürzt alsbald mit großem Grimm
auf einen Menschen namens Schrimm.

Paul Schrimm erwidert prompt: „Pitschü!“
und hat ihn drauf bis Montag früh.`,
},
{
  id: 'ameisen', title: 'Die Ameisen', author: 'Joachim Ringelnatz', life: '1883–1934', lang: 'de', cats: ['lustig', 'tiere', 'kinder'],
  text: `In Hamburg lebten zwei Ameisen,
Die wollten nach Australien reisen.
Bei Altona auf der Chaussee
Da taten ihnen die Beine weh,
Und da verzichteten sie weise
Dann auf den letzten Teil der Reise.`,
},
{
  id: 'bumerang', title: 'Bumerang', author: 'Joachim Ringelnatz', life: '1883–1934', lang: 'de', cats: ['lustig', 'kinder'],
  text: `War einmal ein Bumerang;
War ein Weniges zu lang.
Bumerang flog ein Stück,
Aber kam nicht mehr zurück.
Publikum – noch stundenlang –
Wartete auf Bumerang.`,
},
{
  id: 'jammerwoch', title: 'Der Jammerwoch (nach Lewis Carroll)', author: 'Robert Scott', life: '1811–1887', lang: 'de', cats: ['lustig'],
  text: `Es brillig war. Die schlichte Toven
Wirrten und wimmelten in Waben;
Und aller-mümsige Burggoven
Die mohmen Räth' ausgraben.

„Bewahre doch vor Jammerwoch!
Die Zähne knirschen, Krallen kratzen!
Bewahr' vor Jubjub-Vogel, vor
Frumiösen Banderschnätzchen!“

Er griff sein vorpals Schwertchen zu,
Er suchte lang das manchsam' Ding;
Dann, stehend unterm Tumtum Baum,
Er an-zu-denken-fing.

Als stand er tief in Andacht auf,
Des Jammerwochen's Augen-feuer
Durch tulgen Wald mit Wiffek kam
Ein burbelnd Ungeheuer!

Eins, Zwei! Eins, Zwei! Und durch und durch
Sein vorpals Schwert zerschnifer-schnück,
Da blieb es tot! Er, Kopf in Hand,
Geläumfig zog zurück.

„Und schlugst Du ja den Jammerwoch?
Umarme mich, mein Böhm'sches Kind!
O Freuden-Tag! O Halloo-Schlag!“
Er schortelt froh-gesinnt.

Es brillig war. Die schlichte Toven
Wirrten und wimmelten in Waben;
Und aller-mümsige Burggoven
Die mohmen Räth' ausgraben.`,
},
{
  id: 'struwwelpeter', title: 'Der Struwwelpeter', author: 'Heinrich Hoffmann', life: '1809–1894', lang: 'de', cats: ['kinder', 'lustig'],
  text: `Sieh einmal, hier steht er,
Pfui! der Struwwelpeter!
An den Händen beiden
Ließ er sich nicht schneiden
Seine Nägel fast ein Jahr;
Kämmen ließ er nicht sein Haar.
Pfui! ruft da ein jeder:
Garst'ger Struwwelpeter!`,
},
{
  id: 'max-und-moritz', title: 'Max und Moritz – Vorwort', author: 'Wilhelm Busch', life: '1832–1908', lang: 'de', cats: ['kinder', 'lustig'], note: 'excerpt',
  text: `Ach, was muß man oft von bösen
Kindern hören oder lesen!!
Wie zum Beispiel hier von diesen,
Welche Max und Moritz hießen;
Die, anstatt durch weise Lehren
Sich zum Guten zu bekehren,
Oftmals noch darüber lachten
Und sich heimlich lustig machten.
Ja, zur Übeltätigkeit,
Ja, dazu ist man bereit!
Menschen necken, Tiere quälen,
Äpfel, Birnen, Zwetschen stehlen –
Das ist freilich angenehmer
Und dazu auch viel bequemer,
Als in Kirche oder Schule
Festzusitzen auf dem Stuhle.
Aber wehe, wehe, wehe!
Wenn ich auf das Ende sehe!!
Ach, das war ein schlimmes Ding,
Wie es Max und Moritz ging.
Drum ist hier, was sie getrieben,
Abgemalt und aufgeschrieben.`,
},
{
  id: 'my-shadow', title: 'My Shadow', author: 'Robert Louis Stevenson', life: '1850–1894', lang: 'en', cats: ['kinder'],
  text: `I have a little shadow that goes in and out with me,
And what can be the use of him is more than I can see.
He is very, very like me from the heels up to the head;
And I see him jump before me, when I jump into my bed.

The funniest thing about him is the way he likes to grow—
Not at all like proper children, which is always very slow;
For he sometimes shoots up taller like an india-rubber ball,
And he sometimes gets so little that there's none of him at all.

He hasn't got a notion of how children ought to play,
And can only make a fool of me in every sort of way.
He stays so close beside me, he's a coward you can see;
I'd think shame to stick to nursie as that shadow sticks to me!

One morning, very early, before the sun was up,
I rose and found the shining dew on every buttercup;
But my lazy little shadow, like an arrant sleepy-head,
Had stayed at home behind me and was fast asleep in bed.`,
},
{
  id: 'bed-in-summer', title: 'Bed in Summer', author: 'Robert Louis Stevenson', life: '1850–1894', lang: 'en', cats: ['sommer', 'abend', 'kinder'],
  text: `In winter I get up at night
And dress by yellow candle-light.
In summer, quite the other way,
I have to go to bed by day.

I have to go to bed and see
The birds still hopping on the tree,
Or hear the grown-up people's feet
Still going past me in the street.

And does it not seem hard to you,
When all the sky is clear and blue,
And I should like so much to play,
To have to go to bed by day?`,
},
{
  id: 'who-has-seen-the-wind', title: 'Who Has Seen the Wind?', author: 'Christina Rossetti', life: '1830–1894', lang: 'en', cats: ['natur', 'kinder'],
  text: `Who has seen the wind?
Neither I nor you:
But when the leaves hang trembling,
The wind is passing through.

Who has seen the wind?
Neither you nor I:
But when the trees bow down their heads,
The wind is passing by.`,
},
{
  id: 'owl-and-pussy-cat', title: 'The Owl and the Pussy-Cat', author: 'Edward Lear', life: '1812–1888', lang: 'en', cats: ['tiere', 'lustig', 'kinder'],
  text: `The Owl and the Pussy-cat went to sea
In a beautiful pea-green boat,
They took some honey, and plenty of money,
Wrapped up in a five-pound note.
The Owl looked up to the stars above,
And sang to a small guitar,
“O lovely Pussy! O Pussy, my love,
What a beautiful Pussy you are,
You are,
You are!
What a beautiful Pussy you are!”

Pussy said to the Owl, “You elegant fowl!
How charmingly sweet you sing!
O let us be married! too long we have tarried:
But what shall we do for a ring?”
They sailed away, for a year and a day,
To the land where the Bong-Tree grows
And there in a wood a Piggy-wig stood
With a ring at the end of his nose,
His nose,
His nose,
With a ring at the end of his nose.

“Dear Pig, are you willing to sell for one shilling
Your ring?” Said the Piggy, “I will.”
So they took it away, and were married next day
By the Turkey who lives on the hill.
They dined on mince, and slices of quince,
Which they ate with a runcible spoon;
And hand in hand, on the edge of the sand,
They danced by the light of the moon,
The moon,
The moon,
They danced by the light of the moon.`,
},
{
  id: 'jabberwocky', title: 'Jabberwocky', author: 'Lewis Carroll', life: '1832–1898', lang: 'en', cats: ['lustig', 'kinder'],
  text: `’Twas brillig, and the slithy toves
Did gyre and gimble in the wabe;
All mimsy were the borogoves,
And the mome raths outgrabe.

“Beware the Jabberwock, my son!
The jaws that bite, the claws that catch!
Beware the Jubjub bird, and shun
The frumious Bandersnatch!”

He took his vorpal sword in hand:
Long time the manxome foe he sought—
So rested he by the Tumtum tree,
And stood awhile in thought.

And as in uffish thought he stood,
The Jabberwock, with eyes of flame,
Came whiffling through the tulgey wood,
And burbled as it came!

One, two! One, two! And through and through
The vorpal blade went snicker-snack!
He left it dead, and with its head
He went galumphing back.

“And hast thou slain the Jabberwock?
Come to my arms, my beamish boy!
O frabjous day! Callooh! Callay!”
He chortled in his joy.

’Twas brillig, and the slithy toves
Did gyre and gimble in the wabe;
All mimsy were the borogoves,
And the mome raths outgrabe.`,
},
{
  id: 'the-star', title: 'The Star', author: 'Jane Taylor', life: '1783–1824', lang: 'en', cats: ['abend', 'kinder'],
  text: `Twinkle, twinkle, little star,
How I wonder what you are!
Up above the world so high,
Like a diamond in the sky.

When the blazing sun is gone,
When he nothing shines upon,
Then you show your little light,
Twinkle, twinkle, all the night.

Then the traveller in the dark,
Thanks you for your tiny spark,
He could not see which way to go,
If you did not twinkle so.

In the dark blue sky you keep,
And often through my curtains peep,
For you never shut your eye,
Till the sun is in the sky.

As your bright and tiny spark,
Lights the traveller in the dark,—
Though I know not what you are,
Twinkle, twinkle, little star.`,
},
{
  id: 'u-lukomorja', title: 'У лукоморья дуб зелёный', tr: { de: 'Am Meeresstrand die grüne Eiche', en: 'A green oak by the sea' }, author: 'Alexander Puschkin', authorEn: 'Alexander Pushkin', authorOrig: 'Александр Пушкин', life: '1799–1837', lang: 'ru', cats: ['kinder', 'tiere'], note: 'excerpt',
  text: `У лукоморья дуб зелёный;
Златая цепь на дубе том:
И днём и ночью кот учёный
Всё ходит по цепи кругом;
Идёт направо — песнь заводит,
Налево — сказку говорит.

Там чудеса: там леший бродит,
Русалка на ветвях сидит;
Там на неведомых дорожках
Следы невиданных зверей;
Избушка там на курьих ножках
Стоит без окон, без дверей;
Там лес и дол видений полны;
Там о заре прихлынут волны
На брег песчаный и пустой,
И тридцать витязей прекрасных
Чредой из вод выходят ясных,
И с ними дядька их морской;
Там королевич мимоходом
Пленяет грозного царя;
Там в облаках перед народом
Через леса, через моря
Колдун несёт богатыря;
В темнице там царевна тужит,
А бурый волк ей верно служит;
Там ступа с Бабою Ягой
Идёт, бредёт сама собой;
Там царь Кащей над златом чахнет;
Там русский дух… там Русью пахнет!
И там я был, и мёд я пил;
У моря видел дуб зелёный;
Под ним сидел, и кот учёный
Свои мне сказки говорил.`,
},
{
  id: 'zimneje-utro', title: 'Зимнее утро', tr: { de: 'Wintermorgen', en: 'Winter Morning' }, author: 'Alexander Puschkin', authorEn: 'Alexander Pushkin', authorOrig: 'Александр Пушкин', life: '1799–1837', lang: 'ru', cats: ['winter', 'natur'],
  text: `Мороз и солнце; день чудесный!
Ещё ты дремлешь, друг прелестный —
Пора, красавица, проснись:
Открой сомкнуты негой взоры
Навстречу северной Авроры,
Звездою севера явись!

Вечор, ты помнишь, вьюга злилась,
На мутном небе мгла носилась;
Луна, как бледное пятно,
Сквозь тучи мрачные желтела,
И ты печальная сидела —
А нынче… погляди в окно:

Под голубыми небесами
Великолепными коврами,
Блестя на солнце, снег лежит;
Прозрачный лес один чернеет,
И ель сквозь иней зеленеет,
И речка подо льдом блестит.

Вся комната янтарным блеском
Озарена. Весёлым треском
Трещит затопленная печь.
Приятно думать у лежанки.
Но знаешь: не велеть ли в санки
Кобылку бурую запречь?

Скользя по утреннему снегу,
Друг милый, предадимся бегу
Нетерпеливого коня
И навестим поля пустые,
Леса, недавно столь густые,
И берег, милый для меня.`,
},
{
  id: 'ja-pomnju', title: 'Я помню чудное мгновенье', tr: { de: 'Ich erinnere mich an einen wunderbaren Augenblick', en: 'I Remember a Wondrous Moment' }, author: 'Alexander Puschkin', authorEn: 'Alexander Pushkin', authorOrig: 'Александр Пушкин', life: '1799–1837', lang: 'ru', cats: [],
  text: `Я помню чудное мгновенье:
Передо мной явилась ты,
Как мимолётное виденье,
Как гений чистой красоты.

В томленьях грусти безнадёжной,
В тревогах шумной суеты,
Звучал мне долго голос нежный,
И снились милые черты.

Шли годы. Бурь порыв мятежный
Рассеял прежние мечты,
И я забыл твой голос нежный,
Твои небесные черты.

В глуши, во мраке заточенья
Тянулись тихо дни мои
Без божества, без вдохновенья,
Без слёз, без жизни, без любви.

Душе настало пробужденье:
И вот опять явилась ты,
Как мимолётное виденье,
Как гений чистой красоты.

И сердце бьётся в упоенье,
И для него воскресли вновь
И божество, и вдохновенье,
И жизнь, и слёзы, и любовь.`,
},
{
  id: 'parus', title: 'Парус', tr: { de: 'Das Segel', en: 'The Sail' }, author: 'Michail Lermontow', authorEn: 'Mikhail Lermontov', authorOrig: 'Михаил Лермонтов', life: '1814–1841', lang: 'ru', cats: ['natur'],
  text: `Белеет парус одинокий
В тумане моря голубом!..
Что ищет он в стране далёкой?
Что кинул он в краю родном?..

Играют волны — ветер свищет,
И мачта гнётся и скрипит…
Увы! он счастия не ищет,
И не от счастия бежит!

Под ним струя светлей лазури,
Над ним луч солнца золотой…
А он, мятежный, просит бури,
Как будто в бурях есть покой!`,
},
{
  id: 'gornyje-werschiny', title: 'Горные вершины', tr: { de: 'Bergesgipfel (nach Goethe)', en: 'Mountain Peaks (after Goethe)' }, author: 'Michail Lermontow', authorEn: 'Mikhail Lermontov', authorOrig: 'Михаил Лермонтов', life: '1814–1841', lang: 'ru', cats: ['abend', 'natur'],
  text: `Горные вершины
Спят во тьме ночной;
Тихие долины
Полны свежей мглой;
Не пылит дорога,
Не дрожат листы…
Подожди немного,
Отдохнёшь и ты.`,
},
{
  id: 'wessennjaja-grosa', title: 'Весенняя гроза', tr: { de: 'Frühlingsgewitter', en: 'Spring Thunderstorm' }, author: 'Fjodor Tjuttschew', authorEn: 'Fyodor Tyutchev', authorOrig: 'Фёдор Тютчев', life: '1803–1873', lang: 'ru', cats: ['fruehling', 'natur'],
  text: `Люблю грозу в начале мая,
Когда весенний, первый гром,
Как бы резвяся и играя,
Грохочет в небе голубом.

Гремят раскаты молодые!
Вот дождик брызнул, пыль летит…
Повисли перлы дождевые,
И солнце нити золотит…

С горы бежит поток проворный,
В лесу не молкнет птичий гам,
И гам лесной, и шум нагорный —
Всё вторит весело громам…

Ты скажешь: ветреная Геба,
Кормя Зевесова орла,
Громокипящий кубок с неба,
Смеясь, на землю пролила!`,
},
{
  id: 'tschudnaja-kartina', title: 'Чудная картина', tr: { de: 'Wunderbares Bild', en: 'Wondrous Picture' }, author: 'Afanassi Fet', authorEn: 'Afanasy Fet', authorOrig: 'Афанасий Фет', life: '1820–1892', lang: 'ru', cats: ['winter', 'abend', 'natur', 'kinder'],
  text: `Чудная картина,
Как ты мне родна:
Белая равнина,
Полная луна,

Свет небес высоких,
И блестящий снег,
И саней далёких
Одинокий бег.`,
},
{
  id: 'berjosa', title: 'Берёза', tr: { de: 'Die Birke', en: 'The Birch Tree' }, author: 'Sergej Jessenin', authorEn: 'Sergei Yesenin', authorOrig: 'Сергей Есенин', life: '1895–1925', lang: 'ru', cats: ['winter', 'natur', 'kinder'],
  text: `Белая берёза
Под моим окном
Принакрылась снегом,
Точно серебром.

На пушистых ветках
Снежною каймой
Распустились кисти
Белой бахромой.

И стоит берёза
В сонной тишине,
И горят снежинки
В золотом огне.

А заря, лениво
Обходя кругом,
Обсыпает ветки
Новым серебром.`,
},
{
  id: 'notsch-uliza', title: 'Ночь, улица, фонарь, аптека', tr: { de: 'Nacht, Straße, Laterne, Apotheke', en: 'Night, Street, Lamp, Pharmacy' }, author: 'Alexander Blok', authorEn: 'Alexander Blok', authorOrig: 'Александр Блок', life: '1880–1921', lang: 'ru', cats: ['abend'],
  text: `Ночь, улица, фонарь, аптека,
Бессмысленный и тусклый свет.
Живи ещё хоть четверть века —
Всё будет так. Исхода нет.

Умрёшь — начнёшь опять сначала,
И повторится всё, как встарь:
Ночь, ледяная рябь канала,
Аптека, улица, фонарь.`,
},
{
  id: 'worona-i-lissiza', title: 'Ворона и Лисица', tr: { de: 'Die Krähe und der Fuchs', en: 'The Crow and the Fox' }, author: 'Iwan Krylow', authorEn: 'Ivan Krylov', authorOrig: 'Иван Крылов', life: '1769–1844', lang: 'ru', cats: ['tiere', 'lustig', 'kinder'],
  text: `Уж сколько раз твердили миру,
Что лесть гнусна, вредна; но только всё не впрок,
И в сердце льстец всегда отыщет уголок.

Вороне где-то Бог послал кусочек сыру;
На ель Ворона взгромоздясь,
Позавтракать было совсем уж собралась,
Да призадумалась, а сыр во рту держала.
На ту беду Лиса близёхонько бежала;
Вдруг сырный дух Лису остановил:
Лисица видит сыр, Лисицу сыр пленил.
Плутовка к дереву на цыпочках подходит;
Вертит хвостом, с Вороны глаз не сводит
И говорит так сладко, чуть дыша:
«Голубушка, как хороша!
Ну что за шейка, что за глазки!
Рассказывать, так, право, сказки!
Какие пёрушки! какой носок!
И, верно, ангельский быть должен голосок!
Спой, светик, не стыдись! Что, ежели, сестрица,
При красоте такой и петь ты мастерица, —
Ведь ты б у нас была царь-птица!»
Вещуньина с похвал вскружилась голова,
От радости в зобу дыханье спёрло, —
И на приветливы Лисицыны слова
Ворона каркнула во всё воронье горло:
Сыр выпал — с ним была плутовка такова.`,
},
];
