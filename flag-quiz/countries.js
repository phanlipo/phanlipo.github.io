// Countries for "Spaß mit Flaggen" (hand-maintained): the 193 UN member states plus Vatican City, Palestine, Kosovo
// and Taiwan. The code is also the file name in the vendor package flag-icons.
// One line each: code | level 1–3 (how well known the flag is) | German | English | capital | English capital (if different)
(function (root) {
  'use strict';
  const DATA = {
    europe: `
ad|3|Andorra|Andorra|Andorra la Vella
al|2|Albanien|Albania|Tirana
at|1|Österreich|Austria|Wien|Vienna
ba|2|Bosnien und Herzegowina|Bosnia and Herzegovina|Sarajevo
be|1|Belgien|Belgium|Brüssel|Brussels
bg|2|Bulgarien|Bulgaria|Sofia
by|3|Belarus|Belarus|Minsk
ch|1|Schweiz|Switzerland|Bern
cy|2|Zypern|Cyprus|Nikosia|Nicosia
cz|1|Tschechien|Czechia|Prag|Prague
de|1|Deutschland|Germany|Berlin
dk|1|Dänemark|Denmark|Kopenhagen|Copenhagen
ee|2|Estland|Estonia|Tallinn
es|1|Spanien|Spain|Madrid
fi|1|Finnland|Finland|Helsinki
fr|1|Frankreich|France|Paris
gb|1|Vereinigtes Königreich|United Kingdom|London
gr|1|Griechenland|Greece|Athen|Athens
hr|1|Kroatien|Croatia|Zagreb
hu|2|Ungarn|Hungary|Budapest
ie|1|Irland|Ireland|Dublin
is|2|Island|Iceland|Reykjavík
it|1|Italien|Italy|Rom|Rome
li|3|Liechtenstein|Liechtenstein|Vaduz
lt|2|Litauen|Lithuania|Vilnius
lu|2|Luxemburg|Luxembourg|Luxemburg|Luxembourg
lv|2|Lettland|Latvia|Riga
mc|3|Monaco|Monaco|Monaco
md|3|Moldau|Moldova|Chișinău
me|3|Montenegro|Montenegro|Podgorica
mk|2|Nordmazedonien|North Macedonia|Skopje
mt|2|Malta|Malta|Valletta
nl|1|Niederlande|Netherlands|Amsterdam
no|1|Norwegen|Norway|Oslo
pl|1|Polen|Poland|Warschau|Warsaw
pt|1|Portugal|Portugal|Lissabon|Lisbon
ro|2|Rumänien|Romania|Bukarest|Bucharest
rs|2|Serbien|Serbia|Belgrad|Belgrade
ru|1|Russland|Russia|Moskau|Moscow
se|1|Schweden|Sweden|Stockholm
si|2|Slowenien|Slovenia|Ljubljana
sk|2|Slowakei|Slovakia|Bratislava
sm|3|San Marino|San Marino|San Marino
ua|1|Ukraine|Ukraine|Kyjiw (Kiew)|Kyiv
va|2|Vatikanstadt|Vatican City|Vatikanstadt|Vatican City
xk|3|Kosovo|Kosovo|Pristina`,
    africa: `
ao|3|Angola|Angola|Luanda
bf|3|Burkina Faso|Burkina Faso|Ouagadougou
bi|3|Burundi|Burundi|Gitega
bj|3|Benin|Benin|Porto-Novo
bw|3|Botsuana|Botswana|Gaborone
cd|3|Demokratische Republik Kongo|Democratic Republic of the Congo|Kinshasa
cf|3|Zentralafrikanische Republik|Central African Republic|Bangui
cg|3|Republik Kongo|Republic of the Congo|Brazzaville
ci|2|Elfenbeinküste|Ivory Coast|Yamoussoukro
cm|2|Kamerun|Cameroon|Yaoundé
cv|3|Kap Verde|Cape Verde|Praia
dj|3|Dschibuti|Djibouti|Dschibuti|Djibouti
dz|2|Algerien|Algeria|Algier|Algiers
eg|1|Ägypten|Egypt|Kairo|Cairo
er|3|Eritrea|Eritrea|Asmara
et|2|Äthiopien|Ethiopia|Addis Abeba|Addis Ababa
ga|3|Gabun|Gabon|Libreville
gh|2|Ghana|Ghana|Accra
gm|3|Gambia|The Gambia|Banjul
gn|3|Guinea|Guinea|Conakry
gq|3|Äquatorialguinea|Equatorial Guinea|Ciudad de la Paz (bis 2026 Malabo)|Ciudad de la Paz (Malabo until 2026)
gw|3|Guinea-Bissau|Guinea-Bissau|Bissau
ke|1|Kenia|Kenya|Nairobi
km|3|Komoren|Comoros|Moroni
lr|3|Liberia|Liberia|Monrovia
ls|3|Lesotho|Lesotho|Maseru
ly|2|Libyen|Libya|Tripolis|Tripoli
ma|1|Marokko|Morocco|Rabat
mg|2|Madagaskar|Madagascar|Antananarivo
ml|3|Mali|Mali|Bamako
mr|3|Mauretanien|Mauritania|Nouakchott
mu|3|Mauritius|Mauritius|Port Louis
mw|3|Malawi|Malawi|Lilongwe
mz|3|Mosambik|Mozambique|Maputo
na|2|Namibia|Namibia|Windhoek|Windhoek
ne|3|Niger|Niger|Niamey
ng|2|Nigeria|Nigeria|Abuja
rw|3|Ruanda|Rwanda|Kigali
sc|2|Seychellen|Seychelles|Victoria
sd|3|Sudan|Sudan|Khartum|Khartoum
sl|3|Sierra Leone|Sierra Leone|Freetown
sn|2|Senegal|Senegal|Dakar
so|2|Somalia|Somalia|Mogadischu|Mogadishu
ss|3|Südsudan|South Sudan|Juba
st|3|São Tomé und Príncipe|São Tomé and Príncipe|São Tomé
sz|3|Eswatini|Eswatini|Mbabane
td|3|Tschad|Chad|N’Djamena
tg|3|Togo|Togo|Lomé
tn|2|Tunesien|Tunisia|Tunis
tz|2|Tansania|Tanzania|Dodoma
ug|2|Uganda|Uganda|Kampala
za|1|Südafrika|South Africa|Pretoria, Kapstadt und Bloemfontein|Pretoria, Cape Town and Bloemfontein
zm|3|Sambia|Zambia|Lusaka
zw|3|Simbabwe|Zimbabwe|Harare`,
    asia: `
ae|2|Vereinigte Arabische Emirate|United Arab Emirates|Abu Dhabi
af|2|Afghanistan|Afghanistan|Kabul
am|2|Armenien|Armenia|Jerewan|Yerevan
az|2|Aserbaidschan|Azerbaijan|Baku
bd|2|Bangladesch|Bangladesh|Dhaka
bh|3|Bahrain|Bahrain|Manama
bn|3|Brunei|Brunei|Bandar Seri Begawan
bt|2|Bhutan|Bhutan|Thimphu
cn|1|China|China|Peking|Beijing
ge|2|Georgien|Georgia|Tiflis|Tbilisi
id|2|Indonesien|Indonesia|Jakarta
il|1|Israel|Israel|Jerusalem (international umstritten)|Jerusalem (disputed internationally)
in|1|Indien|India|Neu-Delhi|New Delhi
iq|2|Irak|Iraq|Bagdad|Baghdad
ir|2|Iran|Iran|Teheran|Tehran
jo|3|Jordanien|Jordan|Amman
jp|1|Japan|Japan|Tokio|Tokyo
kg|3|Kirgisistan|Kyrgyzstan|Bischkek|Bishkek
kh|2|Kambodscha|Cambodia|Phnom Penh
kp|2|Nordkorea|North Korea|Pjöngjang|Pyongyang
kr|1|Südkorea|South Korea|Seoul
kw|3|Kuwait|Kuwait|Kuwait-Stadt|Kuwait City
kz|2|Kasachstan|Kazakhstan|Astana
la|3|Laos|Laos|Vientiane
lb|2|Libanon|Lebanon|Beirut
lk|2|Sri Lanka|Sri Lanka|Sri Jayewardenepura Kotte
mm|3|Myanmar|Myanmar|Naypyidaw
mn|2|Mongolei|Mongolia|Ulaanbaatar
mv|3|Malediven|Maldives|Malé
my|2|Malaysia|Malaysia|Kuala Lumpur
np|1|Nepal|Nepal|Kathmandu
om|3|Oman|Oman|Maskat|Muscat
ph|2|Philippinen|Philippines|Manila
pk|2|Pakistan|Pakistan|Islamabad
ps|2|Palästina|Palestine|Ramallah (Sitz der Verwaltung)|Ramallah (seat of administration)
qa|2|Katar|Qatar|Doha
sa|1|Saudi-Arabien|Saudi Arabia|Riad|Riyadh
sg|2|Singapur|Singapore|Singapur|Singapore
sy|3|Syrien|Syria|Damaskus|Damascus
th|1|Thailand|Thailand|Bangkok
tj|3|Tadschikistan|Tajikistan|Duschanbe|Dushanbe
tl|3|Osttimor|Timor-Leste|Dili
tm|3|Turkmenistan|Turkmenistan|Aschgabat|Ashgabat
tr|1|Türkei|Türkiye|Ankara
tw|2|Taiwan|Taiwan|Taipeh|Taipei
uz|3|Usbekistan|Uzbekistan|Taschkent|Tashkent
vn|1|Vietnam|Vietnam|Hanoi
ye|3|Jemen|Yemen|Sanaa|Sana’a`,
    america: `
ag|3|Antigua und Barbuda|Antigua and Barbuda|Saint John’s
ar|1|Argentinien|Argentina|Buenos Aires
bb|3|Barbados|Barbados|Bridgetown
bo|2|Bolivien|Bolivia|Sucre (Regierungssitz La Paz)|Sucre (seat of government La Paz)
br|1|Brasilien|Brazil|Brasília
bs|2|Bahamas|The Bahamas|Nassau
bz|3|Belize|Belize|Belmopan
ca|1|Kanada|Canada|Ottawa
cl|2|Chile|Chile|Santiago de Chile|Santiago
co|2|Kolumbien|Colombia|Bogotá
cr|2|Costa Rica|Costa Rica|San José
cu|1|Kuba|Cuba|Havanna|Havana
dm|3|Dominica|Dominica|Roseau
do|2|Dominikanische Republik|Dominican Republic|Santo Domingo
ec|2|Ecuador|Ecuador|Quito
gd|3|Grenada|Grenada|Saint George’s
gt|3|Guatemala|Guatemala|Guatemala-Stadt|Guatemala City
gy|3|Guyana|Guyana|Georgetown
hn|3|Honduras|Honduras|Tegucigalpa
ht|3|Haiti|Haiti|Port-au-Prince
jm|1|Jamaika|Jamaica|Kingston
kn|3|St. Kitts und Nevis|Saint Kitts and Nevis|Basseterre
lc|3|St. Lucia|Saint Lucia|Castries
mx|1|Mexiko|Mexico|Mexiko-Stadt|Mexico City
ni|3|Nicaragua|Nicaragua|Managua
pa|2|Panama|Panama|Panama-Stadt|Panama City
pe|2|Peru|Peru|Lima
py|3|Paraguay|Paraguay|Asunción
sr|3|Suriname|Suriname|Paramaribo
sv|3|El Salvador|El Salvador|San Salvador
tt|2|Trinidad und Tobago|Trinidad and Tobago|Port of Spain
us|1|Vereinigte Staaten (USA)|United States (USA)|Washington, D.C.
uy|2|Uruguay|Uruguay|Montevideo
vc|3|St. Vincent und die Grenadinen|Saint Vincent and the Grenadines|Kingstown
ve|2|Venezuela|Venezuela|Caracas`,
    oceania: `
au|1|Australien|Australia|Canberra
fj|2|Fidschi|Fiji|Suva
fm|3|Mikronesien|Micronesia|Palikir
ki|3|Kiribati|Kiribati|South Tarawa
mh|3|Marshallinseln|Marshall Islands|Majuro
nr|3|Nauru|Nauru|Yaren (Regierungssitz)|Yaren (seat of government)
nz|1|Neuseeland|New Zealand|Wellington
pg|2|Papua-Neuguinea|Papua New Guinea|Port Moresby
pw|3|Palau|Palau|Ngerulmud
sb|3|Salomonen|Solomon Islands|Honiara
to|3|Tonga|Tonga|Nukuʻalofa
tv|3|Tuvalu|Tuvalu|Funafuti
vu|3|Vanuatu|Vanuatu|Port Vila
ws|3|Samoa|Samoa|Apia`,
  };
  const countries = [];
  for (const [region, text] of Object.entries(DATA)) for (const line of text.trim().split('\n')) {
    const [code, level, de, en, capDe, capEn] = line.split('|');
    countries.push({ code, level: Number(level), region, de, en, capital: { de: capDe, en: capEn || capDe } });
  }

  // (Nearly) identical flags: never offered against each other, nobody could tell the right one
  const twins = ['id mc', 'ro td', 'lu nl'].map(s => s.split(' '));

  // Look-alikes: wrong answers on the hardest level
  const similar = `
fi se dk no is|td ro ad md be|id mc pl sg at|lu nl hr py fr|ru si sk rs cz|ie ci it in ne|it mx hu bg|at lv lb pe ca|de be lt
au nz fj tv|ml sn gn cm gh|gh gw bj bf bo st|et bo gh lt mm|cg tz na cd kn tt|co ec ve am|ro md ad ve|hn ni sv gt ar|uy gr ar il
jo ps sd kw ae|eg iq sy ye|ly af jo ke|us lr my|cl cu cz ph tw|cu ph ss bs|tn tr ma|tr tn vn cn|pk mr dz sa mv tm|az uz tm|ch to ge dk
qa bh|bd jp pw la|cn vn ma kg|cr th kp nl|kh la li ht|bw rw gm ga|sl ga uz ls|ls sz ke mw|zw ug mz ao|za vu gy ss jm|bb vc lc bs
ag gd dm|pg tl sb er|fm so pw nr|ws tw mm to|mh sb nr sc|kz pw rw|bt lk bn|al me mk rs|by bg hu om mg|tj ir hu bg|gq mz km dj
np kh kp|pa do cl cr|es pt ad me|cv nr ba xk|xk ba cy|va ad cy mt|bz gt ni|ki ag mh|ar gt sm sv|bi dm jm|cf mu za|zm mr sa|sr bf tg|do pa ht
br mr dm|kr jp cy|mn az ro|mw ke ly|ua se kz|ee bw lt|gb au is|ng sl ie|sm sl ar|tg lr bj|mt va mc|er mz sc|ge gb dk|az ga gm|in ne ir tj`
    .trim().split(/[|\n]/).map(s => s.trim().split(' '));

  // How to tell look-alikes apart (shown in the lookup and after a wrong answer)
  const hints = [
    ['ro td', 'Rumänien und der Tschad haben fast die gleiche Flagge. Nur das Blau des Tschad ist etwas dunkler.', 'Romania and Chad have almost the same flag. Only Chad’s blue is a little darker.'],
    ['id mc', 'Indonesien und Monaco haben die gleichen Farben. Nur das Format ist anders: Die Flagge von Monaco ist weniger breit.', 'Indonesia and Monaco use the same colours. Only the shape differs: Monaco’s flag is less wide.'],
    ['pl id', 'Polen ist oben weiß und unten rot, Indonesien genau umgekehrt.', 'Poland is white above red, Indonesia is the other way round.'],
    ['lu nl', 'Luxemburg hat ein helles Blau, die Niederlande ein dunkles.', 'Luxembourg has a light blue, the Netherlands a dark one.'],
    ['ie ci', 'Irland beginnt links mit Grün, die Elfenbeinküste mit Orange.', 'Ireland starts with green on the left, Ivory Coast with orange.'],
    ['au nz', 'Australien hat weiße Sterne und einen großen unter dem Union Jack. Neuseeland hat vier rote Sterne.', 'Australia has white stars and a big one below the Union Jack. New Zealand has four red stars.'],
    ['si sk', 'Im Wappen der Slowakei steht ein Doppelkreuz, in dem von Slowenien ein Berg mit drei Sternen darüber.', 'Slovakia’s coat of arms shows a double cross, Slovenia’s a mountain with three stars above it.'],
    ['no is', 'Norwegen hat ein blaues Kreuz auf Rot, Island ein rotes Kreuz auf Blau.', 'Norway has a blue cross on red, Iceland a red cross on blue.'],
    ['ml sn', 'Beide sind grün, gelb und rot. Senegal hat in der Mitte einen grünen Stern, Mali keinen.', 'Both are green, yellow and red. Senegal has a green star in the middle, Mali has none.'],
    ['ml gn', 'Mali beginnt links mit Grün, Guinea mit Rot.', 'Mali starts with green on the left, Guinea with red.'],
    ['co ec', 'Ecuador trägt sein Wappen in der Mitte, Kolumbien hat kein Wappen.', 'Ecuador has its coat of arms in the middle, Colombia has none.'],
    ['co ve', 'Bei Kolumbien ist der gelbe Streifen doppelt so breit. Venezuela hat gleich breite Streifen und einen Bogen aus Sternen.', 'Colombia’s yellow stripe is twice as wide. Venezuela has equal stripes and an arc of stars.'],
    ['jo ps', 'Jordanien hat einen weißen Stern im roten Dreieck, Palästina nicht.', 'Jordan has a white star in the red triangle, Palestine does not.'],
    ['eg ye', 'Ägypten hat einen goldenen Adler in der Mitte, beim Jemen ist der weiße Streifen leer.', 'Egypt has a golden eagle in the middle, Yemen’s white stripe is empty.'],
    ['iq sy', 'Der Irak ist oben rot und trägt eine grüne Schrift. Syrien ist oben grün und hat drei rote Sterne.', 'Iraq is red at the top with green writing. Syria is green at the top with three red stars.'],
    ['hn ni', 'Honduras hat fünf Sterne in der Mitte, Nicaragua ein Dreieck im Kreis.', 'Honduras has five stars in the middle, Nicaragua a triangle in a circle.'],
    ['ni sv', 'Beide tragen ein Dreieck im Wappen. Bei El Salvador liegen Fahnen und ein grüner Kranz darum.', 'Both have a triangle in their emblem. El Salvador’s is surrounded by flags and a green wreath.'],
    ['qa bh', 'Katar ist weinrot und hat neun weiße Zacken, Bahrain ist rot und hat fünf.', 'Qatar is maroon with nine white points, Bahrain is red with five.'],
    ['at lv', 'Österreich ist hellrot mit gleich breiten Streifen. Lettland ist dunkelrot, der weiße Streifen ist schmaler.', 'Austria is bright red with equal stripes. Latvia is dark red and its white stripe is narrower.'],
    ['in ne', 'Indien hat ein blaues Rad in der Mitte, Niger eine orange Scheibe.', 'India has a blue wheel in the middle, Niger an orange disc.'],
    ['us lr', 'Liberia hat nur einen Stern, die USA haben fünfzig.', 'Liberia has only one star, the United States have fifty.'],
    ['us my', 'Malaysia hat im blauen Feld einen gelben Halbmond mit Stern.', 'Malaysia has a yellow crescent and star in the blue field.'],
    ['it mx', 'Mexiko hat in der Mitte einen Adler mit Schlange, Italien nichts.', 'Mexico has an eagle with a snake in the middle, Italy has nothing.'],
    ['it hu', 'Die gleichen Farben: bei Italien senkrecht, bei Ungarn waagerecht.', 'The same colours: vertical for Italy, horizontal for Hungary.'],
    ['tn tr', 'Bei Tunesien liegen Halbmond und Stern in einem weißen Kreis, bei der Türkei direkt auf Rot.', 'Tunisia’s crescent and star sit in a white circle, Türkiye’s directly on red.'],
    ['bd pw', 'Bangladesch hat einen roten Kreis auf Grün, Palau einen gelben auf Hellblau.', 'Bangladesh has a red disc on green, Palau a yellow one on light blue.'],
    ['be de', 'Beide sind schwarz, gelb und rot: Belgien senkrecht, Deutschland waagerecht mit Gold unten.', 'Both are black, yellow and red: Belgium vertical, Germany horizontal with gold at the bottom.'],
    ['cr th', 'Bei Thailand ist der breite Streifen in der Mitte blau, bei Costa Rica rot.', 'Thailand’s wide middle stripe is blue, Costa Rica’s is red.'],
    ['md ad', 'Moldau trägt einen Adler, Andorra ein viergeteiltes Wappen.', 'Moldova shows an eagle, Andorra a shield in four parts.'],
    ['cl cz', 'Tschechien hat ein blaues Dreieck, Chile ein blaues Feld mit Stern.', 'Czechia has a blue triangle, Chile a blue field with a star.'],
    ['cn vn', 'China hat einen großen und vier kleine Sterne links oben, Vietnam einen großen in der Mitte.', 'China has one big and four small stars in the corner, Vietnam one big star in the middle.'],
  ].map(([codes, de, en]) => ({ codes: codes.split(' '), de, en }));

  root.FlagData = { countries, regions: Object.keys(DATA), twins, similar, hints };
})(typeof self !== 'undefined' ? self : globalThis);
