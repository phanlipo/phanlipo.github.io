/* The special days of the app "Tag des …" (special-days/), hand-picked. Sources: the lists of commemoration and action
   days in the German and of food days in the English Wikipedia, plus well-known unofficial days
   (cross-checked with feiertage-deutschland.de and karrierebibel.de where those list them).
   One line per day:  when topic origin | German name | English name | German note | English note   (notes are optional)
     when    MM-DD              the same date every year
             MM/n/w             n-th weekday of the month (w: 0 = Sunday … 6 = Saturday; n = -1: the last one)
             MM/end             last day of the month
             E+n                n days after Easter Sunday (E-n: before)
             10/-1/w            World Savings Day only: last Monday-to-Friday day before 31 October
             A+n                n days after the first Sunday in Advent (A-n: before)
             Y+n                n-th day of the year
     topic   food nature culture science health people fun memory
     origin  int = international, un = United Nations and their organisations, eu = Europe, de = Germany, us = USA,
             uk = United Kingdom
   Order within a day in the app: remembrance first, then days on changing dates, then the order here. The first one leads the lists. */
window.SPECIAL_DAYS = `
01-01 people int|Neujahr und Weltfriedenstag|New Year’s Day and World Day of Peace|Den Weltfriedenstag am 1. Januar begeht die katholische Kirche; der Friedenstag der Vereinten Nationen ist am 21. September.|The Catholic Church marks the World Day of Peace on 1 January; the one of the United Nations is on 21 September.
01-02 culture us|Tag der Science-Fiction|Science Fiction Day|Am 2. Januar feiert man den Geburtstag, den der Autor Isaac Asimov für sich angab.|2 January is the birthday the author Isaac Asimov chose for himself.
01-03 fun us|Tag des Trinkhalms|Drinking Straw Day|Am 3. Januar 1888 bekam Marvin Stone das Patent auf den Trinkhalm aus Papier.|On 3 January 1888 Marvin Stone received the patent for the paper drinking straw.
01-04 people un|Welt-Braille-Tag|World Braille Day|Geburtstag von Louis Braille, der die Blindenschrift erfand.|Birthday of Louis Braille, who invented the writing system for blind people.
01-05 food us|Tag der Schlagsahne|Whipped Cream Day
01-06 culture int|Heilige Drei Könige|Epiphany
01-06 culture int|Sherlock-Holmes-Tag|Sherlock Holmes Day|Fans legen den Geburtstag des Detektivs auf den 6. Januar.|Fans have settled on 6 January as the detective’s birthday.
01-07 fun us|Tag des alten Steins|Old Rock Day
01-08 fun us|Tag des Schaumbads|Bubble Bath Day
01-09 science us|Tag der statischen Elektrizität|Static Electricity Day
01-10 culture int|Tag der Blockflöte|Day of the Recorder
01-11 food de|Tag des deutschen Apfels|German Apple Day|Seit 2010, ins Leben gerufen von den deutschen Obsterzeugern.|Since 2010, started by the German fruit growers.
01-12 people us|Küss-einen-Rothaarigen-Tag|Kiss a Ginger Day
01-13 fun us|Tag der Quietscheente|Rubber Duckie Day
01-14 science un|Welttag der Logik|World Logic Day
01-14 nature us|Verkleide-dein-Haustier-Tag|Dress Up Your Pet Day
01-15 fun us|Tag des Hutes|Hat Day
01-15 food us|Tag des Bagels|Bagel Day
01-16 fun us|Tag des Drachen|Appreciate a Dragon Day
01-17 food int|Tag der italienischen Küche|International Day of Italian Cuisines
01-18 culture us|Tag von Winnie Puuh|Winnie the Pooh Day|Geburtstag des Autors A. A. Milne.|Birthday of the author A. A. Milne.
01-18 fun int|Tag des Schneemanns|World Day of the Snowman
01-19 food us|Tag des Popcorns|Popcorn Day
01-20 nature int|Tag der Pinguine|Penguin Awareness Day
01-20 food us|Tag der Käseliebhaber|Cheese Lovers Day
01/3/0 people int|Weltreligionstag|World Religion Day
01/3/6 culture de|Tag des deutschen Schlagers|Day of German Schlager Music
01-21 people int|Weltknuddeltag|National Hugging Day|1986 vom amerikanischen Pfarrer Kevin Zaborney erfunden.|Invented in 1986 by the American pastor Kevin Zaborney.
01-21 fun int|Tag der Jogginghose|International Sweatpants Day
01-22 people de|Deutsch-Französischer Tag|Franco-German Day|Erinnert an den Élysée-Vertrag vom 22. Januar 1963.|Recalls the Élysée Treaty of 22 January 1963.
01-23 culture us|Tag der Handschrift|National Handwriting Day
01-23 food us|Tag des Pie|Pie Day
01-24 people un|Internationaler Tag der Bildung|International Day of Education
01-25 fun us|Tag des Gegenteils|Opposite Day
01-26 science un|Internationaler Tag der sauberen Energie|International Day of Clean Energy
01-26 people int|Weltzolltag|International Customs Day
01-27 memory int|Tag des Gedenkens an die Opfer des Nationalsozialismus|International Holocaust Remembrance Day|Am 27. Januar 1945 wurde das Konzentrationslager Auschwitz befreit.|On 27 January 1945 the Auschwitz concentration camp was liberated.
01-28 science eu|Europäischer Datenschutztag|Data Protection Day
01-28 fun int|Internationaler LEGO-Tag|International LEGO Day
01-29 fun us|Tag des Puzzles|National Puzzle Day
01-30 health un|Welttag der vernachlässigten Tropenkrankheiten|World Neglected Tropical Diseases Day
01-30 food us|Tag des Croissants|Croissant Day
01-31 fun us|Tag des Gorillakostüms|National Gorilla Suit Day
01-31 nature int|Tag des Zebras|International Zebra Day
02-01 people int|World Hijab Day|World Hijab Day
02-01 people int|No Hijab Day|No Hijab Day
02-02 nature un|Welttag der Feuchtgebiete|World Wetlands Day
02-02 nature us|Murmeltiertag|Groundhog Day|Sieht das Murmeltier seinen Schatten, dauert der Winter der Legende nach noch sechs Wochen.|If the groundhog sees its shadow, legend says winter lasts six more weeks.
02-03 food us|Tag des Karottenkuchens|Carrot Cake Day
02-04 health int|Weltkrebstag|World Cancer Day
02-04 people un|Internationaler Tag der Geschwisterlichkeit aller Menschen|International Day of Human Fraternity
02-05 food int|Welt-Nutella-Tag|World Nutella Day
02-06 people un|Internationaler Tag gegen weibliche Genitalverstümmelung|International Day of Zero Tolerance for Female Genital Mutilation
02-07 science int|Tag des Periodensystems|Periodic Table Day
02-08 fun us|Tag des Drachensteigens|Kite Flying Day
02-09 culture un|Welttag der griechischen Sprache|World Greek Language Day
02-09 food us|Tag der Pizza|Pizza Day
02-10 food un|Welttag der Hülsenfrüchte|World Pulses Day
02-10 people de|Tag der Kinderhospizarbeit|Children’s Hospice Day
02-10 nature un|Internationaler Tag des Arabischen Leoparden|International Day of the Arabian Leopard
02-10 fun us|Tag des Regenschirms|Umbrella Day
02-11 science un|Internationaler Tag der Frauen und Mädchen in der Wissenschaft|International Day of Women and Girls in Science
02-11 people eu|Europäischer Tag des Notrufs 112|European 112 Day|Passend zur Nummer: 11.2.|The date fits the number: 11/2.
02-12 science int|Darwin-Tag|Darwin Day|Geburtstag von Charles Darwin (1809).|Birthday of Charles Darwin (1809).
02-12 people int|Internationaler Tag gegen den Einsatz von Kindersoldaten|International Day against the Use of Child Soldiers
02-13 culture un|Welttag des Radios|World Radio Day
02-14 people int|Valentinstag|Valentine’s Day
02-15 health int|Internationaler Kinderkrebstag|International Childhood Cancer Day
02-15 nature int|Tag des Regenwurms|Earthworm Day
02-16 food us|Tag der Mandel|Almond Day
02-17 people us|Tag der kleinen Nettigkeiten|Random Acts of Kindness Day
02-17 nature int|Tag der Katze|Cat Day|In Italien und Polen feiert man die Katzen an diesem Tag, international am 8. August.|Italy and Poland celebrate cats on this day, the international day is 8 August.
02-18 science us|Tag der Batterie|Battery Day|Geburtstag von Alessandro Volta (1745).|Birthday of Alessandro Volta (1745).
02-18 science us|Pluto-Tag|Pluto Day|Am 18. Februar 1930 entdeckte Clyde Tombaugh den Pluto.|Clyde Tombaugh discovered Pluto on 18 February 1930.
02-19 food us|Tag der Pfefferminzschokolade|Chocolate Mint Day
02-20 people un|Welttag der sozialen Gerechtigkeit|World Day of Social Justice
02-20 nature us|Tag der Liebe zum Haustier|Love Your Pet Day
02-20 food de|Tag des Toast Hawaii|Toast Hawaii Day (Germany)
02-21 culture un|Internationaler Tag der Muttersprache|International Mother Language Day
02-21 people int|Weltgästeführertag|International Tourist Guide Day
02-22 people int|Thinking Day der Pfadfinderinnen und Pfadfinder|World Thinking Day|Gemeinsamer Geburtstag von Robert und Olave Baden-Powell.|Shared birthday of Robert and Olave Baden-Powell.
02-22 food us|Tag der Margarita|Margarita Day
02-22 food de|Tag der Weißwurst|Weisswurst Day (Germany)
02-23 food us|Tag des Bananenbrots|Banana Bread Day
02-24 food us|Tag der Tortilla-Chips|Tortilla Chip Day
02-25 food us|Tag der Muschelsuppe|Clam Chowder Day
02-26 culture us|Erzähl-ein-Märchen-Tag|Tell a Fairy Tale Day
02-26 food us|Tag der Pistazie|Pistachio Day
02-27 nature int|Welttag der Eisbären|International Polar Bear Day
02-28 fun us|Tag der Zahnfee|Tooth Fairy Day
02/end health int|Tag der Seltenen Erkrankungen|Rare Disease Day|Am 29. Februar, dem seltensten Tag, sonst am 28.|On 29 February, the rarest day, otherwise on the 28th.
02-29 people int|Equal Care Day|Equal Care Day|Für faire Verteilung der Sorgearbeit – der Tag, der wie diese Arbeit oft übersehen wird.|For sharing care work fairly – a day that, like this work, is often overlooked.
02-29 fun int|Schalttag|Leap Day|Den 29. Februar gibt es nur in Schaltjahren.|29 February only exists in leap years.
03-01 people un|Null-Diskriminierungs-Tag|Zero Discrimination Day
03-01 people int|Welttag der Komplimente|World Compliment Day
03-01 nature un|Welttag des Seegrases|World Seagrass Day
03-02 food us|Tag der Bananencremetorte|Banana Cream Pie Day
03-03 nature un|Welttag des Artenschutzes|World Wildlife Day
03-03 health un|Welttag des Hörens|World Hearing Day
03-04 culture us|Tag der Grammatik|National Grammar Day
03-05 people un|Internationaler Tag der Abrüstung|International Day for Disarmament and Non-Proliferation Awareness
03-06 health eu|Europäischer Tag der Logopädie|European Day of Speech and Language Therapy
03-07 health de|Tag der gesunden Ernährung|Healthy Nutrition Day
03-08 people un|Internationaler Frauentag|International Women’s Day
03-09 food us|Tag des Fleischklößchens|Meatball Day
03-10 people un|Internationaler Tag der Richterinnen|International Day of Women Judges
03-10 culture int|Tag des Dudelsacks|International Bagpipe Day
03-10 fun int|Mario-Tag|Mario Day|Mar10 liest sich wie Mario.|Mar10 reads like Mario.
03-11 memory eu|Europäischer Gedenktag für die Opfer des Terrorismus|European Day of Remembrance of Victims of Terrorism
03-12 people int|Welttag gegen Internetzensur|World Day Against Cyber Censorship
03-12 nature us|Pflanz-eine-Blume-Tag|Plant a Flower Day
03-13 fun us|Tag des Ohrenschützers|Earmuff Day
03-14 science un|Internationaler Tag der Mathematik (Pi-Tag)|International Day of Mathematics (Pi Day)|Amerikanisch geschrieben ist das Datum 3/14 – der Anfang der Kreiszahl Pi.|Written the American way the date is 3/14 – the start of the number pi.
03-14 nature int|Weltstaudammtag|International Day of Action for Rivers
03/2/4 health int|Weltnierentag|World Kidney Day
03/-1/6 nature int|Earth Hour|Earth Hour|Eine Stunde lang gehen abends weltweit die Lichter aus. In manchen Jahren schon am vorletzten Samstag.|Lights go out around the world for one hour in the evening. In some years on the second to last Saturday.
03-15 people int|Weltverbrauchertag|World Consumer Rights Day
03-15 health de|Tag der Rückengesundheit|Back Health Day
03-15 people un|Internationaler Tag zur Bekämpfung der Islamophobie|International Day to Combat Islamophobia
03-16 nature int|Tag des Pandas|National Panda Day
03-17 people int|St. Patrick’s Day|St Patrick’s Day
03-18 nature int|Weltrecyclingtag|Global Recycling Day
03-18 people de|Tag der Demokratiegeschichte|Day of the History of Democracy
03-19 fun int|Tag des Lachens|Let’s Laugh Day
03-20 people un|Internationaler Tag des Glücks|International Day of Happiness
03-20 nature int|Weltspatzentag|World Sparrow Day
03-20 culture int|Weltgeschichtentag|World Storytelling Day
03-20 health int|Welt-Mundgesundheitstag|World Oral Health Day
03-21 nature un|Internationaler Tag des Waldes|International Day of Forests
03-21 people un|Internationaler Tag gegen Rassismus|International Day for the Elimination of Racial Discrimination
03-21 health un|Welt-Down-Syndrom-Tag|World Down Syndrome Day|21.3.: Beim Down-Syndrom ist das 21. Chromosom dreifach vorhanden.|21/3: in Down syndrome chromosome 21 is present three times.
03-21 culture un|Welttag der Poesie|World Poetry Day
03-21 culture int|Welttag des Puppenspiels|World Puppetry Day
03-21 nature un|Welttag der Gletscher|World Day for Glaciers
03-22 nature un|Weltwassertag|World Water Day
03-22 people de|Tag der Kriminalitätsopfer|Crime Victims’ Day
03-23 science un|Welttag der Meteorologie|World Meteorological Day
03-23 food us|Tag der Chips mit Dip|Chips and Dip Day
03-24 health un|Welttuberkulosetag|World Tuberculosis Day|Am 24. März 1882 gab Robert Koch die Entdeckung des Erregers bekannt.|On 24 March 1882 Robert Koch announced the discovery of the pathogen.
03-25 memory un|Internationaler Tag des Gedenkens an die Opfer der Sklaverei|International Day of Remembrance of the Victims of Slavery
03-25 culture int|Tolkien-Lesetag|Tolkien Reading Day
03-25 food int|Tag der Waffel|Waffle Day|Kommt aus Schweden, wo der Tag Våffeldagen heißt.|Comes from Sweden, where it is called Våffeldagen.
03-26 health int|Purple Day (Epilepsie)|Purple Day (epilepsy)
03-27 culture int|Welttag des Theaters|World Theatre Day
03-27 food int|Internationaler Tag des Whiskys|International Whisk(e)y Day
03-28 nature int|Ehrentag des Unkrauts|Weed Appreciation Day
03-28 food int|Internationaler Tag der Salami|International Saucisson Day
Y+88 culture int|Welttag des Klaviers|World Piano Day|Der 88. Tag des Jahres, weil ein Klavier 88 Tasten hat.|The 88th day of the year, because a piano has 88 keys.
03-29 fun int|Tag der Meerjungfrau|International Mermaid Day
03-30 nature un|Internationaler Tag der Müllvermeidung|International Day of Zero Waste
03-30 health int|Internationaler Tag der Bipolaren Störung|World Bipolar Day
03-30 fun us|Tag des Bleistifts|Pencil Day
03-31 people int|Transgender Day of Visibility|Transgender Day of Visibility
03-31 science int|Welt-Backup-Tag|World Backup Day|Einen Tag vor dem 1. April die eigenen Daten sichern.|Back up your data one day before April Fools’ Day.
04-01 fun int|Tag der Aprilscherze|April Fools’ Day
04/1/3 people de|Tag der älteren Generation|Day of the Older Generation
04/3/6 culture int|Record Store Day|Record Store Day|Aktionstag der unabhängigen Plattenläden.|Celebrates independent record shops.
04/4/4 people int|Girls’ Day und Boys’ Day|Girls’ Day|In Deutschland gibt es einzelne Jahre mit anderem Termin.|In Germany some years have a different date.
04-02 culture int|Internationaler Kinderbuchtag|International Children’s Book Day|Geburtstag von Hans Christian Andersen (1805).|Birthday of Hans Christian Andersen (1805).
04-02 health un|Welt-Autismus-Tag|World Autism Awareness Day
04-03 fun int|Welt-Party-Tag|World Party Day
04-03 nature us|Finde-einen-Regenbogen-Tag|Find a Rainbow Day
04-04 people un|Tag der Aufklärung über Minengefahr|International Day for Mine Awareness
04-04 nature int|Weltrattentag|World Rat Day
04-05 people un|Internationaler Tag des Gewissens|International Day of Conscience
04-05 food us|Tag des Karamells|Caramel Day
04-06 people un|Internationaler Tag des Sports|International Day of Sport for Development and Peace
04-06 people int|Internationaler Tag der Asexualität|International Asexuality Day
04-07 memory un|Gedenktag an den Völkermord an den Tutsi in Ruanda|Day of Reflection on the 1994 Genocide against the Tutsi in Rwanda
04-07 health un|Weltgesundheitstag|World Health Day
04-07 nature int|Internationaler Bibertag|International Beaver Day
04-08 people int|Internationaler Tag der Roma|International Romani Day
04-09 fun us|Tag des Einhorns|Unicorn Day
04-10 people int|Tag der Geschwister|Siblings Day
04-11 health int|Welt-Parkinson-Tag|World Parkinson’s Day
04-11 nature us|Tag des Haustiers|National Pet Day
04-12 science un|Internationaler Tag der bemannten Raumfahrt|International Day of Human Space Flight|Am 12. April 1961 flog Juri Gagarin als erster Mensch ins All.|On 12 April 1961 Yuri Gagarin became the first human in space.
04-12 food us|Tag des gegrillten Käsesandwichs|Grilled Cheese Sandwich Day
04-13 fun us|Scrabble-Tag|Scrabble Day|Geburtstag des Erfinders Alfred Mosher Butts (1899).|Birthday of its inventor Alfred Mosher Butts (1899).
04-14 health un|Welttag der Chagas-Krankheit|World Chagas Disease Day
04-14 nature us|Tag des Delfins|National Dolphin Day
04-15 culture un|Welttag der Kunst|World Art Day|Geburtstag von Leonardo da Vinci (1452).|Birthday of Leonardo da Vinci (1452).
04-16 health int|Welttag der Stimme|World Voice Day
04-17 health int|Welttag der Hämophilie|World Haemophilia Day
04-17 food int|Welttag des Malbec|Malbec World Day
04-18 culture un|Internationaler Denkmaltag|International Day for Monuments and Sites
04-18 science int|Weltamateurfunktag|World Amateur Radio Day
04-19 science int|Fahrradtag (Bicycle Day)|Bicycle Day|Am 19. April 1943 fuhr der Chemiker Albert Hofmann nach seinem Selbstversuch mit LSD mit dem Fahrrad nach Hause.|On 19 April 1943 the chemist Albert Hofmann cycled home after testing LSD on himself.
04-20 culture un|Welttag der chinesischen Sprache|UN Chinese Language Day
04-20 fun int|Internationaler Kiffertag (420)|420
04-21 people int|Kindergarten-Tag|Kindergarten Day|Geburtstag von Friedrich Fröbel, der den Kindergarten erfand.|Birthday of Friedrich Fröbel, who invented the kindergarten.
04-21 science un|Welttag der Kreativität und Innovation|World Creativity and Innovation Day
04-21 food uk|Tag des Tees (Großbritannien)|National Tea Day (UK)
04-22 nature int|Tag der Erde|Earth Day
04-23 culture un|Welttag des Buches|World Book and Copyright Day
04-23 food de|Tag des Deutschen Bieres|German Beer Day|Am 23. April 1516 wurde das bayerische Reinheitsgebot erlassen.|On 23 April 1516 the Bavarian beer purity law was issued.
04-24 nature int|Internationaler Tag zur Abschaffung der Tierversuche|World Day for Laboratory Animals
04-24 people un|Internationaler Tag des Multilateralismus|International Day of Multilateralism and Diplomacy for Peace
04-25 nature int|Tag des Baumes|Arbor Day
04-25 nature int|Welt-Pinguin-Tag|World Penguin Day
04-25 health un|Weltmalariatag|World Malaria Day
04-25 science int|Welt-DNA-Tag|DNA Day|Am 25. April 1953 erschien der Aufsatz über die Doppelhelix.|The paper on the double helix was published on 25 April 1953.
04-26 science un|Welttag des geistigen Eigentums|World Intellectual Property Day
04-26 people int|Tag der lesbischen Sichtbarkeit|Lesbian Visibility Day
04-26 food us|Tag der Brezel|Pretzel Day
04-27 culture int|Welttag des Designs|World Design Day
04-27 nature int|Welt-Tapir-Tag|World Tapir Day
04-28 people un|Welttag für Sicherheit und Gesundheit bei der Arbeit|World Day for Safety and Health at Work
04-28 fun us|Tag der Superhelden|National Superhero Day
04-29 culture un|Welttag des Tanzes|International Dance Day
04-29 health int|Tag der Immunologie|Day of Immunology
04-30 culture un|Internationaler Tag des Jazz|International Jazz Day
04-30 people de|Tag der gewaltfreien Erziehung|Day of Non-violent Upbringing
04-30 culture int|Walpurgisnacht|Walpurgis Night
05-01 people int|Tag der Arbeit|International Workers’ Day
05/1/0 fun int|Weltlachtag|World Laughter Day
05/1/2 health int|Welt-Asthma-Tag|World Asthma Day
05/1/4 science int|Welt-Passwort-Tag|World Password Day
05/2/0 people int|Muttertag|Mother’s Day
05/2/6 people int|Weltladentag|World Fair Trade Day
05/2/6 nature un|Weltzugvogeltag|World Migratory Bird Day
05/3/0 culture int|Internationaler Museumstag|Museum Day (Germany)|International ist der Tag am 18. Mai, in Deutschland feiert man ihn am Sonntag.|The international day is 18 May; Germany celebrates on a Sunday.
05/3/4 people int|Welttag der Barrierefreiheit|Global Accessibility Awareness Day
E+39 people de|Vatertag (Christi Himmelfahrt)|Father’s Day in Germany (Ascension Day)
E+50 culture de|Deutscher Mühlentag|German Mill Day
05-02 nature un|Welttag des Thunfischs|World Tuna Day
05-03 people un|Internationaler Tag der Pressefreiheit|World Press Freedom Day
05-04 fun int|Star-Wars-Tag|Star Wars Day|„May the fourth“ klingt wie „May the force (be with you)“.|“May the fourth” sounds like “May the force (be with you)”.
05-04 people int|Internationaler Tag der Feuerwehrleute|International Firefighters’ Day
05-05 people eu|Europatag des Europarats|Europe Day (Council of Europe)
05-05 people int|Internationaler Hebammentag|International Day of the Midwife
05-05 health un|Welttag der Handhygiene|World Hand Hygiene Day|5.5.: zwei Hände mit je fünf Fingern.|5/5: two hands with five fingers each.
05-05 people eu|Protesttag zur Gleichstellung von Menschen mit Behinderung|European Day of Protest for Equality of People with Disabilities
05-06 health int|Internationaler Anti-Diät-Tag|International No Diet Day
05-07 people int|Welttag der Leichtathletik|World Athletics Day
05-08 memory int|Tag der Befreiung vom Nationalsozialismus|Victory in Europe Day|Am 8. Mai 1945 endete der Zweite Weltkrieg in Europa.|On 8 May 1945 the Second World War ended in Europe.
05-08 people int|Weltrotkreuztag|World Red Cross and Red Crescent Day|Geburtstag von Henry Dunant (1828).|Birthday of Henry Dunant (1828).
05-09 people eu|Europatag der Europäischen Union|Europe Day (European Union)
05-09 fun us|Tag der verlorenen Socke|Lost Sock Memorial Day
05-10 culture de|Tag des freien Buches|Day of the Free Book|Erinnert an die Bücherverbrennungen am 10. Mai 1933.|Recalls the book burnings of 10 May 1933.
05-10 nature un|Internationaler Tag des Arganbaums|International Day of Argania
05-10 health de|Tag gegen den Schlaganfall|Stroke Prevention Day (Germany)
05-11 food us|Iss-was-du-willst-Tag|Eat What You Want Day
05-12 health int|Internationaler Tag der Pflegenden|International Nurses Day|Geburtstag von Florence Nightingale (1820).|Birthday of Florence Nightingale (1820).
05-12 health int|Internationaler ME/CFS-Tag|International ME/CFS Awareness Day
05-12 culture int|Tag des Limericks|Limerick Day|Geburtstag von Edward Lear (1812).|Birthday of Edward Lear (1812).
05-13 food int|Welttag des Cocktails|World Cocktail Day|Am 13. Mai 1806 erklärte eine Zeitung erstmals, was ein Cocktail ist.|On 13 May 1806 a newspaper first explained what a cocktail is.
05-13 food int|Internationaler Tag des Hummus|International Hummus Day
05-14 nature de|Tag des Wanderns|Hiking Day
05-15 people un|Internationaler Tag der Familie|International Day of Families
05-15 people int|Tag der Kriegsdienstverweigerung|International Conscientious Objectors’ Day
05-16 science un|Internationaler Tag des Lichts|International Day of Light
05-16 people un|Internationaler Tag des friedlichen Zusammenlebens|International Day of Living Together in Peace
05-17 people int|Internationaler Tag gegen Homo-, Bi-, Inter- und Transphobie|International Day Against Homophobia, Biphobia and Transphobia
05-17 science un|Weltfernmeldetag|World Telecommunication and Information Society Day
05-17 health int|Welt-Hypertonie-Tag|World Hypertension Day
05-17 food us|Tag der Walnuss|Walnut Day
05-18 culture int|Internationaler Museumstag (weltweit)|International Museum Day
05-18 people un|Internationaler Tag der Frau in der Schifffahrt|International Day for Women in Maritime
05-19 health int|Welt-CED-Tag (Morbus Crohn, Colitis ulcerosa)|World IBD Day (Crohn’s disease, ulcerative colitis)
05-20 nature un|Weltbienentag|World Bee Day
05-20 science int|Weltmetrologietag (Tag des Messens)|World Metrology Day|Am 20. Mai 1875 wurde die Meterkonvention unterzeichnet.|The Metre Convention was signed on 20 May 1875.
05-21 food un|Internationaler Tag des Tees|International Tea Day
05-21 culture un|Welttag der kulturellen Vielfalt|World Day for Cultural Diversity
05-22 nature un|Internationaler Tag der biologischen Vielfalt|International Day for Biological Diversity
05-23 people de|Tag des Grundgesetzes|German Constitution Day|Am 23. Mai 1949 wurde das Grundgesetz verkündet.|The German Basic Law was proclaimed on 23 May 1949.
05-23 nature int|Welt-Schildkröten-Tag|World Turtle Day
05-24 nature eu|Europäischer Tag der Parke|European Day of Parks
05-25 fun int|Handtuchtag|Towel Day|Fans von Douglas Adams tragen an diesem Tag ein Handtuch bei sich.|Fans of Douglas Adams carry a towel on this day.
05-25 people eu|Tag der Nachbarn|European Neighbours’ Day
05-26 fun us|Tag des Papierfliegers|Paper Airplane Day
05-27 health us|Tag der Sonnencreme|Sunscreen Day
05-27 fun int|Welttag des Purzelbaums|World Somersault Day
05-28 fun int|Weltspieltag|World Play Day
05-28 health int|Internationaler Tag der Frauengesundheit|International Day of Action for Women’s Health
05-28 health int|World Blood Cancer Day|World Blood Cancer Day
05-29 people un|Internationaler Tag der Friedenssicherungskräfte|International Day of UN Peacekeepers
05-29 nature int|Tag des Mount Everest|International Everest Day|Am 29. Mai 1953 standen Edmund Hillary und Tenzing Norgay als Erste auf dem Gipfel.|On 29 May 1953 Edmund Hillary and Tenzing Norgay were the first on the summit.
05-30 food un|Internationaler Tag der Kartoffel|International Day of Potato
05-30 health int|Welt-MS-Tag|World MS Day
05-31 health un|Weltnichtrauchertag|World No Tobacco Day
06-01 people int|Internationaler Kindertag|International Children’s Day
06-01 food un|Weltmilchtag|World Milk Day
06-01 people un|Weltelterntag|Global Day of Parents
06/1/5 food us|Tag des Donuts|Donut Day
06/1/6 health de|Tag der Organspende|Organ Donation Day
06/1/0 culture de|Welterbetag|World Heritage Day (Germany)
06/2/0 nature de|Tag des Gartens|Garden Day
06/2/6 fun int|Weltstricktag|World Wide Knit in Public Day
06/3/6 people de|Tag der Verkehrssicherheit|Road Safety Day
06/3/0 people int|Vatertag (international)|Father’s Day
06-02 people int|Internationaler Hurentag|International Sex Workers’ Day
06-02 health us|I-love-my-dentist-Tag|I Love My Dentist Day
06-03 people un|Weltfahrradtag|World Bicycle Day
06-04 people un|Tag der Kinder, die Opfer von Aggression wurden|International Day of Innocent Children Victims of Aggression
06-04 food us|Tag des Cognacs|Cognac Day
06-05 nature un|Weltumwelttag|World Environment Day
06-06 health de|Sehbehindertentag|Low Vision Day (Germany)
06-06 culture un|Tag der russischen Sprache|UN Russian Language Day
06-07 food un|Welttag der Lebensmittelsicherheit|World Food Safety Day
06-08 nature un|Welttag der Ozeane|World Oceans Day
06-08 health int|Welthirntumortag|World Brain Tumour Day
06-09 culture int|Internationaler Tag der Archive|International Archives Day
06-09 fun us|Donald-Duck-Tag|Donald Duck Day|Am 9. Juni 1934 kam sein erster Film ins Kino.|His first film came out on 9 June 1934.
06-10 people de|Kindersicherheitstag|Child Safety Day (Germany)
06-10 food us|Tag des Eistees|Iced Tea Day
06-11 nature int|Internationaler Tag des Luchses|International Lynx Day
06-11 food us|Tag des Maiskolbens|Corn on the Cob Day
06-12 people un|Welttag gegen Kinderarbeit|World Day Against Child Labour
06-13 health un|Internationaler Tag der Aufklärung über Albinismus|International Albinism Awareness Day
06-13 fun us|Tag der Nähmaschine|Sewing Machine Day
06-14 health un|Weltblutspendetag|World Blood Donor Day|Geburtstag von Karl Landsteiner, der die Blutgruppen entdeckte.|Birthday of Karl Landsteiner, who discovered the blood groups.
06-15 people un|Welttag gegen die Misshandlung älterer Menschen|World Elder Abuse Awareness Day
06-15 nature int|Tag des Windes|Global Wind Day
06-15 people de|Nationaler Veteranentag|National Veterans’ Day (Germany)
06-15 food uk|Tag des Bieres (Großbritannien)|Beer Day Britain
06-16 people int|Tag des afrikanischen Kindes|Day of the African Child
06-16 culture int|Bloomsday|Bloomsday|Der Roman „Ulysses“ von James Joyce spielt am 16. Juni 1904.|The novel Ulysses by James Joyce is set on 16 June 1904.
06-17 memory de|Gedenktag an den Volksaufstand in der DDR|Anniversary of the 1953 uprising in East Germany
06-17 nature un|Welttag gegen Wüstenbildung und Dürre|World Day to Combat Desertification and Drought
06-17 nature int|Welttag der Krokodile|World Crocodile Day
06-18 food un|Tag der nachhaltigen Gastronomie|Sustainable Gastronomy Day
06-18 food int|Internationaler Tag des Sushis|International Sushi Day
06-18 people int|Autistic Pride Day|Autistic Pride Day
06-19 people un|Tag gegen sexuelle Gewalt in Konflikten|International Day for the Elimination of Sexual Violence in Conflict
06-19 fun us|Garfield-Tag|Garfield the Cat Day|Am 19. Juni 1978 erschien der erste Comicstrip.|The first comic strip appeared on 19 June 1978.
06-20 people un|Weltflüchtlingstag|World Refugee Day
06-20 memory de|Gedenktag für die Opfer von Flucht und Vertreibung|Day of Remembrance for Victims of Flight and Expulsion (Germany)
06-20 food us|Tag des Vanille-Milchshakes|Vanilla Milkshake Day
06-21 culture int|Fête de la Musique|World Music Day (Fête de la Musique)
06-21 health un|Weltyogatag|International Day of Yoga
06-21 health de|Tag des Schlafes|Sleep Day (Germany)
06-21 people int|Welthumanistentag|World Humanist Day
06-22 nature int|Tag des Regenwaldes|World Rainforest Day
06-23 people un|Tag des öffentlichen Dienstes|Public Service Day
06-23 people un|Internationaler Tag der Witwen|International Widows’ Day
06-23 people int|Olympischer Tag|Olympic Day
06-24 people un|Internationaler Tag der Frauen in der Diplomatie|International Day of Women in Diplomacy
06-25 people un|Tag des Seefahrers|Day of the Seafarer
06-25 food us|Tag des Welses|Catfish Day
06-25 culture int|Global Beatles Day|Global Beatles Day
06-26 people un|Internationaler Tag gegen Drogenmissbrauch|International Day Against Drug Abuse and Illicit Trafficking
06-26 people un|Internationaler Tag zur Unterstützung der Folteropfer|International Day in Support of Victims of Torture
06-27 people un|Tag der kleinen und mittleren Unternehmen|Micro-, Small and Medium-sized Enterprises Day
06-27 fun int|Weltdufttag|World Fragrance Day
06-28 people int|Christopher Street Day|Stonewall anniversary (Pride)|Erinnert an den Aufstand in der Christopher Street in New York am 28. Juni 1969.|Recalls the uprising in Christopher Street in New York on 28 June 1969.
06-28 food us|Tag der Ceviche|Ceviche Day
06-29 nature un|Internationaler Tag der Tropen|International Day of the Tropics
06-29 culture us|Tag der Kamera|National Camera Day
06-30 science un|Internationaler Asteroidentag|International Asteroid Day|Am 30. Juni 1908 verwüstete die Explosion von Tunguska riesige Waldflächen in Sibirien.|On 30 June 1908 the Tunguska explosion flattened huge forests in Siberia.
06-30 people un|Internationaler Tag des Parlamentarismus|International Day of Parliamentarism
07-01 fun int|Internationaler Tag des Witzes|International Joke Day
07-01 food us|Tag des Ingwerkekses|Gingersnap Day
07/1/6 people un|Internationaler Genossenschaftstag|International Day of Cooperatives
07/-1/5 science int|Tag des Systemadministrators|System Administrator Appreciation Day
07/-1/0 people de|Tag der Seenotretter|Sea Rescuers’ Day (Germany)
07-02 science int|Welt-UFO-Tag|World UFO Day
07-03 nature int|Internationaler Plastiktütenfreier Tag|International Plastic Bag Free Day
07-03 food us|Tag der Bohnen|Eat Beans Day
07-04 people us|Unabhängigkeitstag der USA|US Independence Day
07-05 fun int|Tag des Bikinis|Bikini Day|Am 5. Juli 1946 stellte Louis Réard den Bikini in Paris vor.|Louis Réard presented the bikini in Paris on 5 July 1946.
07-05 food us|Tag der Apfeltasche|Apple Turnover Day
07-06 people int|Internationaler Tag des Kusses|International Kissing Day
07-06 food us|Tag des Brathähnchens|Fried Chicken Day
07-07 food int|Welttag der Schokolade|World Chocolate Day
07-07 culture un|Welttag der Kisuaheli-Sprache|World Kiswahili Language Day
07-08 fun us|Tag des Videospiels|Video Game Day
07-08 food us|Tag der Mandelschokolade|Chocolate with Almonds Day
07-09 food us|Tag des Zuckerkekses|Sugar Cookie Day
07-10 fun int|Tag des Teddybär-Picknicks|Teddy Bears’ Picnic Day
07-10 food us|Tag der Piña Colada|Piña Colada Day
07-11 memory un|Gedenktag an den Völkermord in Srebrenica|International Day of Reflection on the 1995 Genocide in Srebrenica
07-11 people un|Weltbevölkerungstag|World Population Day
07-12 people un|Malala-Tag|Malala Day|Geburtstag von Malala Yousafzai, die für das Recht auf Bildung kämpft.|Birthday of Malala Yousafzai, who fights for the right to education.
07-12 nature un|Tag der Bekämpfung von Sand- und Staubstürmen|International Day of Combating Sand and Dust Storms
07-13 culture int|Welttag des Rock|World Rock Day|Am 13. Juli 1985 fand das Benefizkonzert Live Aid statt.|The benefit concert Live Aid took place on 13 July 1985.
07-14 nature int|Tag des Hais|Shark Awareness Day
07-14 people int|Tag der nichtbinären Menschen|International Non-Binary People’s Day
07-15 people un|Welttag der Kompetenzen junger Menschen|World Youth Skills Day
07-15 food us|Tag des Tapiokapuddings|Tapioca Pudding Day
07-16 nature int|Weltschlangentag|World Snake Day
07-16 food us|Tag des frischen Spinats|Fresh Spinach Day
07-17 fun int|Welt-Emoji-Tag|World Emoji Day|Das Kalender-Emoji zeigt auf vielen Handys den 17. Juli.|The calendar emoji shows 17 July on many phones.
07-17 people int|Tag der internationalen Gerechtigkeit|World Day for International Justice
07-18 people un|Nelson-Mandela-Tag|Nelson Mandela International Day|Geburtstag von Nelson Mandela (1918).|Birthday of Nelson Mandela (1918).
07-19 food us|Tag des Daiquiris|Daiquiri Day
07-20 memory de|Gedenktag an den Widerstand gegen den Nationalsozialismus|Commemoration of the German resistance (20 July 1944)
07-20 fun un|Weltschachtag|World Chess Day|Am 20. Juli 1924 wurde der Weltschachverband gegründet.|The World Chess Federation was founded on 20 July 1924.
07-20 science int|Tag der Mondlandung|Moon Landing Day|Am 20. Juli 1969 landete Apollo 11.|Apollo 11 landed on 20 July 1969.
07-20 food us|Tag des Lutschers|Lollipop Day
07-21 memory int|Gedenktag für verstorbene Drogenabhängige|Remembrance Day for People Who Died of Drug Use
07-21 food us|Tag des Junkfoods|Junk Food Day
07-22 fun us|Tag der Hängematte|Hammock Day
07-22 science int|Pi-Näherungstag|Pi Approximation Day|22/7 ist ungefähr Pi.|22/7 is roughly pi.
07-23 food us|Tag des Vanilleeises|Vanilla Ice Cream Day
07-24 people us|Tag der Cousins und Cousinen|Cousins Day
07-24 food us|Tag des Tequilas|Tequila Day
07-25 people un|Welttag zur Verhütung des Ertrinkens|World Drowning Prevention Day
07-25 food us|Tag des Schokoladen-Eisbechers|Hot Fudge Sundae Day
07-26 nature un|Internationaler Tag der Mangroven|International Day for the Conservation of the Mangrove Ecosystem
07-26 food us|Tag des Kaffee-Milchshakes|Coffee Milkshake Day
07-27 food us|Tag der Crème brûlée|Crème Brûlée Day
07-28 health un|Welt-Hepatitis-Tag|World Hepatitis Day
07-28 food us|Tag der Milchschokolade|Milk Chocolate Day
07-29 nature int|Internationaler Tag des Tigers|International Tiger Day
07-29 food us|Tag der Lasagne|Lasagna Day
07-30 people un|Internationaler Tag der Freundschaft|International Day of Friendship
07-30 people un|Welttag gegen Menschenhandel|World Day Against Trafficking in Persons
07-30 food us|Tag des Käsekuchens|Cheesecake Day
07-31 food de|Tag der Lebensmittelvielfalt|Food Diversity Day (Germany, Austria)
08-01 science int|Tag des World Wide Web|World Wide Web Day
08/1/5 food int|Internationaler Tag des Bieres|International Beer Day|Seit 2007, entstanden in Kalifornien. Der Tag des Deutschen Bieres ist am 23. April.|Since 2007, started in California. German Beer Day is on 23 April.
08-02 memory int|Gedenktag an den Völkermord an den Sinti und Roma|Roma Holocaust Memorial Day
08-02 fun us|Tag des Malbuchs|Coloring Book Day
08-03 food us|Tag der Wassermelone|Watermelon Day
08-04 food us|Tag des Schokokekses|Chocolate Chip Cookie Day
08-05 food us|Tag der Auster|Oyster Day
08-06 memory int|Hiroshima-Gedenktag|Hiroshima Day|Am 6. August 1945 wurde die Atombombe über Hiroshima abgeworfen.|The atomic bomb was dropped on Hiroshima on 6 August 1945.
08-07 culture us|Tag des Leuchtturms|National Lighthouse Day
08-08 nature int|Weltkatzentag|International Cat Day
08-08 people de|Augsburger Friedensfest|Augsburg Peace Festival|Gesetzlicher Feiertag nur in der Stadt Augsburg.|A public holiday in the city of Augsburg only.
08-09 people un|Internationaler Tag der indigenen Völker|International Day of the World’s Indigenous Peoples
08-09 culture us|Tag der Buchliebhaber|Book Lovers Day
08-10 nature int|Welttag des Löwen|World Lion Day
08-10 people int|Internationaler Tag gegen Hexenwahn|World Day against Witch Hunts
08-11 culture un|Welttag der Steelpan|World Steelpan Day
08-12 people un|Internationaler Tag der Jugend|International Youth Day
08-12 nature int|Welttag des Elefanten|World Elephant Day
08-13 fun int|Internationaler Linkshändertag|International Left-Handers Day
08-13 memory de|Jahrestag des Mauerbaus|Anniversary of the building of the Berlin Wall|Der Bau begann am 13. August 1961.|Construction began on 13 August 1961.
08-14 nature int|Tag der Eidechse|World Lizard Day
08-15 culture int|Tag des Apostrophs|International Apostrophe Day
08-15 food us|Tag der Zitronen-Baiser-Torte|Lemon Meringue Pie Day
08-16 food us|Tag des Rums|Rum Day
08-17 nature us|Tag der schwarzen Katze|Black Cat Appreciation Day
08-17 food us|Tag der Vanillesoße|Vanilla Custard Day
08-18 food us|Tag des Pinot Noir|Pinot Noir Day
08-19 people un|Welttag der humanitären Hilfe|World Humanitarian Day
08-19 culture int|Welttag der Fotografie|World Photography Day|Am 19. August 1839 stellte Frankreich das Verfahren der Daguerreotypie der Welt vor.|France presented the daguerreotype process to the world on 19 August 1839.
08-19 food us|Tag der Kartoffel (USA)|Potato Day (USA)
08-20 nature int|Weltmoskitotag|World Mosquito Day|Am 20. August 1897 wies Ronald Ross nach, dass Mücken Malaria übertragen.|On 20 August 1897 Ronald Ross showed that mosquitoes transmit malaria.
08-21 memory un|Internationaler Tag des Gedenkens an die Opfer des Terrorismus|International Day of Remembrance of Victims of Terrorism
08-21 people us|Tag der Senioren|Senior Citizens Day
08-22 memory un|Tag des Gedenkens an die Opfer religiöser Gewalt|International Day Commemorating the Victims of Violence Based on Religion or Belief
08-22 food us|Tag der Pekannusstorte|Pecan Torte Day
08-23 memory eu|Gedenktag für die Opfer von Stalinismus und Nationalsozialismus|European Day of Remembrance for Victims of Stalinism and Nazism
08-23 memory un|Tag der Erinnerung an den Sklavenhandel und seine Abschaffung|International Day for the Remembrance of the Slave Trade and its Abolition
08-23 food us|Tag des Biskuitkuchens|Sponge Cake Day
08-24 food us|Tag des Pfirsichkuchens|Peach Pie Day
08-25 food us|Tag des Bananensplits|Banana Split Day
08-26 nature us|Tag des Hundes (USA)|National Dog Day (USA)
08-26 fun us|Tag des Toilettenpapiers|Toilet Paper Day
08-27 food uk|Tag des Burgers (Großbritannien)|Burger Day (UK)
08-28 people de|Tag der Russlanddeutschen|Day of the Russian Germans
08-28 fun us|Tag der Fliege (am Hemd)|Bow Tie Day
08-29 people un|Internationaler Tag gegen Nuklearversuche|International Day against Nuclear Tests
08-30 memory un|Internationaler Tag der Verschwundenen|International Day of the Victims of Enforced Disappearances
08-30 nature int|Tag des Walhais|International Whale Shark Day
08-31 people un|Internationaler Tag der Menschen afrikanischer Abstammung|International Day for People of African Descent
08-31 food us|Tag des Studentenfutters|Trail Mix Day
09-01 memory de|Antikriegstag|Anti-War Day (Germany)|Am 1. September 1939 begann mit dem deutschen Überfall auf Polen der Zweite Weltkrieg.|On 1 September 1939 the Second World War began with the German invasion of Poland.
09-01 culture int|Welttag des Briefschreibens|World Letter Writing Day
09/1/0 culture eu|Europäischer Tag der jüdischen Kultur|European Day of Jewish Culture
09/2/0 culture de|Tag des offenen Denkmals|Open Monument Day (Germany)
09/2/6 health int|Internationaler Tag der Ersten Hilfe|World First Aid Day
09/3/6 people de|Tag des Handwerks|Day of the Skilled Crafts (Germany)
09/3/6 nature int|Küstenputztag|International Coastal Cleanup Day
09/3/0 nature de|Tag des Geotops|Geotope Day (Germany)
09/-1/4 people un|Weltschifffahrtstag|World Maritime Day
09/-1/5 food de|Tag des Deutschen Butterbrotes|German Buttered Bread Day
09/-1/6 nature int|Internationaler Tag des Hasen|International Rabbit Day
09/-1/0 nature int|Internationaler Tag der Flüsse|World Rivers Day
09-02 food int|Welttag der Kokosnuss|World Coconut Day
09-03 culture us|Tag des Wolkenkratzers|Skyscraper Day|Geburtstag des Architekten Louis Sullivan (1856).|Birthday of the architect Louis Sullivan (1856).
09-04 health int|Welttag der sexuellen Gesundheit|World Sexual Health Day
09-04 food us|Tag der Macadamianuss|Macadamia Nut Day
09-05 people un|Internationaler Tag der Wohltätigkeit|International Day of Charity|Todestag von Mutter Teresa (1997).|Anniversary of Mother Teresa’s death (1997).
09-05 health de|Kopfschmerztag|Headache Day (Germany)
09-05 food us|Tag der Käsepizza|Cheese Pizza Day
09-06 culture us|Lies-ein-Buch-Tag|Read a Book Day
09-06 food us|Tag des Kaffee-Eises|Coffee Ice Cream Day
09-07 nature un|Internationaler Tag der sauberen Luft|International Day of Clean Air for blue skies
09-08 people un|Weltalphabetisierungstag|International Literacy Day
09-09 health int|Tag des alkoholgeschädigten Kindes|International FASD Awareness Day|Am 9.9. um 9:09 Uhr: neun Monate Schwangerschaft ohne Alkohol.|On 9/9 at 9:09: nine months of pregnancy without alcohol.
09-09 people un|Tag zum Schutz der Bildung vor Angriffen|International Day to Protect Education from Attack
09-10 health int|Welttag der Suizidprävention|World Suicide Prevention Day
09-11 memory us|Gedenktag an die Terroranschläge vom 11. September 2001|Patriot Day (September 11 attacks)
09-11 people de|Tag der Wohnungslosen|Day of Homeless People (Germany)
09-12 people un|Tag der Süd-Süd-Zusammenarbeit|United Nations Day for South-South Cooperation
09-12 food us|Tag des Schokoladen-Milchshakes|Chocolate Milkshake Day
09-13 food us|Internationaler Tag der Schokolade|International Chocolate Day|Geburtstag des Schokoladenfabrikanten Milton Hershey (1857).|Birthday of the chocolate maker Milton Hershey (1857).
09-13 health int|Welt-Sepsis-Tag|World Sepsis Day
09-13 people int|Internationaler Tag des Testaments|International Wills Day
09-14 nature int|Tag der Tropenwälder|Tropical Forest Day|Geburtstag von Alexander von Humboldt (1769).|Birthday of Alexander von Humboldt (1769).
09-15 people un|Internationaler Tag der Demokratie|International Day of Democracy
09-16 nature un|Tag für die Erhaltung der Ozonschicht|International Day for the Preservation of the Ozone Layer
09-16 food us|Tag der Guacamole|Guacamole Day
09-17 health un|Welttag der Patientensicherheit|World Patient Safety Day
09-17 food us|Tag des Apfelknödels|Apple Dumpling Day
09-18 people un|Internationaler Tag für gleiches Entgelt|International Equal Pay Day
09-18 food us|Tag des Cheeseburgers|Cheeseburger Day
09-19 fun int|Sprich-wie-ein-Pirat-Tag|International Talk Like a Pirate Day
09-19 people de|Tag der Zivilcourage|Day of Civil Courage (Germany)
09-20 people de|Weltkindertag (Deutschland)|Children’s Day (Germany)|In Thüringen ein gesetzlicher Feiertag.|A public holiday in Thuringia.
09-21 people un|Internationaler Tag des Friedens|International Day of Peace
09-21 health int|Welt-Alzheimertag|World Alzheimer’s Day
09-22 people int|Autofreier Tag|World Car Free Day
09-22 fun int|Hobbit-Tag|Hobbit Day|Bilbo und Frodo Beutlin haben am 22. September Geburtstag.|Bilbo and Frodo Baggins share their birthday on 22 September.
09-22 nature int|Welt-Nashorn-Tag|World Rhino Day
09-23 people un|Internationaler Tag der Gebärdensprachen|International Day of Sign Languages
09-23 people int|Tag der Bisexualität|Bi Visibility Day
09-24 health de|Tag der Sauna|Sauna Day (Germany)
09-25 health de|Tag der Zahngesundheit|Dental Health Day (Germany)
09-25 food us|Tag des Hummers|Lobster Day
09-26 culture eu|Europäischer Tag der Sprachen|European Day of Languages
09-26 people un|Tag für die Beseitigung der Kernwaffen|International Day for the Total Elimination of Nuclear Weapons
09-27 people un|Welttourismustag|World Tourism Day
09-27 food us|Tag der Schokoladenmilch|Chocolate Milk Day
09-28 people un|Tag der Informationsfreiheit|International Day for Universal Access to Information
09-28 health int|Welt-Tollwut-Tag|World Rabies Day|Todestag von Louis Pasteur (1895).|Anniversary of Louis Pasteur’s death (1895).
09-29 health int|Weltherztag|World Heart Day
09-29 food un|Tag gegen Lebensmittelverschwendung|International Day of Awareness of Food Loss and Waste
09-29 food us|Tag des Kaffees (USA)|Coffee Day (USA)
09-30 culture un|Internationaler Übersetzertag|International Translation Day
10-01 food int|Internationaler Tag des Kaffees|International Coffee Day
10-01 people un|Internationaler Tag der älteren Menschen|International Day of Older Persons
10-01 food int|Weltvegetariertag|World Vegetarian Day
10-01 culture int|Weltmusiktag|International Music Day
10/1/1 people un|Welttag des Wohn- und Siedlungswesens|World Habitat Day
10/1/5 fun int|Welttag des Lächelns|World Smile Day|Geht auf Harvey Ball zurück, der den gelben Smiley zeichnete.|Goes back to Harvey Ball, who drew the yellow smiley.
10/2/4 health int|Welttag des Sehens|World Sight Day
10/2/5 food int|Welttag des Eies|World Egg Day
10/2/6 health int|Welthospiztag|World Hospice and Palliative Care Day
10/3/6 people int|Internationaler Tag der Reparatur|International Repair Day
10-02 people un|Internationaler Tag der Gewaltlosigkeit|International Day of Non-Violence|Geburtstag von Mahatma Gandhi (1869).|Birthday of Mahatma Gandhi (1869).
10-03 people de|Tag der Deutschen Einheit|German Unity Day
10-03 people de|Tag der offenen Moschee|Open Mosque Day (Germany)
10-04 nature int|Welttierschutztag|World Animal Day
10-04 food int|Tag der Zimtschnecke|Cinnamon Bun Day|Kommt aus Schweden: Kanelbullens dag.|Comes from Sweden: Kanelbullens dag.
10-05 people un|Weltlehrertag|World Teachers’ Day
10-05 health de|Tag der Epilepsie|Epilepsy Day (Germany)
10-05 fun int|Tag der Seifenblasen|Soap Bubble Day
10-06 people de|Deutsch-Amerikanischer Tag|German-American Day|Am 6. Oktober 1683 gründeten deutsche Auswanderer Germantown in Pennsylvania.|On 6 October 1683 German emigrants founded Germantown, Pennsylvania.
10-06 nature un|Internationaler Tag der geologischen Vielfalt|International Geodiversity Day
10-07 nature un|Weltbaumwolltag|World Cotton Day
10-07 people int|Welttag für menschenwürdige Arbeit|World Day for Decent Work
10-08 nature int|Tag des Oktopus|World Octopus Day
10-09 people un|Weltposttag|World Post Day|Am 9. Oktober 1874 wurde der Weltpostverein gegründet.|The Universal Postal Union was founded on 9 October 1874.
10-09 food int|Internationaler Tag von Bier und Pizza|International Beer and Pizza Day
10-10 health un|Welttag der seelischen Gesundheit|World Mental Health Day
10-10 people int|Welttag gegen die Todesstrafe|World Day Against the Death Penalty
10-10 nature int|Welthundetag|World Dog Day
10-10 food int|Welttag des Porridges|World Porridge Day
10-11 people un|Internationaler Mädchentag|International Day of the Girl Child
10-11 people int|Coming Out Day|Coming Out Day
10-12 health int|Welt-Rheumatag|World Arthritis Day
10-13 people un|Tag der Katastrophenvorbeugung|International Day for Disaster Risk Reduction
10-14 science int|Weltnormentag|World Standards Day
10-15 health int|Internationaler Tag des Händewaschens|Global Handwashing Day
10-15 people un|Internationaler Tag der Frauen in ländlichen Gebieten|International Day of Rural Women
10-15 memory int|Tag der Sternenkinder|Pregnancy and Infant Loss Remembrance Day
10-16 food int|Welttag des Brotes|World Bread Day
10-16 food un|Welternährungstag|World Food Day
10-17 people un|Internationaler Tag für die Beseitigung der Armut|International Day for the Eradication of Poverty
10-18 nature int|Welt-Okapi-Tag|World Okapi Day
10-18 people eu|Europäischer Tag gegen Menschenhandel|EU Anti-Trafficking Day
10-19 health int|Internationaler Brustkrebstag|International Breast Cancer Day
10-20 nature int|Internationaler Tag des Faultiers|International Sloth Day
10-20 health int|Weltosteoporosetag|World Osteoporosis Day
10-20 science un|Weltstatistiktag|World Statistics Day|Die Vereinten Nationen begehen ihn nur alle fünf Jahre (2025, 2030 …).|The United Nations mark it only every five years (2025, 2030 …).
10-21 food uk|Tag des Apfels (Großbritannien)|Apple Day (UK)
10-21 fun int|Zurück-in-die-Zukunft-Tag|Back to the Future Day|Am 21. Oktober 2015 kommt Marty McFly im zweiten Film in der Zukunft an.|In the second film Marty McFly arrives in the future on 21 October 2015.
10-22 health int|Welttag des Stotterns|International Stuttering Awareness Day
10-22 fun int|Caps Lock Day|Caps Lock Day
10-23 science int|Tag des Mols|Mole Day|Zu Ehren der Avogadro-Zahl 6,02 · 10²³ aus der Chemie.|In honour of Avogadro’s number 6.02 × 10²³ from chemistry.
10-23 food int|Welt-Speiseinsekten-Tag|World Edible Insect Day
10-24 people un|Tag der Vereinten Nationen|United Nations Day
10-24 culture de|Tag der Bibliotheken|Library Day (Germany)
10-24 health un|Welt-Polio-Tag|World Polio Day
10-25 food int|Weltnudeltag|World Pasta Day
10-25 culture int|Weltoperntag|World Opera Day
10-26 people int|Tag der Intergeschlechtlichkeit|Intersex Awareness Day
10-26 fun us|Tag des Kürbisses|Pumpkin Day
10/-1/w people int|Weltspartag|World Savings Day (Germany)|International am 31. Oktober, in Deutschland am letzten Werktag davor.|Internationally on 31 October, in Germany on the last working day before it.
10-27 culture un|Welttag des audiovisuellen Erbes|World Day for Audiovisual Heritage
10-27 health int|Welttag der Ergotherapie|World Occupational Therapy Day
10-28 culture int|Welttag des Animationsfilms|International Animation Day
10-28 food us|Tag der Schokolade (USA)|Chocolate Day (USA)
10-29 health int|Welt-Schlaganfalltag|World Stroke Day
10-29 health int|Welt-Psoriasis-Tag|World Psoriasis Day
10-30 food us|Tag des Candy Corn|Candy Corn Day
10-31 fun int|Halloween|Halloween
10-31 culture de|Reformationstag|Reformation Day
11-01 culture int|Allerheiligen|All Saints’ Day
11-01 food int|Weltvegantag|World Vegan Day
11/2/4 science int|Weltqualitätstag|World Quality Day
11/3/4 culture un|Welttag der Philosophie|World Philosophy Day
11/3/5 culture de|Bundesweiter Vorlesetag|National Reading Aloud Day (Germany)
11/3/0 memory un|Gedenktag für die Straßenverkehrsopfer|World Day of Remembrance for Road Traffic Victims
A-14 memory de|Volkstrauertag|National Day of Mourning (Germany)
A-7 memory de|Totensonntag|Sunday of the Dead (Germany)
11-02 people un|Tag gegen Straflosigkeit für Verbrechen an Journalisten|International Day to End Impunity for Crimes against Journalists
11-02 food us|Tag des gefüllten Eis|Deviled Egg Day
11-03 people int|Weltmännertag|World Men’s Day
11-03 food us|Tag des Sandwichs|Sandwich Day|Geburtstag des Earl of Sandwich (1718).|Birthday of the Earl of Sandwich (1718).
11-04 food us|Tag der Süßigkeiten|Candy Day
11-05 nature un|Welttag für Tsunami-Aufklärung|World Tsunami Awareness Day
11-05 culture un|Welttag der Romani-Sprache|World Day of Romani Language
11-06 nature un|Tag zum Schutz der Umwelt in Kriegen|International Day for Preventing the Exploitation of the Environment in War
11-06 food us|Tag der Nachos|Nachos Day
11-07 food us|Tag der Zartbitterschokolade mit Mandeln|Bittersweet Chocolate with Almonds Day
11-08 people int|Welttag des Städtebaus|World Town Planning Day
11-08 health int|Welttag der Radiologie|International Day of Radiology|Am 8. November 1895 entdeckte Wilhelm Conrad Röntgen die nach ihm benannten Strahlen.|Wilhelm Conrad Röntgen discovered X-rays on 8 November 1895.
11-09 memory de|Gedenken an die Novemberpogrome 1938|Commemoration of the November pogroms of 1938
11-09 people de|Jahrestag des Mauerfalls|Anniversary of the fall of the Berlin Wall|Am 9. November 1989 öffnete sich die Grenze in Berlin.|The border in Berlin opened on 9 November 1989.
11-10 science un|Welttag der Wissenschaft|World Science Day for Peace and Development
11-10 food us|Tag des Vanille-Cupcakes|Vanilla Cupcake Day
11-11 culture de|Martinstag und Beginn der Fastnacht|St Martin’s Day and start of the carnival season
11-11 memory int|Gedenktag zum Ende des Ersten Weltkriegs|Armistice Day
11-11 people int|Singles’ Day|Singles’ Day|Lauter Einsen: 11.11. – entstanden in China.|Nothing but ones: 11/11 – started in China.
11-12 fun us|Tag der Pizza mit allem, außer Sardellen|Pizza with the Works Except Anchovies Day
11-13 people int|Weltnettigkeitstag|World Kindness Day
11-14 health un|Weltdiabetestag|World Diabetes Day|Geburtstag von Frederick Banting, Mitentdecker des Insulins.|Birthday of Frederick Banting, co-discoverer of insulin.
11-14 food us|Tag der Essiggurke|Pickle Day
11-15 people int|Writers-in-Prison-Tag|Day of the Imprisoned Writer
11-16 people un|Internationaler Tag der Toleranz|International Day for Tolerance
11-16 food us|Tag des Fast Foods|Fast Food Day
11-17 people int|Weltstudententag|International Students’ Day
11-17 health int|Welt-Frühgeborenen-Tag|World Prematurity Day
11-17 food us|Tag des Baklavas|Baklava Day
11-17 fun int|Wookiee Life Day|Wookiee Life Day
11-18 culture un|Internationaler Tag der islamischen Kunst|International Day of Islamic Art
11-18 fun us|Micky-Maus-Tag|Mickey Mouse Day|Am 18. November 1928 lief „Steamboat Willie“ zum ersten Mal.|Steamboat Willie premiered on 18 November 1928.
11-19 health un|Welttoilettentag|World Toilet Day
11-19 people int|Internationaler Männertag|International Men’s Day
11-19 food de|Tag der Suppe|Soup Day (Germany)
11-20 people un|Weltkindertag|World Children’s Day|Am 20. November 1989 wurde die Kinderrechtskonvention verabschiedet.|The Convention on the Rights of the Child was adopted on 20 November 1989.
11-20 memory int|Transgender Day of Remembrance|Transgender Day of Remembrance
11-21 culture un|Welttag des Fernsehens|World Television Day
11-21 people int|Welt-Hallo-Tag|World Hello Day|Mitmachen: heute zehn Menschen grüßen.|How to take part: greet ten people today.
11-22 culture de|Tag der Hausmusik|Day of Music at Home|Gedenktag der heiligen Cäcilia, Patronin der Kirchenmusik.|Feast of Saint Cecilia, patron of church music.
11-23 science int|Fibonacci-Tag|Fibonacci Day|Amerikanisch geschrieben 11/23: der Anfang der Folge 1, 1, 2, 3.|Written the American way 11/23: the start of the sequence 1, 1, 2, 3.
11-23 food us|Tag der Cashewnuss|Cashew Day
11-24 science int|Tag der Evolution|Evolution Day|Am 24. November 1859 erschien „Über die Entstehung der Arten“.|On the Origin of Species was published on 24 November 1859.
11-25 people un|Internationaler Tag gegen Gewalt an Frauen|International Day for the Elimination of Violence against Women
11/-1/6 people int|Kauf-nix-Tag|Buy Nothing Day
11-26 nature un|Welttag des Olivenbaums|World Olive Tree Day
11-26 people un|Welttag für nachhaltigen Verkehr|World Sustainable Transport Day
11-26 food us|Tag des Kuchens|Cake Day
11-27 people un|Tag zur Beseitigung von Kinder-, Früh- und Zwangsehen|International Day for the Elimination of Child, Early and Forced Marriage
11-28 health de|Tag der Krebsvorsorge|Cancer Screening Day (Germany)
11-28 food us|Tag des French Toast|French Toast Day
11-29 people un|Tag der Solidarität mit dem palästinensischen Volk|International Day of Solidarity with the Palestinian People
11-30 memory un|Tag des Gedenkens an die Opfer chemischer Kriegsführung|Day of Remembrance for all Victims of Chemical Warfare
11-30 science int|Tag der Computersicherheit|Computer Security Day
11-30 food us|Tag der Mousse|Mousse Day
12-01 health un|Welt-AIDS-Tag|World AIDS Day
12-01 food us|Iss-einen-roten-Apfel-Tag|Eat a Red Apple Day
12/2/0 memory int|Weltgedenktag für verstorbene Kinder|Worldwide Candle Lighting|Um 19 Uhr Ortszeit stellen Familien eine Kerze ins Fenster.|At 7 pm local time families put a candle in the window.
12-02 people un|Internationaler Tag für die Abschaffung der Sklaverei|International Day for the Abolition of Slavery
12-02 people un|Welttag der Zukunft|World Futures Day
12-03 people un|Internationaler Tag der Menschen mit Behinderungen|International Day of Persons with Disabilities
12-04 people un|Internationaler Tag der Banken|International Day of Banks
12-04 food us|Tag des Kekses|Cookie Day
12-04 culture de|Barbaratag|Saint Barbara’s Day
12-05 people un|Internationaler Tag des Ehrenamtes|International Volunteer Day
12-05 nature un|Weltbodentag|World Soil Day
12-05 fun int|Tag des Ninjas|Day of the Ninja
12-06 culture int|Nikolaustag|Saint Nicholas Day
12-07 people un|Tag der Zivilluftfahrt|International Civil Aviation Day
12-08 people de|Tag der Bildung|Education Day (Germany)
12-08 culture de|Krimitag|Crime Fiction Day (Germany)
12-08 food us|Tag des Brownies|Brownie Day
12-09 people un|Welt-Anti-Korruptions-Tag|International Anti-Corruption Day
12-09 memory un|Tag des Gedenkens an die Opfer von Völkermord|International Day of Commemoration of the Victims of Genocide
12-10 people un|Tag der Menschenrechte|Human Rights Day|Am 10. Dezember 1948 wurde die Allgemeine Erklärung der Menschenrechte verkündet.|The Universal Declaration of Human Rights was proclaimed on 10 December 1948.
12-11 nature un|Internationaler Tag der Berge|International Mountain Day
12-11 people un|UNICEF-Tag|UNICEF Day
12-12 people un|Internationaler Tag der Neutralität|International Day of Neutrality
12-12 health un|Tag der allgemeinen Gesundheitsversorgung|Universal Health Coverage Day
12-13 culture int|Luciafest|Saint Lucy’s Day
12-13 culture us|Tag der Geige|Violin Day
12-14 nature int|Tag des Affen|Monkey Day
12-15 food int|Welttag des Tees (Anbauländer)|International Tea Day (producer countries)
12-15 food us|Tag des Cupcakes|Cupcake Day
12-16 food us|Tag des Schokoladenüberzugs|Chocolate Covered Anything Day
12-17 nature int|Tag der Dinosaurier|Dinosaur Day (Germany)
12-18 people un|Internationaler Tag der Migranten|International Migrants Day
12-18 culture un|Tag der arabischen Sprache|World Arabic Language Day
12-19 memory de|Gedenken an die ermordeten Sinti und Roma|Commemoration of the murdered Sinti and Roma (Germany)
12-20 people un|Internationaler Tag der menschlichen Solidarität|International Human Solidarity Day
12-21 people un|Welttag des Basketballs|World Basketball Day|Am 21. Dezember 1891 fand das erste Spiel statt.|The first game was played on 21 December 1891.
12-21 people int|Welt-Orgasmus-Tag|Global Orgasm Day
12-21 fun us|Tag des Kreuzworträtsels|Crossword Puzzle Day|Am 21. Dezember 1913 erschien das erste moderne Kreuzworträtsel.|The first modern crossword puzzle appeared on 21 December 1913.
12-22 science int|Tag der Mathematik (Indien)|National Mathematics Day (India)|Geburtstag von Srinivasa Ramanujan (1887).|Birthday of Srinivasa Ramanujan (1887).
12-23 fun us|Festivus|Festivus|Ein Fest „für den Rest von uns“, bekannt aus der Serie „Seinfeld“.|A festival “for the rest of us”, known from the series Seinfeld.
12-24 culture int|Heiligabend|Christmas Eve
12-24 food us|Tag des Eierpunschs|Eggnog Day
12-25 culture int|Weihnachten|Christmas Day
12-25 food us|Tag des Kürbiskuchens|Pumpkin Pie Day
12-26 culture int|Stephanstag (2. Weihnachtstag)|Boxing Day (Saint Stephen’s Day)
12-27 health un|Internationaler Tag der Epidemievorsorge|International Day of Epidemic Preparedness|Geburtstag von Louis Pasteur (1822).|Birthday of Louis Pasteur (1822).
12-27 food us|Tag des Früchtekuchens|Fruitcake Day
12-28 fun us|Tag des Kartenspiels|Card Playing Day
12-29 fun us|Tick-Tack-Tag|Tick Tock Day|Erinnert daran, dass das Jahr fast vorbei ist: Was wolltest du noch erledigen?|A reminder that the year is almost over: what did you still want to do?
12-30 food us|Tag des Specks|Bacon Day
12-31 culture int|Silvester|New Year’s Eve
12-31 food us|Tag des Champagners|Champagne Day
`;
