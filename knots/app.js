(()=>{
'use strict';
Tools.i18n({de:{},en:{seek:'Whole knot timeline',exam:'Nine exam tasks, ten guides. Practise both sheet bends. You must tie six of seven knots and explain their uses.',source:'Official exam list (German)',title:'Knots',library:'Knot library',mirror:'Mirror',search:'Search knots',close:'Close',drag:'Drag to rotate',turn:'Back view',front:'Front view',reset:'Reset view',prev:'Back',warning:'For practice only. Rescue and personal safety require hands-on training.'}});
const $=Tools.$,key='knots.favourites.v1',saved=new Set(Tools.load(key,[]));
const labels=()=>Tools.lang()==='de'?['Alle','Bushcraft','Segeln','Feuerwehr','SBF Binnen','Camping','Klettern','Krawatte/Fliege','Angeln','Kinder','Favoriten']:['All','Bushcraft','Sailing','Fire service','SBF Binnen','Camping','Climbing','Tie/Bow tie','Fishing','Kids','Favourites'];
const icons=[Tools.icon('layout-grid'),Tools.icon('trees'),Tools.icon('sailboat'),Tools.icon('flame'),Tools.icon('anchor'),...['tent','mountain','shirt','fish','mood-kid','star'].map(name=>Tools.icon(name))];
const times=[
  [0,3.9,7,9.8,13.2,17.2],[0,2.6,5.2,7.3,9.9,13.9],
  [0,2.6,4,5.4,6.8,9.2],[0,3,4.6,7.6],[0,2,4.5,6],[0,2.3,4.4,6],
  [0,3.4,7,9.6,11.9,14.5,18],[0,3,6,9],[0,3,6,9,12],[0,3,6,9,12],
  [0,3,6,9,12],[0,3,6,9],[0,3,6,9,12],
  [0,3,6,9],[0,3,6,9],[0,3,6,9,12],[0,3,6,9,12],[0,3,6,9,12],
  [0,3,6,9,12],[0,3,6,9,12,15,18],[0,3,6,9,12,15,18],
  [0,3,6,9,12,15,18]
];
const data=[
['1235689',
'Achterknoten|Stopper am Seilende|Lege das Seil quer vor dich. Halte den linken Teil fest. Falte die rechte Spitze zurück und dann wieder nach rechts, bis ein flaches S entsteht.|Hebe die Spitze über den langen Seilteil zu dir. Halte die Kreuzung fest. Rechts bleibt eine offene Schlaufe.|Führe die Spitze links neben der Schlaufe unter dem langen Seilteil hindurch, von dir weg.|Lege die Spitze von oben in die rechte Schlaufe. Schiebe sie unter dem rechten Rand nach rechts heraus.|Ziehe beide Enden langsam auseinander. Die beiden Bögen der Acht sollen deutlich zu erkennen sein.',
'Figure eight|End stopper|Lay the rope across the table. Hold the left part still. Fold the right tip back and then right again to make a flat S.|Bring the tip over the long part towards you. Pinch the crossing to keep the loop on the right open.|Slide the tip away from you under the long part just left of the loop.|Push the tip down into the right loop. Slide it out under the right rim.|Pull the ends apart slowly. Look for two distinct lobes of an eight.'],
['1259',
'Kreuzknoten|Bündel verschnüren|Nimm zwei Seile. Blau kommt von links, Gelb von rechts. Falte die gelbe Spitze nach rechts zurück. Der gelbe Bogen bleibt rechts offen.|Schiebe die blaue Spitze unter dem gelben Bogen in die Öffnung. Führe sie über den näheren gelben Strang zu dir.|Führe Blau unter beiden gelben Strängen hindurch von dir weg. Lass die gelbe Schlaufe offen.|Lege Blau über den hinteren gelben Strang in die Öffnung. Schiebe die Spitze unter dem gelben Bogen nach links heraus.|Ziehe erst an den kurzen Enden, dann an den langen. Beide blauen Stränge zeigen nach links, beide gelben nach rechts. Nur für Bündel verwenden.',
'Reef knot|Tie a bundle|Use two ropes. Blue starts on the left and yellow on the right. Fold the yellow tip back to the right into a bend opening to the right.|Slide blue under the yellow bend into the opening. Bring it over the nearer yellow strand towards you.|Pass blue away from you under both yellow strands. Keep the bend open.|Bring blue over the far yellow strand into the opening. Slide it out to the left under the bend.|Pull the short ends, then the long ones. Both blue strands exit left and both yellow ones right. For bundles only.'],
['12356',
'Mastwurf|Leine am Pfosten befestigen|Lege das Seil über eine waagerechte Stange. Das lange Ende hängt vor dir. Hole die kurze Spitze von hinten unter der Stange nach vorn.|Lege die Spitze schräg nach links über den langen Strang und die Stange. Halte das entstandene X locker fest.|Führe die Spitze links hinter der Stange nach unten und darunter wieder zu dir.|Schiebe die Spitze zwischen Stange und schrägem Strang von dir weg. Sie tritt zwischen den Windungen aus.|Ziehe beide Enden auseinander. Ein schräger Strang hält die zwei Windungen zusammen. Bei wechselndem Zug kann der Mastwurf rutschen.',
'Clove hitch|Attach a line to a post|Drape the rope over a horizontal rail with the long end near you. Bring the short tip forward under the rail.|Take the tip diagonally left across the long part and over the rail. Hold the X loosely.|Bring the tip down behind the rail on the left and back under towards you.|Push the tip away between the rail and the diagonal strand. It exits between the turns.|Pull the ends apart. A diagonal strand holds two turns together. Changing loads can cause slipping.'],
['12589',
'Überhandknoten|Einfacher Stopper|Lege das Seil quer vor dich. Halte die linke Hälfte fest. Lege die rechte Spitze über den langen Teil und halte die offene Schlaufe fest.|Schiebe die Spitze von unten durch die Schlaufe. Greife sie oben und ziehe eine Handbreit durch.|Ziehe beide Enden auseinander. Die Schlaufe schließt sich zu einem kleinen Stopper. Unter Last kann er sich festsetzen.',
'Overhand knot|Simple stopper|Lay the rope across the table. Hold the left half. Cross the right tip over the long part and pinch the loop open.|Push the tip up through the loop from below. Pull a palm length through.|Pull the ends apart. The loop closes into a small stopper. It can jam under load.'],
['13569',
'Ankerstich|Schlaufe an einer Stange|Falte das Seil in der Mitte. Halte die runde Falte unten vor die Stange. Die zwei Spitzen zeigen nach hinten.|Führe beide Spitzen zusammen hinter der Stange hoch und oben darüber nach vorn.|Stecke beide Spitzen durch die runde Falte und ziehe gleichmäßig nach unten. Der Querstrang liegt über beiden Enden.',
'Cow hitch|Loop around a rail|Fold the rope in half. Hold the fold below and in front of the rail. Point both tips behind it.|Bring both tips up behind the rail and over the top towards you.|Feed both tips through the fold and pull down evenly. The cross strand lies across both ends.'],
['235',
'Rundtörn|Reibung am Poller erhöhen|Halte das lange Ende links unten. Führe die Spitze vorn über die Stange nach hinten.|Hole sie unten nach vorn und lege sie rechts neben der ersten Windung wieder nach oben.|Führe die Spitze über die Stange nach hinten. Halte sie fest. Der Rundtörn allein sichert die Leine nicht.',
'Round turn|Increase friction on a post|Hold the long end at the lower left. Take the tip up and over the rail.|Bring it forward underneath and up beside the first turn on the right.|Take it over the rail again. Keep hold of the tip. A round turn alone does not secure the line.'],
['125',
'Palstek|Festes Auge zum Festmachen an einem Pfahl|Halte die lange Seite links. Forme ein kleines Auge. Der Strang zur rechten Spitze liegt an der Kreuzung oben.|Lege mit dem freien Ende rechts eine große Schlaufe. Sie bestimmt die Größe des festen Auges.|Stecke die Spitze von unten durch das kleine Auge.|Führe die Spitze hinter dem langen Seilteil herum.|Stecke sie von oben durch dasselbe kleine Auge zurück. Lass genug Ende überstehen.|Halte die Spitze mit dem benachbarten Strang fest und ziehe am langen Teil. Die große Schlaufe behält ihre Größe.',
'Bowline|Make a fixed loop to place over a post|Keep the long part on the left. Make a small loop with the strand leading to the right tip on top.|Form a large loop to the right with the free end. This sets the final eye size.|Bring the tip up through the small loop.|Pass it behind and around the long part.|Feed it down through the same small loop. Leave a generous tail.|Hold the tail against the adjacent strand and pull the long part. The large loop keeps its size.'],
...['Einfacher Schotstek','Doppelter Schotstek'].map((name,i)=>['12',
name+'|'+(i?'Unterschiedlich dicke Leinen mit zusätzlicher Windung verbinden':'Zwei verschieden dicke Leinen verbinden')+'|Falte das dickere gelbe Seil zu einem U, offen nach links. Das kurze Ende liegt unten. Stecke Blau von hinten durch das U.|Führe Blau über den unteren gelben Strang, hinter beiden Strängen herum und oben wieder nach vorn.'+(i?'|Wickle Blau ein zweites Mal in derselben Richtung um beide gelben Stränge. Die Windungen liegen nebeneinander.':'')+'|Schiebe Blau unter dem eigenen blauen Strang durch, über Gelb. Ziehe die langen Teile fest. Beide kurzen Enden liegen auf derselben Seite.',
(i?'Double sheet bend|Join unequal lines with an extra turn':'Sheet bend|Join two lines of different thickness')+'|Fold the thicker yellow line into a U opening left with its tail below. Bring blue through the U from behind.|Take blue over the lower yellow strand, behind both strands and back to the front above them.'+(i?'|Wrap both yellow strands again in the same direction. Keep the turns side by side.':'')+'|Tuck blue under its own strand, above yellow. Pull the long parts. Both tails exit on the same side.']),
['2',
'Stopperstek|Eine zweite Leine bei Längszug entlasten|Hier zieht die grüne Leine nach links. Lege eine Windung um die waagerechte Leine. Hole die Spitze unten zurück.|Lege eine zweite Windung links daneben auf der Zugseite. Klemme den langen grünen Strang damit fest.|Kreuze nach rechts und lege dort in gleicher Richtung eine weitere Windung.|Schiebe die Spitze unter dem schrägen Strang durch. Schiebe die Windungen zusammen. Prüfe mit leichtem Zug nach links, ob der Knoten greift. Glatte Leinen können rutschen.',
'Rolling hitch|Relieve a line under lengthwise tension|The green line pulls left. Wrap once around the horizontal line and bring the tip back underneath.|Wrap again to the left on the load side, trapping the long green strand.|Cross to the right and wrap again in the same direction.|Tuck the tip under the diagonal strand. Dress the turns together. Test gently towards the left. Slick lines may slip.'],
['2',
'Webleinstek auf Slip|Fender mit schnell lösbarer Schlaufe befestigen|Lege eine Windung um die Stange und bringe die Spitze unten zu dir.|Kreuze den ersten Strang schräg nach rechts und lege die Spitze über die Stange.|Hole sie unten nach vorn. Falte das freie Ende zu einer Schlaufe.|Schiebe nur die Falte unter dem schrägen Strang durch. Ziehe am langen Teil fest. Zum Lösen ohne Last am kurzen Ende ziehen.',
'Slipped clove hitch|Attach a fender with a quick release|Wrap around the rail and bring the tip forward underneath.|Cross diagonally to the right over the first strand and over the rail.|Bring the end forward underneath and fold it into a bight.|Tuck only the fold under the diagonal strand. Tighten the long part. Pull the short tail to release when unloaded.'],
['125',
'Rundtörn mit zwei halben Schlägen|Leine an einem Ring oder einer Stange festmachen|Halte die lange Seite links. Führe die Spitze über die Stange, darunter zurück und nochmals darüber. Die Windungen liegen nebeneinander.|Lege die Spitze vor dem langen Seilteil vorbei, dahinter herum und durch die gerade gebildete Schlaufe. Ziehe den ersten halben Schlag an.|Wiederhole den halben Schlag in derselben Richtung. Schiebe beide Schläge zusammen. Sie bilden einen Webleinstek um den langen Teil.',
'Round turn and two half hitches|Secure a line to a ring or rail|Keep the long part on the left. Pass the end over the rail, underneath and over again. Keep the turns side by side.|Cross in front of the long part, pass behind it and through the loop just made. Snug the first half hitch.|Repeat in the same direction. Slide the hitches together. They form a clove hitch around the long part.'],
['2',
'Belegen einer Klampe mit Kopfschlag|Eine Festmacherleine an einer Klampe sichern|Die Leine kommt von links. Führe sie zuerst um den weiter entfernten rechten Fuß und hinten um den linken Fuß.|Lege die Leine diagonal über die Mitte und unter dem rechten Horn herum.|Kreuze zurück und bilde eine Acht. Drehe eine Schlaufe so, dass die freie Spitze unter dem zurücklaufenden Strang liegt.|Lege die Schlaufe über das linke Horn und ziehe fest. Zwei parallele Stränge liegen oben über der Diagonalen. Die Spitze ist darunter eingeklemmt.',
'Cleat hitch with locking turn|Secure a mooring line to a cleat|The line comes from the left. Go round the farther right base first, then behind the left base.|Cross over the centre and around under the right horn.|Cross back in a figure eight. Twist a loop with the tail under the returning strand.|Drop the loop over the left horn and snug it. Two parallel strands cross the diagonal on top. The tail is trapped underneath.'],
['15',
'Zwei halbe Schläge|Wäscheleine am Gestänge befestigen|Lege die Leine von vorn über die Stange. Hole das kurze Ende hinten nach unten und rechts neben der langen Leine hervor.|Führe das Ende vor der langen Leine nach links und dahinter zurück. Stecke es von hinten durch das kleine Auge rechts.|Lege darunter einen zweiten Schlag in derselben Richtung. Zieh beide Schläge dicht zusammen und prüfe mit leichtem Zug, ob sie halten.',
'Two half hitches|Fasten a clothesline to a pole|Pass the line over the pole from the front. Bring the short end down behind it and out to the right of the long line.|Cross the long line to the left in front and return behind it. Pass the end forward through the small opening on the right.|Repeat below in the same direction. Snug the two hitches together and check with a gentle pull.'],
['1568',
'Sackstich als Schlaufe|Feste Schlaufe im doppelt gelegten Seil|Falte das Seil in der Mitte. Halte beide Stränge wie ein einziges Seil zusammen. Die Falte ist deine Spitze.|Lege mit dem doppelten Seil ein Auge. Führe die Falte über die beiden langen Stränge und dahinter herum.|Schiebe die Falte von hinten durch das Auge nach rechts. Ziehe die Schlaufe und beide Stränge auseinander. Sie sollen parallel liegen.',
'Overhand loop|Fixed loop in doubled rope|Fold the rope in half. Hold both strands as one. The fold is your working tip.|Make a loop with the doubled rope. Take the fold over both long strands and around behind them.|Push the fold forward through the opening to the right. Pull the loop away from both strands. Keep them parallel.'],
['7',
'Four-in-Hand|Schmaler Krawattenknoten|Übe vor dem Spiegel. Lege die Krawatte um den Kragen. Im Spiegel hängt das breite Ende rechts und tiefer. Lege es vorn über das schmale nach links.|Führe das breite Ende hinter dem schmalen nach rechts. Die goldene Rückseite zeigt zu dir. Zieh die Wicklung leicht an.|Wickle es vorn wieder nach links. Lass einen Finger unter diesem Querband.|Schiebe das breite Ende von unten durch die Halsöffnung nach oben und vorn unter dem Querband nach unten. Halte das schmale Ende und schiebe den Knoten hoch.',
'Four-in-hand|Narrow necktie knot|Use a mirror. Drape the tie around your collar. In the mirror the wide end hangs lower on the right. Cross it over the narrow end to the left.|Take the wide end behind the narrow end to the right. The gold back faces you. Snug the wrap gently.|Bring it across the front to the left. Keep a finger under this band.|Feed the wide end up through the neck opening from below and down under the front band. Hold the narrow end and slide the knot up.'],
['8',
'Clinchknoten|Angelschnur an einer Öse befestigen|Übe mit einem Ring ohne Haken. Stecke etwa 15 cm Schnur durch die Öse. Halte die kleine Öffnung direkt daneben frei.|Wickle das kurze Ende fünfmal um die lange Schnur. Arbeite von der Öse weg.|Führe das kurze Ende außen an den Windungen entlang zur Öse zurück.|Stecke es durch die kleine Öffnung direkt an der Öse. Befeuchte die Schnur und ziehe langsam am langen Teil. Die Windungen sollen nebeneinander liegen.',
'Clinch knot|Attach fishing line to an eye|Practise with a ring without a hook. Pass about 15 cm of line through the eye. Keep a small gap open beside it.|Wind the short end around the long line five times, moving away from the eye.|Bring the short end back outside the turns towards the eye.|Thread it through the small gap next to the eye. Wet the line and pull slowly on the long part. The turns should sit side by side.'],
['79',
'Schleife|Zwei Hasenohren oder eine Fliege binden|Nimm zwei verschiedenfarbige Bänder. Für die Fliege übe mit den beiden Enden flach auf dem Tisch. Lege Blau über Gelb.|Stecke Blau unter Gelb durch. Zieh die Enden auseinander. Blau liegt jetzt rechts.|Falte jedes Ende zu einem Hasenohr. Halte die Ohren unten fest.|Lege das blaue Ohr von rechts über das gelbe. Schiebe das blaue Ohr unter dem gelben durch die Öffnung. Ziehe an beiden Ohren. Bei der Fliege die Flügel flach ausbreiten. Zum Öffnen an einem freien Ende ziehen.',
'Bow|Two bunny ears or a bow tie|Use two different coloured ribbons. For a bow tie practise with both ends flat on a table. Cross blue over yellow.|Tuck blue under yellow. Pull the ends apart. Blue is now on the right.|Fold each end into a bunny ear. Pinch the base of each ear.|Cross the blue ear from the right over the yellow ear. Tuck the blue ear under the yellow one through the opening. Pull both ears. Flatten the wings for a bow tie. Pull a loose end to undo it.'],
['125',
'Einfache Schlinge|Eine verstellbare Schlaufe um ein Bündel legen|Lege das lange Seilstück nach links. Biege die rechte Spitze in einem großen Bogen zurück. Die Größe des Bogens bestimmt die Öffnung.|Kreuze mit der Spitze vor dem langen Seil nach oben. Halte die Kreuzung fest.|Führe die Spitze hinter dem langen Seil nach unten und lass links neben der Kreuzung ein kleines Auge offen.|Stecke die Spitze von hinten durch das kleine Auge. Zieh nur den kleinen Knoten fest. Prüfe, ob das lange Seil darin gleitet. Halte die Schlinge von Hals und Körper fern.',
'Simple noose|Make an adjustable loop around a bundle|Keep the long strand on the left. Curve the right end back in a large loop. Its size sets the opening.|Cross upwards in front of the long strand. Pinch the crossing.|Bring the tip down behind the long strand. Keep a small opening to the left of the crossing.|Feed the tip forward through that opening. Snug only the small knot. Check that the long strand slides. Keep the loop away from the neck and body.'],
['15',
'Cobra-Lanyard|Flaches Schlüsselband aus Paracord|Lege eine doppelte Kernschlaufe mit der Rundung nach rechts. Lege eine lange Knüpfschnur mittig dahinter. Ihre Hälften sind blau und gelb.|Führe Blau vor beiden Kernsträngen nach unten. Lass oben eine kleine Bucht. Lege Gelb über das blaue Ende.|Führe Gelb hinter dem Kern nach oben und nach vorn durch die blaue Bucht. Zieh beide Enden gleichmäßig an.|Wechsle die Seite. Führe Blau von unten vor dem Kern nach oben. Lege Gelb darüber und führe es hinten zurück durch die blaue Bucht. Zieh beide Enden gleichmäßig an.|Wiederhole das Paar. Blau läuft immer vor dem Kern. Lass die letzten beiden Knoten locker.|Stecke die Enden unter die letzten Windungen zurück. Zieh die Windungen einzeln nach und lass die Schlaufe rechts frei.',
'Cobra lanyard|Weave a flat paracord key fob|Lay a doubled core with its loop on the right. Centre a long weaving cord behind it. The halves are blue and yellow.|Bring blue down across the front of both strands. Leave a small bend above. Take yellow over the blue end.|Pass yellow behind the core and up through the blue bend from the back. Pull both ends evenly.|Switch sides. Bring blue up across the front. Pass yellow over it and behind the core, then through the blue bend. Pull both ends evenly.|Repeat the pair. Blue always passes in front of the core. Keep the last two knots loose.|Tuck both ends back underneath the last wraps. Snug each wrap in turn. Keep the loop on the right clear.'],
['9',
'Schuhschleife|Schnürsenkel mit einer ersten Schlaufe binden|Nimm Blau links und Gelb rechts. Lege Blau über Gelb.|Führe Blau unter Gelb hindurch. Zieh die beiden Enden auseinander. Blau liegt jetzt rechts.|Falte nur Blau zu einem Ohr. Halte es unten zwischen Daumen und Zeigefinger fest.|Lege Gelb um den Fuß des blauen Ohrs. Halte mit dem Daumen eine kleine Öffnung frei.|Falte Gelb und schiebe die Falte durch die Öffnung. Die gelbe Spitze bleibt draußen.|Zieh an beiden Ohren gleichzeitig. Zum Öffnen ziehst du an einer losen Spitze.',
'Shoelace bow|Tie shoes by making one loop first|Hold blue on the left and yellow on the right. Cross blue over yellow.|Tuck blue under yellow. Pull the ends apart. Blue is now on the right.|Fold only blue into an ear. Pinch the base between your thumb and index finger.|Wrap yellow around the base of the blue ear. Keep a small gap open with your thumb.|Fold yellow and push the fold through the gap. Leave the yellow tip outside.|Pull both ears together. To untie, pull a loose tip.'],
['7',
'Windsor-Knoten|Breiter, symmetrischer Krawattenknoten|Stell dich vor den Spiegel. Das breite Ende hängt im Spiegel rechts deutlich tiefer. Lege es vorn über das schmale Ende nach links.|Schiebe das breite Ende von unten durch die Halsöffnung. Klappe es vorn über das linke Halsband nach links unten. Zieh die linke Wicklung leicht an.|Führe das breite Ende hinter dem schmalen nach rechts. Die goldene Rückseite zeigt jetzt zu dir.|Lege es vorn über das rechte Halsband. Schiebe es von oben durch die Halsöffnung und hole es rechts unten hervor. Zieh die rechte Wicklung leicht an.|Lege das breite Ende glatt von rechts nach links über beide Wicklungen. Lass einen Finger unter dem Querband.|Schiebe das breite Ende von unten durch die Halsöffnung und vorn unter dem Querband nach unten. Halte das schmale Ende fest und schiebe den Knoten mittig zum Kragen.',
'Full Windsor|Wide, symmetrical necktie knot|Face a mirror. In the mirror the wide end hangs much lower on the right. Cross it over the narrow end to the left.|Bring the wide end up through the neck opening from below. Fold it down over the left neck band. Snug the left wrap gently.|Pass the wide end behind the narrow end to the right. The gold back faces you now.|Lift it over the right neck band. Feed it down through the neck opening and out to the right. Snug the right wrap gently.|Take the wide end across both wraps from right to left. Keep a finger under this front band.|Bring the wide end up through the neck opening and slide it down under the front band. Hold the narrow end and slide the knot up to the centre of your collar.']
];
const examOrder=[0,1,6,7,8,9,2,10,11,12];
// The final interval includes an inspection of the dressed knot.
const ends=times.map(t=>t.at(-1));
const settle=1.8;
for(const t of times)t[t.length-1]+=settle;
const simulated=i=>i<4||i===6||i===17||i===20;
const en=()=>Tools.lang()==='en';
function words(i){
  const parts=data[i][en()?2:1].split('|');
  if(!en()&&filter===4&&i===2)parts[0]='Webleinstek';
  if(!en()&&filter===4&&i===0)parts[0]='Achtknoten';
  return parts;
}
let filter=0,active=0,step=-1,yaw=0,pitch=0;
const previews=[];
let loading;
function loadTracks(){
  loading??=fetch('motion.json').then(response=>{
    if(!response.ok)throw new Error();
    return response.json();
  }).then(data=>{
    tracks=data;
    if(step<0&&$('detail').open)draw();
  }).finally(()=>{loading=null;});
  return loading;
}
function finished(canvas,i,yaw=0,pitch=0){
  window.drawRope(canvas,i,yaw,pitch,ends[i],tracks?.[i],0,1);
}
// Only solve models near the viewport. Keep each rendered preview across filters.
const visible=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const canvas=entry.target,i=Number(canvas.dataset.knot);
    visible.unobserve(canvas);
    if(!tracks){
      loadTracks().then(()=>finished(canvas,i)).catch(()=>window.drawRope(canvas,i));
    }else finished(canvas,i);
  }
},{rootMargin:'250px'});
const types=[
  ['Stopperknoten','Stopper','Achtknoten · Achterknoten · Figure eight'],
  ['Bindeknoten','Binding knot','Flachknoten · Square knot'],
  ['Befestigungsknoten','Hitch','Webleinstek · Webeleinstek · Mastwurf · Clove hitch'],
  ['Stopperknoten','Stopper','Überhandknoten · Overhand knot'],
  ['Befestigungsknoten','Hitch','Lerchenkopf · Cow hitch'],
  ['Windung','Turn','Rundtörn · Round turn'] ,
  ['Schlaufe','Loop','Palstek · Bowline'],
  ['Verbindungsknoten','Bend','Schotstek · Sheet bend'],
  ['Verbindungsknoten','Bend','Doppelter Schotstek · Double sheet bend'],
  ['Klemmknoten','Friction hitch','Stopperstek · Rolling hitch'],
  ['Befestigungsknoten','Hitch','Mastwurf auf Slip · Slipped clove hitch'],
  ['Befestigungsknoten','Hitch','Rundtörn mit zwei halben Schlägen · Round turn and two half hitches'],
  ['Belegen','Cleat','Kopfschlag · Cleat hitch'],
  ['Befestigungsknoten','Hitch','Halber Schlag · Half hitch'],
  ['Schlaufe','Loop','Sackstich · Überhandschlaufe · Overhand on a bight'],
  ['Krawatte','Necktie','Einfacher Krawattenknoten · Four in hand'],
  ['Angelknoten','Fishing knot','Klammerknoten · Clinch'],
  ['Bindeknoten','Binding knot','Hasenohren · Fliege · Bow tie'],
  ['Laufschlinge','Sliding loop','Schlinge · Laufknoten · Noose'],
  ['Flechtknoten','Decorative weave','Kobraknoten · Cobra Lanyard · Solomon bar · Paracord'],
  ['Bindeknoten','Binding knot','Schnürsenkel · Schuhe binden · Shoelaces'],
  ['Krawatte','Necktie','Doppelter Windsor · Voller Windsor · Full Windsor · Double Windsor']
];
let mirrored=false;
function directions(text){
  if(!mirrored)return text;
  return text.replace(/\b(left|right|link|recht)/gi,word=>{
    const other={left:'right',right:'left',link:'recht',recht:'link'}[word.toLowerCase()];
    return word[0]===word[0].toUpperCase()?other[0].toUpperCase()+other.slice(1):other;
  });
}
function openKnot(i){
  active=i;
  $('detail').showModal();
  change(-1);
}

function render(){
  $('filters').innerHTML=labels().map((s,i)=>`<button aria-pressed="${filter===i}">${icons[i]}${s}</button>`).join('');
  [...$('filters').children].forEach((b,i)=>b.onclick=()=>{filter=i;render();$('filters').children[i].focus();});
  const grid=$('grid'),hit=Tools.search.query($('query').value);
  grid.replaceChildren();
  $('exam').hidden=filter!==4;
  const order=filter===4?examOrder:data.map((_,i)=>i);
  if(filter===9)order.unshift(...order.splice(order.indexOf(20),1));
  order.forEach(i=>{
    const [tags,de,eng]=data[i];
    const fav=saved.has(i);
    if((filter===10?!fav:filter>0&&filter!==4&&!tags.includes(filter))||!hit([de,eng].map(v=>v.split('|').slice(0,2).join(' ')).concat(types[i]).join(' ')))return;
    const [name,use]=words(i),card=document.createElement('article'),medium=i===2||(i>=6&&i!==17&&i!==20);
    card.innerHTML=`<button class="open"><span class="plot"><canvas width="504" height="286"></canvas></span><span class="level ${medium?'medium':''}">${medium?(en()?'Medium':'Mittel'):(en()?'Easy':'Einfach')}</span><span class="caption"><span><strong>${name}</strong><small>${use}</small></span>${Tools.icon('arrow-right')}</span></button><button class="mark btn icon" aria-label="${labels()[10]} · ${name}" aria-pressed="${fav}">${icons[10]}</button>`;
    grid.append(card);
    const canvas=card.querySelector("canvas");
    if(previews[i])canvas.replaceWith(previews[i]);
    else{canvas.dataset.knot=i;previews[i]=canvas;visible.observe(canvas);}
    card.firstChild.onclick=()=>openKnot(i);
    card.lastChild.onclick=()=>{
      if(fav)saved.delete(i);else saved.add(i);
      if(!Tools.save(key,[...saved]))Tools.notSaved();
      if(filter===10)render();else card.lastChild.setAttribute('aria-pressed',String(!fav));
    };
  });
  if(!grid.childElementCount)grid.textContent=en()?'No matching knots.':'Keine passenden Knoten.';
  guide();
}
const model=$('model');
let tracks,position=0,frame=0,last=0,rate=1;
// Match the bitmap to the actual plot, including changes in instruction height.
function fitModel(){
  const w=model.clientWidth,h=model.clientHeight;
  if(!w||!h)return false;
  const scale=Math.min(2,Math.sqrt(360000/(w*h)));
  const width=Math.round(w*scale),height=Math.round(h*scale);
  if(model.width===width&&model.height===height)return false;
  model.width=width;
  model.height=height;
  return true;
}
new ResizeObserver(()=>{if(fitModel())draw();}).observe(model);
function draw(){
  fitModel();
  const end=ends[active],t=Math.max(0,Math.min(1,(position-end)/settle));
  const pull=t*t*(3-2*t);
  if(step<0){
    if(!tracks){
      model.getContext('2d').clearRect(0,0,model.width,model.height);
      loadTracks().catch(()=>{if(step<0&&!tracks)window.drawRope(model,active,yaw,pitch);});
    }
    else finished(model,active,yaw,pitch);
  }else window.drawRope(model,active,yaw,pitch,Math.min(position,end),tracks?.[active],step,pull);
  const snug=step>=0&&window.drawRope.stage(active,position).pulling;
  const tie=active===15||active===21;
  $('result').hidden=t===0&&!snug&&!tie;
  if(snug){
    $('result').textContent=tie?(en()?'Snug the wrap':'Wicklung anziehen'):(en()?'Pull both ends':'Beide Enden anziehen');
    return;
  }
  if(tie&&t===0){
    $('result').textContent=en()?'Gold seam · reverse side':'Gold mit Naht · Rückseite';
    return;
  }
  $('result').textContent=simulated(active)&&active!==17&&active!==20?(en()?'Close-up':'Nahansicht'):
    (en()?'Tightened · illustration':'Zugezogen · Modell');
}
function viewLabel(){
  const back=Math.cos(yaw)<0;
  $('turn').title=back?(en()?'Front view':'Vorderseite'):(en()?'Back view':'Rückseite');
  $('turn').setAttribute('aria-label',$('turn').title);
}
function reset(){yaw=pitch=0;viewLabel();draw();}
function action(button,icon,name,withText=false){
  button.title=name;
  button.setAttribute('aria-label',name);
  button.classList.toggle('icon',!withText);
  button.innerHTML=icon;
  if(withText)button.append(document.createTextNode(name));
}
function label(){
  const done=position>=times[active][step+1];
  if(frame)action($('play'),Tools.icon('player-pause'),'Pause');
  else if(done)action($('play'),Tools.icon('rotate-clockwise'),en()?'Replay step':'Schritt erneut abspielen');
  else action($('play'),Tools.icon('player-play'),en()?'Play':'Abspielen');
  $('speed').textContent=rate===1?'1×':'½×';
  $('speed').setAttribute('aria-label',(en()?'Speed ':'Tempo ')+$('speed').textContent);
}
function pause(){
  cancelAnimationFrame(frame);
  frame=0;
  label();
}
function tick(now){
  const end=times[active][step+1];
  position=Math.min(end,position+Math.max(0,Math.min(100,now-last))*rate/1000);
  last=now;
  syncTimeline();
  draw();
  if(position>=end)pause();
  else frame=requestAnimationFrame(tick);
}
function play(){
  if(frame){pause();return;}
  if(position>=times[active][step+1])position=times[active][step];
  last=performance.now();
  frame=requestAnimationFrame(tick);
  label();
}
function guide(){
  const [name,use,...steps]=words(active),intro=step<0;
  viewLabel();
  const dots=$('dots');
  if(dots.childElementCount!==steps.length){
    dots.replaceChildren();
    steps.forEach((_,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=String(i+1);
      button.onclick=()=>change(i);
      dots.append(button);
    });
  }
  [...dots.children].forEach((button,i)=>{
    button.setAttribute('aria-label',(en()?'Step ':'Schritt ')+(i+1));
    button.setAttribute('aria-current',step===i?'step':'false');
    button.classList.toggle('past',i<step);
  });
  const equipment=active>=13?[2,0,4,5,6,0,7,8,4][active-13]:[1,7,8,9].includes(active)?1:active===12?3:[2,4,5,10,11].includes(active)?2:0;
  $('name').textContent=name;
  const [de,eng,aliases]=types[active];
  const other=aliases.split(' · ').filter(alias=>alias!==name).join(' · ');
  $('kind').textContent=intro?[en()?eng:de,other].filter(Boolean).join(' · '):(en()?'Drag to rotate':'Zum Drehen ziehen');
  $('mirror').setAttribute('aria-pressed',String(mirrored));
  model.classList.toggle('mirrored',mirrored);
  $('lesson').hidden=intro;
  $('guide').textContent=intro?use+' · '+(en()?['One rope','Two ropes','One rope and a rail','One rope and a cleat','One necktie','Line and a ring','Two ribbons','Core loop and weaving cord','Two lace ends'][equipment]:['Ein Seil','Zwei Seile','Ein Seil und eine Stange','Ein Seil und eine Klampe','Eine Krawatte','Schnur und Ring','Zwei Bänder','Kernschlaufe und Knüpfschnur','Zwei Schnürsenkelenden'][equipment]):
    (en()?'Step ':'Schritt ')+(step+1)+' / '+steps.length+' · '+directions(steps[step]);
  $('tip').textContent=(!simulated(active)?(en()?'Path demo · ':'Seilverlauf · '):'')+(active===14?(en()?'Follow the fold.':'Folge der Falte.'):[17,19,20].includes(active)?(en()?'Watch both colours.':'Achte auf beide Farben.'):[15,21].includes(active)?(en()?'Follow the striped wide end.':'Folge dem breiten, gestreiften Ende.'):(en()?'Follow the black tip with the white band.':'Folge der schwarzen Spitze mit weißem Ring.'));
  $('prev').hidden=intro;
  if(intro)action($('next'),Tools.icon('player-play'),en()?'Learn to tie':'Binden lernen',true);
  else if(step===steps.length-1)action($('next'),Tools.icon('check'),en()?'Done':'Fertig',true);
  else action($('next'),Tools.icon('player-skip-forward'),en()?'Next step':'Nächster Schritt');
  label();
}
function change(n){
  pause();
  step=n;
  position=times[active][Math.max(n,0)];
  $('seek').max=times[active].length-1;
  syncTimeline();
  guide();
  if(n<=0)reset();else draw();
  if(n>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
}
$('play').onclick=play;
$('speed').onclick=()=>{rate=rate===1?.5:1;label();};
// Give each action the same space, including the short tucks.
function syncTimeline(){
  if(step<0)return;
  const t=times[active];
  $('seek').value=step+(position-t[step])/(t[step+1]-t[step]);
}
$('seek').oninput=()=>{
  pause();
  const v=Number($('seek').value),t=times[active];
  const n=Math.min(Math.floor(v),t.length-2);
  position=t[n]+(v-n)*(t[n+1]-t[n]);
  if(step!==n){step=n;guide();}
  label();draw();
};
$('detail').onclose=pause;
$('prev').onclick=()=>change(step-1);
$('next').onclick=async()=>{
  if(step===times[active].length-2){$('detail').close();return;}
  if(!tracks){
    $('next').disabled=true;
    try{
      await loadTracks();
    }catch{
      $('guide').textContent=en()?'Could not load motion. Retry online.':'Animation konnte nicht geladen werden. Online erneut versuchen.';
      return;
    }finally{$('next').disabled=false;}
    if(!$('detail').open)return;
  }
  change(step+1);
};
$('mirror').onclick=()=>{pause();mirrored=!mirrored;guide();};
$('reset').onclick=()=>{pause();mirrored=false;guide();reset();};
$('turn').onclick=()=>{pause();yaw=Math.cos(yaw)<0?0:Math.PI;pitch=0;viewLabel();draw();};
let start;
model.onpointerdown=e=>{pause();model.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,yaw,pitch];};
model.onpointermove=e=>{
  if(!start||!model.hasPointerCapture(e.pointerId))return;
  yaw=start[2]+(e.clientX-start[0])*(mirrored?-.015:.015);
  viewLabel();
  pitch=start[3]-(e.clientY-start[1])*.015;
  draw();
};
$('close').onclick=()=>$('detail').close();
$('query').oninput=render;
Tools.onLang(render);
Tools.mcp.register({name:'list_knots',title:'List knots',readOnly:true,description:'Read the knot library and practice instructions.',execute:()=>({knots:data.map((_,i)=>words(i))})});
render();
})();
