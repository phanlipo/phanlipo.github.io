/* TycoonUI – all screens of a build-up game (rules: tycoon.js) for any theme: overview with picture, running work,
   next goal and news, and five areas – collect, produce, market, grow, contest. Needs common.js, toolbox.js and
   tycoon.js, an empty <main id="game"></main> and in the menu a button #btnReset (texts: brewery/index.html):

     Tools.i18n({ de, en });        // texts of the page itself (title, sub …), in the page as in every app
     const ui = TycoonUI.start({
       theme,                       // see tycoon.js, plus the fields below
       storage: 'brewery',          // saves <storage>.game.v1 (the game) and <storage>.view.v1 (open area, recipes)
     });
   Extra fields of the theme for the screens:
     icons   { gather, make, market, grow, contest }          each { icon }, the areas (and team, if there is staff)
     text    { de, en }   replaces words below (TEXT) – at least the names of the areas and the 'ty.wishHigh.<param>' /
                          'ty.wishLow.<param>' sentences of the jury
     money   { digits: 0 }    whole euros instead of cents (default 2)
     agent   { product, batch, unit, tour }    English nouns for the descriptions of the WebMCP tools
     scene   info => SVG markup, 320 × 130     { stage, slots, rooms, working, ready, lots, extras }; leave it out for no picture
   Write icon names literally in the theme (never put together), so they get into the sprite.
   WebMCP tools (list them in tool:webmcp): get_state, start_tour, start_batch, collect_batch, buy_material, sell_batch */
(function (root) {
  'use strict';

  const TEXT = {
    de: {
      'ty.areas': 'Bereiche', 'ty.over': 'Übersicht', 'ty.gather': 'Sammeln', 'ty.make': 'Herstellen', 'ty.market': 'Markt', 'ty.grow': 'Ausbau', 'ty.contest': 'Wettbewerb',
      'ty.money': 'Geld', 'ty.rep': 'Ruf', 'ty.runningH': 'Läuft gerade', 'ty.idle': 'Gerade ist nichts zu tun – schick dich auf Tour oder setz etwas an.', 'ty.goalH': 'Nächstes Ziel',
      'ty.goalPay': 'Belohnung: {money}', 'ty.goalsDone': 'Alle Ziele geschafft!', 'ty.newsH': 'Neuigkeiten', 'ty.readyTag': 'fertig', 'ty.todayTag': 'heute',
      'ty.gatherH': 'Sammeln', 'ty.gatherIntro': '', 'ty.finds': 'bringt etwa {what}', 'ty.go': 'Los', 'ty.back': 'zurück in {time}', 'ty.tourBusy': 'Du bist gerade unterwegs.',
      'ty.makeH': 'In Arbeit', 'ty.recipeH': 'Neu ansetzen', 'ty.start': 'Ansetzen', 'ty.collect': 'Abholen', 'ty.collectEarly': 'Jetzt schon abholen',
      'ty.running': 'noch {time}', 'ty.ready': 'fertig', 'ty.empty': 'Platz frei', 'ty.full': 'Alle Plätze sind belegt.',
      'ty.earlyWarn': 'Zu früh: etwa {n} Stück gehen verloren, und die Qualität leidet.', 'ty.restHint': 'Darf ruhig liegen bleiben – das macht es etwas besser.',
      'ty.notYet': 'Abholen geht frühestens in {time}.', 'ty.units': '{n} Stück', 'ty.needPack': 'Es fehlen {n} Stück zum Verpacken.', 'ty.slots': 'Plätze: {n}, je {size} Stück',
      'ty.kinds': 'Sorte wählen', 'ty.levelLock': 'Ab Stufe {n}', 'ty.takes': 'Dauert {time}, ergibt {units}.', 'ty.need': 'Gebraucht:', 'ty.have': 'da: {n}',
      'ty.buyMissing': 'Fehlendes kaufen · {money}', 'ty.best': 'Bestes Rezept laden ({q} Punkte)', 'ty.last': 'Letztes Mal ({q} Punkte):', 'ty.never': 'Noch nie gemacht – probier es aus. Danach verrät dir die Prüfung, was nicht passt.',
      'ty.taster': 'Prüfung', 'ty.tasterFine': 'Alles stimmt.', 'ty.slightly': '{what} (leicht)', 'ty.clearly': '{what} (deutlich)',
      'ty.stockH': 'Lager', 'ty.stockEmpty': 'Das Lager ist leer.', 'ty.materialsH': 'Material', 'ty.quality': 'Qualität {q} von 100', 'ty.sellAll': 'Alle {n} · {money}', 'ty.sellSome': '{n} · {money}',
      'ty.sellFor': 'Verkaufen:', 'ty.demandHigh': 'heute gefragt', 'ty.demandLow': 'heute wenig gefragt', 'ty.demandOk': 'normale Nachfrage', 'ty.flooded': 'Der Markt ist gerade satt – in ein paar Stunden zahlen sie wieder mehr.',
      'ty.buyLot': '{n} · {money}', 'ty.inStock': 'Vorrat: {n}', 'ty.buyLabel': '{what} kaufen: {n} für {money}', 'ty.sellLabel': '{what} verkaufen: {n} für {money}', 'ty.sellMat': '{n} verkaufen · {money}',
      'ty.stageH': 'Dein Betrieb', 'ty.next': 'Als Nächstes: {name}', 'ty.move': 'Umziehen · {money}', 'ty.moveNeeds': 'Braucht {rep} Ruf und {money}.', 'ty.biggest': 'Größer geht es nicht.',
      'ty.skillsH': 'Weiterbildung', 'ty.level': 'Stufe {n} von {max}', 'ty.learn': 'Lernen · {money}', 'ty.learnLabel': '{name}: Stufe {n} lernen für {money}', 'ty.takesOnly': 'dauert {time}', 'ty.maxed': 'ausgelernt', 'ty.learning': 'lernt noch {time}', 'ty.learnBusy': 'Immer nur eine Weiterbildung zur Zeit.',
      'ty.extrasH': 'Anschaffungen', 'ty.owned': 'vorhanden', 'ty.get': 'Kaufen · {money}', 'ty.getLabel': '{name} kaufen für {money}', 'ty.fromStage': 'ab {name}',
      'ty.contestH': 'Heute: {name}', 'ty.contestIntro': 'Jeden Tag ein Wettbewerb.', 'ty.prize': 'Preisgeld: {a} · {b} · {c}', 'ty.enter': '{n} Stück einreichen', 'ty.enterLabel': '{n} Stück einreichen, Qualität {q}', 'ty.noEntry': 'Du brauchst {n} Stück {name}.',
      'ty.comingH': 'Nächste Tage', 'ty.tomorrow': 'Morgen', 'ty.resultH': 'Ergebnis', 'ty.place': 'Platz {n}', 'ty.points': '{n} Punkte', 'ty.you': 'Du', 'ty.boardH': 'Rangliste', 'ty.repN': '{n} Ruf',
      'ty.missMoney': 'Es fehlen {money}.', 'ty.missMaterial': 'Es fehlt: {what}.', 'ty.cannot': 'Das geht gerade nicht.', 'ty.bought': 'Gekauft: {what}', 'ty.soldMat': 'Verkauft für {money}',
      'ty.log.start': 'Es geht los!', 'ty.log.found': '{tour}: {found} mitgebracht.', 'ty.log.trained': '{skill}: Stufe {level} geschafft.', 'ty.log.unlocked': 'Neu gelernt: {product}.',
      'ty.log.goal': 'Ziel erreicht! {money} Belohnung.', 'ty.log.collected': '{n} Stück {product}, Qualität {q}.', 'ty.log.lost': 'Zu früh abgeholt: {n} Stück verloren.', 'ty.log.pests': 'Schädlinge: {n} Stück weniger.',
      'ty.log.renewal': '{extra} · Folgezahlung: {money}.', 'ty.service': '{name} · Gesamt: {n} · Noch {left} bis zum nächsten Fall', 'ty.due': 'Aktiv: {n} · Morgen: {money}',
      'ty.log.sold': '{n} Stück {product} für {money} verkauft.', 'ty.log.moved': 'Umgezogen: {stage}!', 'ty.log.extra': 'Neu dabei: {extra}.', 'ty.log.contest': 'Wettbewerb {product}: Platz {place}, {money} Preisgeld.', 'ty.log.won': 'Du bist die Nummer 1!',
      'ty.resetQ': 'Den ganzen Spielstand löschen und neu anfangen?', 'ty.saveFail': 'Der Spielstand konnte nicht gespeichert werden.',
      'ty.team': 'Team', 'ty.teamH': 'Dein Team', 'ty.teamIntro': 'Löhne gehen von jedem Verkauf ab, zurzeit {money} je Stück. Wer nichts zu tun hat, kostet nichts.', 'ty.heads': '{n} von {max}', 'ty.wage': 'Lohn {money} je Stück',
      'ty.hire': 'Einstellen · {money}', 'ty.hireLabel': '{name} einstellen für {money}', 'ty.promote': 'Fortbilden · {money}', 'ty.promoteLabel': 'Zu {name} fortbilden für {money}', 'ty.grant': 'Förderung beantragen', 'ty.grantLabel': 'Förderung für {name} beantragen, dauert {time}', 'ty.grantReady': 'Förderung bewilligt: Kosten und Lohn sinken auf {n} %.',
      'ty.tuning': '{name} · Basisqualität {q}/100 · Anpassungen: {n} · Noch {left} bis zur nächsten Anpassung', 'ty.optimal': '{name} · Basisqualität 100/100 · Anpassungen: {n} · Optimal',
      'ty.hiringNow': 'fängt an in {time}', 'ty.grantNow': 'Antrag läuft noch {time}', 'ty.hireBusy': 'Immer nur eine Einstellung oder ein Antrag zur Zeit.', 'ty.teamFull': 'voll besetzt', 'ty.growing': 'Erfahrung: {n} von {max}, dann {name}',
      'ty.needs': 'Braucht: {what}', 'ty.slotsHands': 'Plätze: {rooms}, besetzbar: {n}, je {size} Stück', 'ty.autoH': 'Automatisierung: {n} %', 'ty.autoText': 'Bringt etwa {n} je Stunde von allein, bis {max} warten.', 'ty.missRep': 'Es fehlen {n} Ruf.',
      'ty.crowded': 'Dafür fehlt ein freier Platz.',
      'ty.pause': 'Pausieren', 'ty.resume': 'Weiterarbeiten', 'ty.pauseLabel': '{name}: Pausieren', 'ty.resumeLabel': '{name}: Weiterarbeiten', 'ty.onBreak': 'macht Pause – du übernimmst selbst',
      'ty.ordersH': 'Anweisungen', 'ty.ordersText': 'Dein Team arbeitet auch, wenn die App zu ist, bis zu 48 Stunden am Stück.', 'ty.planNext': 'Als Nächstes herstellen', 'ty.planAuto': 'Erst Neues, dann nach Erlös', 'ty.planNone': 'Stell zuerst selbst etwas her. Dein Team arbeitet nach deinem besten Rezept.', 'ty.reserve': 'Geldreserve in €, an die der Einkauf nicht geht',
      'ty.stockFull': 'Das Lager ist voll, deshalb setzt dein Team gerade nichts Neues an. Verkauf etwas oder stell Verschiedenes her.', 'ty.workedH': 'Dein Team hat gearbeitet', 'ty.toNews': 'Neuigkeiten ansehen',
      'ty.log.worked': 'Dein Team: {what}.', 'ty.did.started': '{n} angesetzt', 'ty.did.made': '{units} fertig', 'ty.did.sold': '{units} verkauft für {money}', 'ty.did.spent': 'für {money} eingekauft',
      'ty.log.hired': 'Neu im Team: {staff}.', 'ty.log.granted': 'Förderung bewilligt: {staff}.', 'ty.log.grown': '{staff} ist jetzt {into}.',
      'ty.eventH': 'Heute und morgen', 'ty.eventToday': 'Heute: {name}', 'ty.eventTomorrow': 'Morgen: {name}', 'ty.demandFactor': '{name}: Nachfrage {f} %', 'ty.priceFactor': '{name}: Preis {f} %', 'ty.gatherFactor': 'Funde beim Sammeln {f} %',
      'ty.jobsH': 'Aufträge', 'ty.jobsIntro': 'Fester Preis, und der Markt merkt nichts davon. Du kannst einen annehmen und dir Zeit lassen; die übrigen wechseln jeden Tag.', 'ty.jobWants': '{units} {product}, mindestens {q} Punkte', 'ty.jobPays': 'zahlt {money}', 'ty.jobTake': 'Annehmen', 'ty.jobTakeLabel': 'Annehmen: {name}', 'ty.jobSkip': 'Anderer Auftrag', 'ty.jobSkipLabel': 'Anderer Auftrag statt {name}', 'ty.jobSkips': 'Heute kannst du noch {n}-mal tauschen.', 'ty.jobNone': 'Für heute sind alle Aufträge vergeben. Morgen kommen neue.',
      'ty.jobStock': 'Passend im Lager: {n} von {max}', 'ty.deliver': 'Ausliefern · {money}', 'ty.jobDrop': 'Zurückgeben', 'ty.jobDropLabel': 'Zurückgeben: {name}', 'ty.jobMine': 'angenommen', 'ty.jobTag': 'lieferbar',
      'ty.regularsH': 'Stammkunden', 'ty.regularsIntro': 'Jede Gruppe kauft einmal am Tag und hat ihren eigenen Geschmack. Je besser es ihr gefällt, desto treuer wird sie: Sie nimmt mehr und zahlt mehr. Treue geht nie verloren.', 'ty.loyalty': 'Treue: Stufe {n} von {max}', 'ty.takesKinds': 'Nimmt bis zu {units}: {what}', 'ty.servedToday': 'Für heute versorgt', 'ty.serve': '{n} {product} · {money}', 'ty.serveLabel': '{group}: {n} {product} für {money}, gefällt zu {q} von 100', 'ty.likes': 'gefällt zu {q} von 100', 'ty.serveNone': 'Du brauchst etwas davon im Lager: {what}.', 'ty.serveBad': 'Was du davon hast, gefällt ihnen nicht: {q} von 100, nötig sind 60.', 'ty.groupBest': 'Rezept für {name} laden ({q} Punkte)',
      'ty.duelH': 'Duell des Tages', 'ty.duelTaste': '{name} fordert dich heraus: Wer hat die bessere Qualität bei {product}? Du reichst {n} Stück ein.', 'ty.duelRace': '{name} wettet, dass du es nicht schaffst, in {hours} Stunden {n} Stück {product} zu verkaufen.', 'ty.duelPrize': 'Sieg bringt {money} und {rep} Ruf.', 'ty.stake': 'Dein Einsatz', 'ty.stakeNone': 'Ohne', 'ty.stakeText': 'Gewinnst du, bekommst du ihn doppelt zurück. Verlierst du, ist er weg.', 'ty.stakeFree': 'Ohne Einsatz kannst du kein Geld verlieren.', 'ty.stakeIn': 'Einsatz: {money}',
      'ty.raceStart': 'Wette annehmen', 'ty.raceLeft': 'noch {time}', 'ty.raceSold': 'Verkauft: {n} von {max}', 'ty.duelNone': 'Du brauchst {n} Stück {name}.', 'ty.duelEnter': '{n} Stück einreichen', 'ty.duelEnterLabel': '{n} Stück einreichen, Qualität {q}', 'ty.duelWin': 'Gewonnen!', 'ty.duelLoss': 'Diesmal nicht.', 'ty.duelScore': 'Du {a}, {name} {b} Punkte.', 'ty.duelNext': 'Morgen gibt es ein neues Duell.',
      'ty.takeoverH': 'Übernahmen', 'ty.takeoverIntro': 'Wen du {n}-mal im Duell geschlagen und beim Ruf überholt hast, den kannst du übernehmen. An Wettbewerben nehmen sie weiter teil.', 'ty.duelsWon': 'Duelle gewonnen: {n} von {max}', 'ty.takeOver': 'Übernehmen · {money}', 'ty.takeOverLabel': '{name} übernehmen für {money}', 'ty.yours': 'gehört zu dir', 'ty.missDuels': 'Es fehlen noch {n} gewonnene Duelle.',
      'ty.log.job': 'Auftrag erledigt: {n} Stück {product} an {job}, {money}.', 'ty.log.served': '{group}: {n} Stück {product} für {money}.', 'ty.log.loyal': '{group}: Treuestufe {level} erreicht.', 'ty.log.duelWon': 'Duell gegen {rival} gewonnen: {money}.', 'ty.log.duelLost': 'Duell gegen {rival} verloren.', 'ty.log.betLost': 'Duell gegen {rival} verloren, {money} Einsatz sind weg.', 'ty.log.takenOver': 'Übernommen: {rival}!',
      'mcp.ty': 'Zug im Spiel',
    },
    en: {
      'ty.areas': 'Areas', 'ty.over': 'Overview', 'ty.gather': 'Collect', 'ty.make': 'Produce', 'ty.market': 'Market', 'ty.grow': 'Expand', 'ty.contest': 'Contest',
      'ty.money': 'Money', 'ty.rep': 'Fame', 'ty.runningH': 'In progress', 'ty.idle': 'Nothing is running – go on a round or start something.', 'ty.goalH': 'Next goal',
      'ty.goalPay': 'Reward: {money}', 'ty.goalsDone': 'All goals reached!', 'ty.newsH': 'News', 'ty.readyTag': 'ready', 'ty.todayTag': 'today',
      'ty.gatherH': 'Collect', 'ty.gatherIntro': '', 'ty.finds': 'brings about {what}', 'ty.go': 'Go', 'ty.back': 'back in {time}', 'ty.tourBusy': 'You are out on a round.',
      'ty.makeH': 'In progress', 'ty.recipeH': 'Start a new one', 'ty.start': 'Start', 'ty.collect': 'Collect', 'ty.collectEarly': 'Collect it already',
      'ty.running': '{time} left', 'ty.ready': 'ready', 'ty.empty': 'Free place', 'ty.full': 'All places are in use.',
      'ty.earlyWarn': 'Too early: about {n} pieces will be lost and quality suffers.', 'ty.restHint': 'Feel free to leave it – that makes it a little better.',
      'ty.notYet': 'You can collect it in {time} at the earliest.', 'ty.units': '{n} pieces', 'ty.needPack': '{n} pieces of packaging are missing.', 'ty.slots': 'Places: {n}, {size} pieces each',
      'ty.kinds': 'Choose a kind', 'ty.levelLock': 'From level {n}', 'ty.takes': 'Takes {time}, makes {units}.', 'ty.need': 'Needed:', 'ty.have': 'in stock: {n}',
      'ty.buyMissing': 'Buy what is missing · {money}', 'ty.best': 'Load best recipe ({q} points)', 'ty.last': 'Last time ({q} points):', 'ty.never': 'Never made – give it a try. Afterwards the tasting tells you what is off.',
      'ty.taster': 'Check', 'ty.tasterFine': 'Everything fits.', 'ty.slightly': '{what} (slightly)', 'ty.clearly': '{what} (clearly)',
      'ty.stockH': 'Store', 'ty.stockEmpty': 'The store is empty.', 'ty.materialsH': 'Materials', 'ty.quality': 'Quality {q} of 100', 'ty.sellAll': 'All {n} · {money}', 'ty.sellSome': '{n} · {money}',
      'ty.sellFor': 'Sell:', 'ty.demandHigh': 'in demand today', 'ty.demandLow': 'little demand today', 'ty.demandOk': 'normal demand', 'ty.flooded': 'The market is flooded – in a few hours they will pay more again.',
      'ty.buyLot': '{n} · {money}', 'ty.inStock': 'In stock: {n}', 'ty.buyLabel': 'Buy {what}: {n} for {money}', 'ty.sellLabel': 'Sell {what}: {n} for {money}', 'ty.sellMat': 'Sell {n} · {money}',
      'ty.stageH': 'Your business', 'ty.next': 'Next: {name}', 'ty.move': 'Move · {money}', 'ty.moveNeeds': 'Needs {rep} fame and {money}.', 'ty.biggest': 'It cannot get any bigger.',
      'ty.skillsH': 'Training', 'ty.level': 'Level {n} of {max}', 'ty.learn': 'Learn · {money}', 'ty.learnLabel': '{name}: learn level {n} for {money}', 'ty.takesOnly': 'takes {time}', 'ty.maxed': 'fully trained', 'ty.learning': 'learning for another {time}', 'ty.learnBusy': 'Only one training course at a time.',
      'ty.extrasH': 'Purchases', 'ty.owned': 'owned', 'ty.get': 'Buy · {money}', 'ty.getLabel': 'Buy {name} for {money}', 'ty.fromStage': 'from {name}',
      'ty.contestH': 'Today: {name}', 'ty.contestIntro': 'One contest every day.', 'ty.prize': 'Prize money: {a} · {b} · {c}', 'ty.enter': 'Enter {n} pieces', 'ty.enterLabel': 'Enter {n} pieces, quality {q}', 'ty.noEntry': 'You need {n} pieces of {name}.',
      'ty.comingH': 'Next days', 'ty.tomorrow': 'Tomorrow', 'ty.resultH': 'Result', 'ty.place': 'Place {n}', 'ty.points': '{n} points', 'ty.you': 'You', 'ty.boardH': 'Ranking', 'ty.repN': '{n} fame',
      'ty.missMoney': '{money} short.', 'ty.missMaterial': 'Missing: {what}.', 'ty.cannot': 'That is not possible right now.', 'ty.bought': 'Bought: {what}', 'ty.soldMat': 'Sold for {money}',
      'ty.log.start': 'Here we go!', 'ty.log.found': '{tour}: brought {found}.', 'ty.log.trained': '{skill}: level {level} reached.', 'ty.log.unlocked': 'Newly learnt: {product}.',
      'ty.log.goal': 'Goal reached! {money} reward.', 'ty.log.collected': '{n} pieces of {product}, quality {q}.', 'ty.log.lost': 'Collected too early: {n} pieces lost.', 'ty.log.pests': 'Pests: {n} pieces fewer.',
      'ty.log.renewal': '{extra} · Recurring payment: {money}.', 'ty.service': '{name} · Total: {n} · {left} until next case', 'ty.due': 'Active: {n} · Tomorrow: {money}',
      'ty.log.sold': 'Sold {n} pieces of {product} for {money}.', 'ty.log.moved': 'Moved: {stage}!', 'ty.log.extra': 'New: {extra}.', 'ty.log.contest': 'Contest {product}: place {place}, {money} prize money.', 'ty.log.won': 'You are number 1!',
      'ty.resetQ': 'Delete the whole game and start again?', 'ty.saveFail': 'The game could not be saved.',
      'ty.team': 'Team', 'ty.teamH': 'Your team', 'ty.teamIntro': 'Wages come off every sale, at the moment {money} per piece. Nobody costs anything while there is nothing to do.', 'ty.heads': '{n} of {max}', 'ty.wage': 'wage {money} per piece',
      'ty.hire': 'Hire · {money}', 'ty.hireLabel': 'Hire {name} for {money}', 'ty.promote': 'Train · {money}', 'ty.promoteLabel': 'Train to become {name} for {money}', 'ty.grant': 'Apply for funding', 'ty.grantLabel': 'Apply for funding for {name}, takes {time}', 'ty.grantReady': 'Funding approved: cost and wage fall to {n}%.',
      'ty.tuning': '{name} · Base quality {q}/100 · Adjustments: {n} · {left} until next adjustment', 'ty.optimal': '{name} · Base quality 100/100 · Adjustments: {n} · Optimal',
      'ty.hiringNow': 'starts in {time}', 'ty.grantNow': 'application takes another {time}', 'ty.hireBusy': 'Only one hiring or application at a time.', 'ty.teamFull': 'fully staffed', 'ty.growing': 'Experience: {n} of {max}, then {name}',
      'ty.needs': 'Needs: {what}', 'ty.slotsHands': 'Places: {rooms}, can be staffed: {n}, {size} pieces each', 'ty.autoH': 'Automation: {n}%', 'ty.autoText': 'Brings about {n} an hour by itself, until {max} are waiting.', 'ty.missRep': '{n} fame short.',
      'ty.crowded': 'There is no free place for that.',
      'ty.pause': 'Pause', 'ty.resume': 'Back to work', 'ty.pauseLabel': '{name}: Pause', 'ty.resumeLabel': '{name}: Back to work', 'ty.onBreak': 'on a break – you do it yourself',
      'ty.ordersH': 'Orders', 'ty.ordersText': 'Your team also works while the app is closed, up to 48 hours at a stretch.', 'ty.planNext': 'Make next', 'ty.planAuto': 'New first, then by revenue', 'ty.planNone': 'Make something yourself first. Your team works from your best recipe.', 'ty.reserve': 'Reserve in € that purchasing leaves alone',
      'ty.stockFull': 'The stock is full, so your team starts nothing new at the moment. Sell something or make different things.', 'ty.workedH': 'Your team has been working', 'ty.toNews': 'See the news',
      'ty.log.worked': 'Your team: {what}.', 'ty.did.started': '{n} started', 'ty.did.made': '{units} finished', 'ty.did.sold': '{units} sold for {money}', 'ty.did.spent': '{money} spent on material',
      'ty.log.hired': 'New in the team: {staff}.', 'ty.log.granted': 'Funding approved: {staff}.', 'ty.log.grown': '{staff} is now {into}.',
      'ty.eventH': 'Today and tomorrow', 'ty.eventToday': 'Today: {name}', 'ty.eventTomorrow': 'Tomorrow: {name}', 'ty.demandFactor': '{name}: demand {f}%', 'ty.priceFactor': '{name}: price {f}%', 'ty.gatherFactor': 'Finds on rounds {f}%',
      'ty.jobsH': 'Orders', 'ty.jobsIntro': 'A fixed price, and the market does not notice. You can take one and take your time; the others change every day.', 'ty.jobWants': '{units} {product}, at least {q} points', 'ty.jobPays': 'pays {money}', 'ty.jobTake': 'Accept', 'ty.jobTakeLabel': 'Accept: {name}', 'ty.jobSkip': 'Another order', 'ty.jobSkipLabel': 'Another order instead of {name}', 'ty.jobSkips': 'Exchanges left today: {n}.', 'ty.jobNone': 'No orders left for today. New ones come tomorrow.',
      'ty.jobStock': 'Suitable in store: {n} of {max}', 'ty.deliver': 'Deliver · {money}', 'ty.jobDrop': 'Give back', 'ty.jobDropLabel': 'Give back: {name}', 'ty.jobMine': 'accepted', 'ty.jobTag': 'deliverable',
      'ty.regularsH': 'Regulars', 'ty.regularsIntro': 'Each group buys once a day and has a taste of its own. The more they like it, the more loyal they get: they take more and pay more. Loyalty is never lost.', 'ty.loyalty': 'Loyalty: level {n} of {max}', 'ty.takesKinds': 'Takes up to {units}: {what}', 'ty.servedToday': 'Served for today', 'ty.serve': '{n} {product} · {money}', 'ty.serveLabel': '{group}: {n} {product} for {money}, liked {q} of 100', 'ty.likes': 'liked {q} of 100', 'ty.serveNone': 'You need some of this in store: {what}.', 'ty.serveBad': 'They do not like what you have of it: {q} of 100, 60 are needed.', 'ty.groupBest': 'Load recipe for {name} ({q} points)',
      'ty.duelH': 'Duel of the day', 'ty.duelTaste': '{name} challenges you: who has the better quality in {product}? You enter {n} pieces.', 'ty.duelRace': '{name} bets that you cannot sell {n} pieces of {product} within {hours} hours.', 'ty.duelPrize': 'Winning brings {money} and {rep} fame.', 'ty.stake': 'Your stake', 'ty.stakeNone': 'None', 'ty.stakeText': 'If you win, you get it back twice. If you lose, it is gone.', 'ty.stakeFree': 'Without a stake you cannot lose any money.', 'ty.stakeIn': 'Stake: {money}',
      'ty.raceStart': 'Take the bet', 'ty.raceLeft': '{time} left', 'ty.raceSold': 'Sold: {n} of {max}', 'ty.duelNone': 'You need {n} pieces of {name}.', 'ty.duelEnter': 'Enter {n} pieces', 'ty.duelEnterLabel': 'Enter {n} pieces, quality {q}', 'ty.duelWin': 'Won!', 'ty.duelLoss': 'Not this time.', 'ty.duelScore': 'You {a}, {name} {b} points.', 'ty.duelNext': 'There is a new duel tomorrow.',
      'ty.takeoverH': 'Takeovers', 'ty.takeoverIntro': 'Anyone you have beaten in {n} duels and overtaken in fame can be taken over. They still enter contests.', 'ty.duelsWon': 'Duels won: {n} of {max}', 'ty.takeOver': 'Take over · {money}', 'ty.takeOverLabel': 'Take over {name} for {money}', 'ty.yours': 'belongs to you', 'ty.missDuels': 'Duels still to win: {n}.',
      'ty.log.job': 'Order done: {n} pieces of {product} to {job}, {money}.', 'ty.log.served': '{group}: {n} pieces of {product} for {money}.', 'ty.log.loyal': '{group}: loyalty level {level} reached.', 'ty.log.duelWon': 'Won the duel against {rival}: {money}.', 'ty.log.duelLost': 'Lost the duel against {rival}.', 'ty.log.betLost': 'Lost the duel against {rival}, the stake of {money} is gone.', 'ty.log.takenOver': 'Taken over: {rival}!',
      'mcp.ty': 'move in the game',
    },
  };

  const CSS = `
.ty{max-width:920px;margin-inline:auto;padding:12px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.ty-top{position:sticky;inset-block-start:0;z-index:10;background:var(--bg);margin:-12px -12px 0;padding:8px 12px 0;min-width:0}
.ty-top .tabbar{position:static;margin:4px -12px 0}
.ty-status{display:flex;align-items:center;gap:4px 14px;flex-wrap:wrap;min-height:32px;font-size:15px;padding-block-end:6px}
.ty-status>span{display:inline-flex;align-items:center;gap:5px}
.ty-status b{font-variant-numeric:tabular-nums}
.ty-status .ic{width:20px;height:20px;color:var(--accent)}
.ty-cols{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:start;min-width:0}
.ty-panel{display:grid;gap:12px;min-width:0}
.ty-scene{padding:0;overflow:hidden}
.ty-scene svg{display:block;width:100%;height:auto}
.ty-scene p{margin:0;padding:8px 14px;font-size:14px;color:var(--muted)}
.ty-steam{animation:ty-steam 2.4s ease-in-out infinite alternate}
@keyframes ty-steam{from{opacity:.35;transform:translateY(3px)}to{opacity:1;transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){.ty-steam{animation:none}}
.ty h2+.muted{margin-block:-6px 10px}
.ty p{margin-block:6px}
.ty h3{font-size:16px;margin:16px 0 6px}
.ty-list{list-style:none;margin:0;padding:0;display:grid;gap:8px;min-width:0}
.ty-list>li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);min-width:0}
.ty-list>li>.ic{width:26px;height:26px;color:var(--accent)}
.ty-list>li.off>.ic{color:var(--muted)}
.ty-list .name{font-weight:600;overflow-wrap:anywhere}
.ty-list .meta{display:block;font-size:14px;color:var(--muted)}
.ty-list .meta.no{color:var(--warn)}
.ty-list .wide{grid-column:1/-1;min-width:0}
.ty-list progress{margin-block:4px 2px;background:var(--border)}
.ty-list .btn{white-space:nowrap}
.ty-list .meter{margin-block:6px 10px;background:var(--border)}
#ty-orders:empty{display:none}
.ty-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:14px}
.ty-acts .btn{flex:1 1 auto;padding-inline:10px}
.ty-need{display:flex;flex-wrap:wrap;gap:4px 16px;margin:8px 0;padding:0;list-style:none;font-size:14px}
.ty-need .no{color:var(--err)}
.ty-news{list-style:none;margin:0;padding:0;display:grid;gap:6px;font-size:14px}
.ty-news time{color:var(--muted);margin-inline-end:6px;font-variant-numeric:tabular-nums}
.ty-rank{list-style:none;margin:0;padding:0;display:grid}
.ty-rank>li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:8px 6px;border-block-end:1px solid var(--border)}
.ty-rank>li:last-child{border-block-end:0}
.ty-rank>li.me{font-weight:700;background:color-mix(in srgb,var(--accent) 12%,var(--surface));border-radius:6px}
.ty-rank small{display:block;color:var(--muted);font-weight:400;font-size:13px}
.ty-rank b{font-variant-numeric:tabular-nums}
.ty .tiles .badge{color:var(--ok);border-color:var(--ok)}
.ty .tiles button:disabled .ic{color:var(--muted)}
.ty .tiles small{font-size:12px;font-weight:400}
#ty-kinds .tiles{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
#ty-kinds .tiles button{overflow-wrap:anywhere}
.ty #ty-start .btn{margin-block-start:8px}`;

  const ALL_AREAS = ['gather', 'make', 'market', 'team', 'grow', 'contest'];
  // Regions are drawn on their own and only when their markup changed, so a slider in use is never replaced
  const REGIONS = { overview: ['scene', 'goal', 'event', 'work', 'news'], gather: ['tours'], make: ['kettles', 'kinds', 'sliders', 'start'], market: ['stock', 'jobs', 'regulars', 'materials'], team: ['orders', 'staff'], grow: ['stage', 'skills', 'extras'], contest: ['today', 'duel', 'coming', 'board', 'takeover'] };

  function start(opt) {
    const { theme } = opt, T = root.Tools, t = T.t, esc = T.esc, icon = (name, cls) => T.icon(name, cls);
    const AREAS = ALL_AREAS.filter(a => a !== 'team' || theme.staff);
    const GAME = `${opt.storage}.game.v1`, VIEW = `${opt.storage}.view.v1`;
    const merge = l => Object.assign({}, TEXT[l], theme.text && theme.text[l]);
    T.i18n({ de: merge('de'), en: merge('en') });

    const now = () => Date.now();
    let game = root.Tycoon.create(theme, { state: T.load(GAME, null), now });
    const view = Object.assign({ view: 'overview', tab: 'gather', product: null, recipes: {} }, T.load(VIEW, null));
    if (!view.recipes || typeof view.recipes !== 'object') view.recipes = {};
    const saveView = () => T.save(VIEW, view);

    /* ---------- Words ---------- */
    const L = pair => pair[T.lang() === 'en' ? 1 : 0];
    const find = (list, id) => list.find(x => x.id === id);
    const nameOf = (list, id) => { const x = find(list, id); return x ? L(x.name) : String(id); };
    const money = c => `${T.fmt(c / 100, theme.money ? theme.money.digits : 2)} €`;
    const cents = c => `${T.fmt(c / 100, 2)} €`;   // small amounts always with cents
    const count = n => T.fmt(n, 0);
    const amount = (id, n) => { const m = find(theme.materials, id); return T.fmt(n / (m.div || 1), m.digits || 0) + (m.unit ? ` ${L(m.unit)}` : ''); };
    // The same with the name, as part of a sentence
    const goods = (id, n) => { const name = nameOf(theme.materials, id); return `${amount(id, n)} ${T.lang() === 'en' ? name.toLowerCase() : name}`; };
    const units = n => t('ty.units', { n: count(n) });
    const span = min => (min >= 60 ? `${T.fmt(min / 60, min % 60 ? 1 : 0)} h` : `${T.fmt(min, 0)} min`);
    const left = ms => {
      const s = Math.max(0, Math.ceil(ms / 1000)), p = n => String(n).padStart(2, '0');
      return s >= 3600 ? `${Math.floor(s / 3600)} h ${p(Math.floor(s % 3600 / 60))} min` : `${Math.floor(s / 60)}:${p(s % 60)} min`;
    };
    // A sentence with a running countdown in it; the time itself is filled in by tick()
    const timed = (key, end) => esc(t(key, { time: '\u0001' })).replace('\u0001', `<span data-until="${end}"></span>`);
    const bar = (j, label) => `<progress max="1" data-at="${j.at}" data-end="${j.end}" aria-label="${esc(label)}"></progress>`;
    // What the team did: "12 Sude angesetzt, 300 Flaschen verkauft für 280 €"
    const didText = v => [v.started && t('ty.did.started', { n: count(v.started) }), v.made && t('ty.did.made', { units: units(v.made) }), v.sold && t('ty.did.sold', { units: units(v.sold), money: money(v.money) }), v.spent && t('ty.did.spent', { money: money(v.spent) })].filter(Boolean).join(', ');
    function newsText(e) {
      const v = e.v || {}, w = {};
      if (e.k === 'worked') return t('ty.log.worked', { what: didText(v) });
      for (const k in v) w[k] = typeof v[k] === 'number' ? count(v[k]) : v[k];
      if ('money' in v) w.money = money(v.money);
      if (v.product) w.product = nameOf(theme.products, v.product);
      if (v.tour) w.tour = nameOf(theme.tours, v.tour);
      if (v.skill) w.skill = nameOf(theme.skills, v.skill);
      if (v.stage) w.stage = nameOf(theme.stages, v.stage);
      if (v.staff) w.staff = nameOf(theme.staff || [], v.staff);
      if (v.into) w.into = nameOf(theme.staff || [], v.into);
      if (v.job) w.job = nameOf(theme.jobs || [], v.job);
      if (v.group) w.group = nameOf(theme.regulars || [], v.group);
      if (v.rival) w.rival = nameOf(theme.rivals, v.rival);
      if (v.extra) w.extra = nameOf(theme.extras, v.extra);
      if (v.found) w.found = Object.keys(v.found).filter(id => find(theme.materials, id)).map(id => goods(id, v.found[id])).join(', ');
      return t(`ty.log.${e.k}`, w);
    }
    // What the taster says about a recipe
    function verdict(product, values) {
      const list = game.hints(product, values).map(h => { const p = find(theme.params, h.param); return t(h.much ? 'ty.clearly' : 'ty.slightly', { what: L(h.dir < 0 ? p.low : p.high) }); });
      return list.length ? list.join(', ') + '.' : t('ty.tasterFine');
    }
    const wish = c => t(`ty.wish${c.dir > 0 ? 'High' : 'Low'}.${c.param}`);
    const needText = list => t('ty.needs', { what: list.map(x => { const name = nameOf(theme[x.kind], x.id); return x.n > 1 ? `${name} (${x.n})` : name; }).join(', ') });
    const slotText = (rooms, n, size) => (theme.hands ? t('ty.slotsHands', { rooms: count(rooms), n: count(n), size: count(size) }) : t('ty.slots', { n: count(n), size: count(size) }));
    const problem = r => {
      if (r.why === 'crowded') return t('ty.crowded');
      if (r.why === 'needs') return needText(r.needs);
      if (r.why === 'duels') return t('ty.missDuels', { n: count(r.missing) });
      if (r.why === 'rep') return t('ty.missRep', { n: count(r.missing) });
      if (r.why === 'money') return t('ty.missMoney', { money: money(r.missing) });
      if (r.why === 'material') return r.material === theme.pack ? t('ty.needPack', { n: count(r.missing) }) : t('ty.missMaterial', { what: goods(r.material, r.missing) });
      if (r.why === 'full') return t('ty.full');
      return t('ty.cannot');
    };

    /* ---------- Page ---------- */
    const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
    const main = document.getElementById('game');
    main.classList.add('ty');
    const ic = a => icon(theme.icons[a].icon);
    const region = (id, cls = 'card') => `<section class="${cls}" id="ty-${id}"></section>`;
    main.innerHTML = `<div class="ty-top"><div class="ty-status" id="ty-status"></div>
      <div class="tabbar" id="tabbar" hidden><button type="button" class="back" data-overview>${icon('chevron-left')}<span data-i18n="ty.over"></span></button>
      <div class="tabs" role="tablist" data-i18n-attr="aria-label:ty.areas">${AREAS.map(a => `<button type="button" role="tab" id="tab-${a}" aria-controls="${a}" data-tab="${a}">${ic(a)}<span data-i18n="ty.${a}"></span></button>`).join('')}</div></div></div>
      <div id="overview" class="ty-panel">
        <div class="ty-cols">${theme.scene ? region('scene', 'card ty-scene') : ''}${region('goal')}</div>
        <nav class="tool-overview" data-i18n-attr="aria-label:ty.areas"><div class="tiles">${AREAS.map(a => `<button type="button" data-open="${a}">${ic(a)}<span data-i18n="ty.${a}"></span><span class="badge" id="ty-tag-${a}" hidden></span></button>`).join('')}</div></nav>
        <div class="ty-cols">${theme.events ? region('event') : ''}${region('work')}${region('news')}</div>
      </div>
      <div id="gather" class="ty-panel" role="tabpanel" aria-labelledby="tab-gather" hidden>${region('tours')}</div>
      <div id="make" class="ty-panel" role="tabpanel" aria-labelledby="tab-make" hidden><div class="ty-cols">${region('kettles')}<section class="card"><div id="ty-kinds"></div><div id="ty-sliders"></div><div id="ty-start"></div></section></div></div>
      <div id="market" class="ty-panel" role="tabpanel" aria-labelledby="tab-market" hidden><div class="ty-cols">${region('stock')}${theme.jobs ? region('jobs') : ''}${theme.regulars ? region('regulars') : ''}${region('materials')}</div></div>
      ${theme.staff ? `<div id="team" class="ty-panel" role="tabpanel" aria-labelledby="tab-team" hidden>${region('orders')}${region('staff')}</div>` : ''}
      <div id="grow" class="ty-panel" role="tabpanel" aria-labelledby="tab-grow" hidden>${region('stage')}<div class="ty-cols">${region('skills')}${region('extras')}</div></div>
      <div id="contest" class="ty-panel" role="tabpanel" aria-labelledby="tab-contest" hidden><div class="ty-cols">${region('today')}${theme.duels ? region('duel') : ''}${region('board')}${theme.duels ? region('takeover') : ''}</div>${region('coming')}</div>`;
    /* ---------- The regions ---------- */
    const btn = (act, label, { primary, off, aria, ico } = {}) => `<button type="button" class="btn${primary ? ' primary' : ''}" data-do="${esc(act)}"${off ? ' disabled' : ''}${aria ? ` aria-label="${esc(aria)}" title="${esc(aria)}"` : ''}>${ico || ''}<span>${esc(label)}</span></button>`;
    const item = (ico, name, meta, side = '', more = '', off = false) => `<li${off ? ' class="off"' : ''}>${ico}<div><span class="name">${esc(name)}</span>${meta}</div><div>${side}</div>${more}</li>`;
    const metaLine = (text, cls = '') => `<span class="meta${cls}">${text}</span>`;
    const h2 = text => `<h2>${esc(text)}</h2>`;
    const s = () => game.state;
    const product = () => { const p = find(theme.products, view.product); return p && game.unlocked(p) ? p : theme.products.find(game.unlocked); };
    const recipe = p => game.cleanValues(view.recipes[p.id] || (s().last[p.id] || {}).v);

    function kettleItem(b) {
      const o = game.outlook(b), name = nameOf(theme.products, b.p), lack = theme.pack ? b.n - s().materials[theme.pack] : 0;
      const title = `${name} · ${units(b.n)}`;
      let more = '';
      if (!o.ready) more += bar(b, name);
      if (o.may) {
        if (!o.ready) more += `<p class="meta">${esc(t('ty.earlyWarn', { n: count(o.lost) }))}</p>`;
        else if (s().seen < 2 * b.end - b.at) more += `<p class="meta">${esc(t('ty.restHint'))}</p>`;
        if (lack > 0) more += `<p class="meta no">${esc(t('ty.needPack', { n: count(lack) }))}</p>`;
        more += `<div class="ty-acts">${btn(`collect:${b.id}`, t(o.ready ? 'ty.collect' : 'ty.collectEarly'), { off: lack > 0, primary: o.ready })}</div>`;
      } else more += `<p class="meta">${timed('ty.notYet', o.from)}</p>`;
      return item(ic('make'), title, metaLine(o.ready ? esc(t('ty.ready')) : timed('ty.running', b.end)), '', `<div class="wide">${more}</div>`);
    }

    const DRAW = {
      status() {
        return `<span>${icon('coins')}<b id="ty-money">${esc(money(s().money))}</b></span><span title="${esc(t('ty.rep'))}">${icon('star')}<b>${count(Math.floor(s().rep))}</b> ${esc(L(game.rank().name))}</span>`;
      },
      scene() {
        const st = game.stage(), ready = s().batches.filter(b => game.outlook(b).ready).length;
        const info = { stage: s().stage, slots: game.slots(), rooms: game.rooms(), working: s().batches.length - ready, ready, lots: s().lots.length, extras: s().extras };
        const text = `${L(st.name)}: ${L(st.text)}`;
        return `<svg viewBox="0 0 320 130" aria-hidden="true">${theme.scene(info)}</svg><p>${esc(text)}</p>`;
      },
      goal() {
        const g = theme.goals[s().goal];
        if (!g) return `${h2(t('ty.goalH'))}<p class="notice ok">${icon('trophy')}<span>${esc(t('ty.goalsDone'))}</span></p>`;
        const have = Math.min(game.stat(g.stat), g.n);
        return `${h2(t('ty.goalH'))}<p>${esc(L(g.text))}</p><div class="meter" aria-hidden="true"><i style="width:${Math.round(have / g.n * 100)}%"></i></div><p class="muted">${count(have)} / ${count(g.n)} · ${esc(t('ty.goalPay', { money: money(g.money) }))}</p>`;
      },
      work() {
        const st = s(), out = [];
        for (const b of st.batches) {
          const o = game.outlook(b), name = nameOf(theme.products, b.p);
          out.push(item(ic('make'), name, metaLine(o.ready ? esc(t('ty.ready')) : timed('ty.running', b.end)), o.ready ? btn('go:make', t('ty.collect'), { primary: true }) : '', o.ready ? '' : `<div class="wide">${bar(b, name)}</div>`));
        }
        if (st.tour) { const x = find(theme.tours, st.tour.id); out.push(item(icon(x.icon), L(x.name), metaLine(timed('ty.back', st.tour.end)), '', `<div class="wide">${bar(st.tour, L(x.name))}</div>`)); }
        if (st.training) { const x = find(theme.skills, st.training.id); out.push(item(icon(x.icon), L(x.name), metaLine(timed('ty.learning', st.training.end)), '', `<div class="wide">${bar(st.training, L(x.name))}</div>`)); }
        if (st.hiring) { const x = find(theme.staff, st.hiring.id); out.push(item(icon(x.icon), L(x.name), metaLine(timed(st.hiring.grant ? 'ty.grantNow' : 'ty.hiringNow', st.hiring.end)), '', `<div class="wide">${bar(st.hiring, L(x.name))}</div>`)); }
        return h2(t('ty.runningH')) + (out.length ? `<ul class="ty-list">${out.join('')}</ul>` : `<div class="empty-state">${icon('hourglass')}<p>${esc(t(game.canDo('start') && game.stockFull() ? 'ty.stockFull' : 'ty.idle'))}</p></div>`);
      },
      news() {
        const when = ms => { const d = new Date(ms); return root.Tycoon.dayOf(ms) === game.day() ? d.toLocaleTimeString(T.locale(), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(T.locale(), { day: '2-digit', month: '2-digit' }); };
        return `${h2(t('ty.newsH'))}<ul class="ty-news">${s().log.slice(0, 6).map(e => `<li><time>${esc(when(e.t))}</time>${esc(newsText(e))}</li>`).join('')}</ul>`;
      },

      tours() {
        const job = s().tour, more = 1 + game.effect('gather');
        const intro = t('ty.gatherIntro');
        let auto = '';
        if (theme.stream) {
          const { rate, limit } = game.streamRates(), share = game.automation(), m = theme.stream.material;
          const plan = game.planned() || product();
          const need = Math.round(game.slots() * game.size() * 3600000 / game.duration(plan));
          auto = `<h3>${esc(t('ty.autoH', { n: count(share * 100) }))}</h3><div class="meter" aria-hidden="true"><i style="width:${Math.round(share * 100)}%"></i></div><p class="muted">${esc(t('ty.autoText', { n: goods(m, Math.round(rate)), max: count(limit), plan: L(plan.name), need: count(need) }))} ${esc(t('ty.inStock', { n: amount(m, s().materials[m]) }))}</p>`;
        }
        return `${h2(t('ty.gatherH'))}${intro ? `<p class="muted">${esc(intro)}</p>` : ''}${job ? `<p class="muted">${esc(t('ty.tourBusy'))}</p>` : ''}<ul class="ty-list">${theme.tours.map(x => {
          const on = job && job.id === x.id;
          const what = Object.entries(x.finds).map(([id, [a, b]]) => goods(id, Math.round((a + b) / 2 * more))).join(', ');
          return item(icon(x.icon), L(x.name), metaLine(on ? timed('ty.back', job.end) : esc(`${span(x.minutes)} · ${t('ty.finds', { what })}`)),
            job ? '' : btn(`tour:${x.id}`, t('ty.go'), { aria: `${t('ty.go')}: ${L(x.name)}`, ico: icon('player-play') }), on ? `<div class="wide">${bar(job, L(x.name))}</div>` : '', job && !on);
        }).join('')}</ul>${auto}`;
      },

      kettles() {
        const free = game.slots() - s().batches.length;
        return `${h2(t('ty.makeH'))}<p class="muted">${esc(slotText(game.rooms(), game.slots(), game.size()))}</p><ul class="ty-list">${s().batches.map(kettleItem).join('')}${free > 0 ? `<li class="off">${icon('circle-dashed')}<div class="name">${esc(t('ty.empty'))}${free > 1 ? ` × ${count(free)}` : ''}</div></li>` : ''}</ul>`;
      },
      kinds() {
        const cur = product();
        return `${h2(t('ty.recipeH'))}<div class="tiles" role="group" aria-label="${esc(t('ty.kinds'))}">${theme.products.map(p => {
          const ok = game.unlocked(p);
          return `<button type="button" data-do="kind:${p.id}" aria-pressed="${p === cur}"${ok ? '' : ' disabled'}>${icon(ok ? p.icon : 'lock')}<span>${esc(L(p.name))}</span>${ok ? '' : `<small>${esc(p.needs ? needText(game.lacking(p.needs)) : t('ty.levelLock', { n: p.level }))}</small>`}</button>`;
        }).join('')}</div>`;
      },
      // The values are set by fillSliders(), not in the markup
      sliders() {
        const p = product(), last = s().last[p.id], best = s().best[p.id];
        return `<p>${esc(L(p.text))}</p>${last ? `<p class="notice info">${icon('bulb')}<span><b>${esc(t('ty.last', { q: last.q }))}</b> ${esc(verdict(p.id, last.v))}</span></p>` : `<p class="muted">${esc(t('ty.never'))}</p>`}
          ${theme.params.map(x => `<div class="form-field range"><label for="ty-p-${x.id}"><span>${esc(L(x.name))}</span><output id="ty-o-${x.id}" for="ty-p-${x.id}"></output></label><input type="range" id="ty-p-${x.id}" data-param="${x.id}" min="${x.min}" max="${x.max}" step="${x.step}"></div>`).join('')}
          ${best ? `<div class="ty-acts">${btn(`best:${p.id}`, t('ty.best', { q: best.q }), { ico: icon('star') })}${(theme.regulars || []).filter(g => s().regulars[g.id].best[p.id]).map(g => btn(`groupbest:${g.id}:${p.id}`, t('ty.groupBest', { name: L(g.name), q: s().regulars[g.id].best[p.id].q }), { ico: icon(g.icon) })).join('')}</div>` : ''}`;
      },
      start() {
        const p = product(), v = recipe(p), need = game.needs(v), lack = game.missing(v);
        const full = s().batches.length >= game.slots(), short = Object.keys(lack.short);
        const list = Object.keys(need).map(id => `<li${s().materials[id] < need[id] ? ' class="no"' : ''}>${esc(nameOf(theme.materials, id))}: ${esc(amount(id, need[id]))} (${esc(t('ty.have', { n: amount(id, s().materials[id]) }))})</li>`);
        const main = lack.cost
          ? btn('missing', t('ty.buyMissing', { money: money(lack.cost) }), { ico: icon('shopping-cart'), off: s().money < lack.cost, primary: true })
          : btn('batch', t('ty.start'), { ico: icon('player-play'), off: full || short.length > 0, primary: true });
        const note = short.length ? t('ty.missMaterial', { what: short.map(id => goods(id, lack.short[id])).join(', ') }) : lack.cost && s().money < lack.cost ? t('ty.missMoney', { money: money(lack.cost - s().money) }) : full && !lack.cost ? t('ty.full') : '';
        return `<p>${esc(t('ty.takes', { time: span(Math.round(game.duration(p) / 60000)), units: units(game.size()) }))}</p><p class="muted">${esc(t('ty.need'))}</p><ul class="ty-need">${list.join('')}</ul>${note ? `<p class="muted">${esc(note)}</p>` : ''}${main.replace('class="btn', 'class="btn block')}`;
      },

      stock() {
        const lots = s().lots.map(l => {
          const p = find(theme.products, l.p), d = game.demand(p.id), flooded = (s().sat[p.id] || 0) > game.market() * 0.6;
          const steps = [10, 50].filter(n => n < l.n);
          const sells = [...steps.map(n => btn(`sell:${l.id}:${n}`, t('ty.sellSome', { n: count(n), money: money(game.quote(l, n)) }), { aria: t('ty.sellLabel', { what: L(p.name), n: count(n), money: money(game.quote(l, n)) }) })),
            btn(`sell:${l.id}:${l.n}`, t('ty.sellAll', { n: count(l.n), money: money(game.quote(l, l.n)) }))];
          return item(icon(p.icon), `${L(p.name)} · ${units(l.n)}`, metaLine(`${esc(t('ty.quality', { q: l.q }))} · ${esc(t(d > 1.15 ? 'ty.demandHigh' : d < 0.9 ? 'ty.demandLow' : 'ty.demandOk'))}`), '',
            `<div class="wide"><p class="meta">${esc(t('ty.taster'))}: ${esc(verdict(p.id, l.v))}</p>${flooded ? `<p class="meta no">${esc(t('ty.flooded'))}</p>` : ''}<div class="ty-acts"><span>${esc(t('ty.sellFor'))}</span>${sells.join('')}</div></div>`);
        });
        const summary = theme.extras.filter(x => x.service && s().services[x.id]).map(x => {
          const ledger = s().services[x.id], active = ledger.due[game.day() + 1] || 0;
          const line = t('ty.service', { name: L(x.name), n: count(ledger.total), left: x.service.every - ledger.progress });
          const due = x.service.renewal ? t('ty.due', { n: count(active), money: money(active * x.service.renewal) }) : '';
          return `<p class="meta">${esc(line)}${due ? `<br>${esc(due)}` : ''}</p>`;
        }).join('');
        return h2(t('ty.stockH')) + summary + (lots.length ? `<ul class="ty-list">${lots.join('')}</ul>` : `<div class="empty-state">${ic('make')}<p>${esc(t('ty.stockEmpty'))}</p></div>`);
      },
      materials() {
        return `${h2(t('ty.materialsH'))}<ul class="ty-list">${theme.materials.map(m => {
          const price = game.materialPrice(m.id), have = s().materials[m.id];
          const buys = m.buy === false ? [] : [1, 5, ...(s().stage ? [25] : [])].map(n => { const v = { n: amount(m.id, n * m.lot), money: money(n * price) }; return btn(`buy:${m.id}:${n}`, t('ty.buyLot', v), { off: s().money < n * price, aria: t('ty.buyLabel', { what: L(m.name), ...v }) }); });
          const sells = m.sell && have ? btn(`sellmat:${m.id}:${have}`, t('ty.sellMat', { n: count(have), money: money(game.materialValue(m.id, have)) }), { aria: t('ty.sellLabel', { what: L(m.name), n: count(have), money: money(game.materialValue(m.id, have)) }) }) : '';
          return item(icon(m.icon), L(m.name), metaLine(esc(t('ty.inStock', { n: amount(m.id, have) }))), '', buys.length || sells ? `<div class="wide ty-acts">${buys.length ? icon('shopping-cart') : ''}${buys.join('')}${sells}</div>` : '');
        }).join('')}</ul>`;
      },

      stage() {
        const st = game.stage(), next = theme.stages[s().stage + 1];
        const slots = x => t('ty.slots', { n: count(x.slots), size: count(game.size(x)) });
        const nowSlots = theme.hands ? slotText(game.rooms(), game.slots(), game.size()) : slots(st);
        let more = `<p class="notice ok">${icon('circle-check')}<span>${esc(t('ty.biggest'))}</span></p>`;
        if (next) {
          const lack = game.lacking(next.needs);
          const off = lack.length > 0 || s().rep < next.rep || s().money < next.cost;
          more = `<h3>${esc(t('ty.next', { name: L(next.name) }))}</h3><p>${esc(L(next.text))} ${esc(slots(next))}.</p><p class="muted">${esc(t('ty.moveNeeds', { rep: count(next.rep), money: money(next.cost) }))}</p>`
            + (lack.length ? `<p class="muted">${esc(needText(lack))}</p>` : '')
            + btn('upgrade', t('ty.move', { money: money(next.cost) }), { off, primary: true, ico: icon(next.icon) });
        }
        return `${h2(t('ty.stageH'))}<p><b>${esc(L(st.name))}</b> – ${esc(L(st.text))}</p><p class="muted">${esc(nowSlots)}</p>${more}`;
      },
      skills() {
        const job = s().training;
        return `${h2(t('ty.skillsH'))}<ul class="ty-list">${theme.skills.map(x => {
          const next = game.training(x.id), l = s().skills[x.id], on = job && job.id === x.id;
          const side = on || !next ? '' : btn(`learn:${x.id}`, t('ty.learn', { money: money(next.cost) }), { off: !!job || s().money < next.cost, aria: t('ty.learnLabel', { name: L(x.name), n: next.level, money: money(next.cost) }) });
          const state = on ? timed('ty.learning', job.end) : esc(next ? t('ty.takesOnly', { time: span(next.minutes) }) : t('ty.maxed'));
          return item(icon(x.icon), L(x.name), metaLine(`${esc(t('ty.level', { n: l, max: x.max }))} · ${state}`), '', `<div class="wide"><p class="meta">${esc(L(x.text))}</p>${on ? bar(job, L(x.name)) : ''}${side ? `<div class="ty-acts">${side}</div>` : ''}</div>`);
        }).join('')}</ul>${job ? `<p class="muted">${esc(t('ty.learnBusy'))}</p>` : ''}`;
      },
      // Only what the player tells the staff; drawn on its own, so typing is not interrupted
      orders() {
        if (!game.canDo('start') && !game.canDo('buy')) return '';
        const known = theme.products.filter(p => game.unlocked(p)), plan = s().plan;
        const pick = known.length
          ? `<div class="form-field"><label for="ty-plan">${esc(t('ty.planNext'))}</label><select id="ty-plan"><option value="">${esc(t('ty.planAuto'))}</option>${known.map(p => `<option value="${p.id}"${p.id === plan.product ? ' selected' : ''}>${esc(L(p.name))}</option>`).join('')}</select></div>`
          : `<p class="notice info">${icon('info-circle')}<span>${esc(t('ty.planNone'))}</span></p>`;
        const reserve = game.canDo('buy') ? `<div class="form-field"><label for="ty-reserve">${esc(t('ty.reserve'))}</label><input id="ty-reserve" type="text" inputmode="numeric" autocomplete="off" value="${esc(count(plan.reserve / 100))}"></div>` : '';
        return `${h2(t('ty.ordersH'))}<p class="muted">${esc(t('ty.ordersText'))}</p>${game.canDo('start') && game.stockFull() ? `<p class="notice warn">${icon('alert-triangle')}<span>${esc(t('ty.stockFull'))}</span></p>` : ''}${pick}${reserve}`;
      },
      staff() {
        const st = s(), job = st.hiring;
        return `${h2(t('ty.teamH'))}<p class="muted">${esc(t('ty.teamIntro', { money: cents(game.wage()) }))}</p>${job ? `<p class="muted">${esc(t('ty.hireBusy'))}</p>` : ''}<ul class="ty-list">${theme.staff.map(x => {
          const h = game.hiring(x.id), on = job && job.id === x.id, name = L(x.name), lack = [...h.lacking];
          if (x.from && !st.staff[x.from]) lack.push({ kind: 'staff', id: x.from, n: 1 });
          const meta = [t('ty.heads', { n: st.staff[x.id], max: x.max }), t('ty.wage', { money: cents(x.wage) })];
          const lines = [`<p class="meta">${esc(L(x.text))}</p>`], acts = [];
          if (x.grows && st.staff[x.id]) lines.push(`<p class="meta">${esc(t('ty.growing', { n: st.grown[x.id] || 0, max: x.grows.batches, name: nameOf(theme.staff, x.grows.into) }))}</p>`);
          if (x.does?.includes('optimize') && st.staff[x.id]) {
            for (const p of theme.products) {
              if (!st.best[p.id]) continue;
              const tune = st.tuning[p.id], score = root.Tycoon.taste(theme, p.id, game.teamValues(p));
              const status = t(score === 100 ? 'ty.optimal' : 'ty.tuning', {
                name: L(p.name), q: Math.floor(score * 10) / 10, n: tune?.count || 0, left: 3 - (tune?.progress || 0),
              });
              lines.push(`<p class="meta">${esc(status)}</p>`);
            }
          }
          const rest = st.paused.includes(x.id);
          if (x.does && st.staff[x.id]) {
            if (rest) lines.push(`<p class="meta no">${esc(t('ty.onBreak'))}</p>`);
            acts.push(btn(`pause:${x.id}`, t(rest ? 'ty.resume' : 'ty.pause'), { ico: icon(rest ? 'player-play' : 'player-pause'), aria: t(rest ? 'ty.resumeLabel' : 'ty.pauseLabel', { name }) }));
          }
          if (on) lines.push(`<p class="meta">${timed(job.grant ? 'ty.grantNow' : 'ty.hiringNow', job.end)}</p>${bar(job, name)}`);
          else if (h.full) lines.push(`<p class="meta">${esc(t('ty.teamFull'))}</p>`);
          else if (lack.length) lines.push(`<p class="meta no">${esc(needText(lack))}</p>`);
          else if (h.crowded) lines.push(`<p class="meta no">${esc(t('ty.crowded'))}</p>`);
          else {
            if (h.funded) lines.push(`<p class="meta">${esc(t('ty.grantReady', { n: count(x.grant.share * 100) }))}</p>`);
            else if (x.grant) acts.push(btn(`grant:${x.id}`, t('ty.grant'), { off: !!job, aria: t('ty.grantLabel', { name, time: span(x.grant.minutes) }) }));
            acts.push(btn(`hire:${x.id}`, t(x.from ? 'ty.promote' : 'ty.hire', { money: money(h.cost) }), { off: !!job || st.money < h.cost, aria: t(x.from ? 'ty.promoteLabel' : 'ty.hireLabel', { name, money: money(h.cost) }) }));
          }
          return item(icon(x.icon), name, metaLine(esc(meta.join(' · '))), '', `<div class="wide">${lines.join('')}${acts.length ? `<div class="ty-acts">${acts.join('')}</div>` : ''}</div>`, !st.staff[x.id]);
        }).join('')}</ul>`;
      },
      extras() {
        if (!theme.groups) return `${h2(t('ty.extrasH'))}${extraList(theme.extras)}`;
        return `${h2(t('ty.extrasH'))}${theme.groups.map(g => `<h3>${esc(L(g.name))}</h3>${extraList(theme.extras.filter(x => x.group === g.id))}`).join('')}`;
      },

      today() {
        const c = game.today(), p = find(theme.products, c.p), C = theme.contest, prize = game.stage().prize;
        const [a, b, d] = C.money.map(m => money(m * prize));
        let more;
        if (c.done) more = `<h3>${esc(t('ty.resultH'))}: ${esc(t('ty.place', { n: c.done.place }))}</h3>${table(c.done.table.map(x => ({ ...x, value: t('ty.points', { n: count(x.score) }) })))}`;
        else {
          const fit = s().lots.filter(l => l.p === p.id && l.n >= C.units);
          more = fit.length ? `<ul class="ty-list">${fit.map(l => item(icon(p.icon), `${L(p.name)} · ${units(l.n)}`, metaLine(esc(t('ty.quality', { q: l.q }))), '',
            `<div class="wide ty-acts">${btn(`enter:${l.id}`, t('ty.enter', { n: C.units }), { ico: icon('trophy'), aria: t('ty.enterLabel', { n: C.units, q: l.q }) })}</div>`)).join('')}</ul>`
            : `<p class="notice info">${icon('info-circle')}<span>${esc(t('ty.noEntry', { n: C.units, name: L(p.name) }))}</span></p>`;
        }
        return `${h2(t('ty.contestH', { name: L(p.name) }))}<p class="muted">${esc(t('ty.contestIntro'))}</p><p><b>${esc(wish(c))}</b></p><p class="muted">${esc(t('ty.prize', { a, b, c: d }))}</p>${more}`;
      },
      coming() {
        return `${h2(t('ty.comingH'))}<ul class="ty-list">${s().contests.filter(c => c.day > game.day()).map(c => {
          const p = find(theme.products, c.p), date = new Date(c.day * 864e5).toLocaleDateString(T.locale(), { weekday: 'long', timeZone: 'UTC' });
          return item(icon('calendar'), `${c.day === game.day() + 1 ? t('ty.tomorrow') : date}: ${L(p.name)}`, metaLine(esc(wish(c))));
        }).join('')}</ul>`;
      },
      board() {
        return h2(t('ty.boardH')) + table(game.standing().map(x => ({ ...x, value: t('ty.repN', { n: count(Math.floor(x.rep)) }) })), true);
      },

      // What the event of today and of tomorrow changes
      event() {
        const line = (e, key) => {
          const part = (key, name, f) => t(key, { name, f: (f > 1 ? '+' : '−') + count(Math.abs(Math.round((f - 1) * 100))) });
          const what = [...Object.entries(e.demand || {}).map(([id, f]) => part('ty.demandFactor', nameOf(theme.products, id), f)), ...Object.entries(e.price || {}).map(([id, f]) => part('ty.priceFactor', nameOf(theme.materials, id), f)), ...(e.gather ? [part('ty.gatherFactor', '', e.gather)] : [])];
          return item(icon(e.icon), t(key, { name: L(e.name) }), `${metaLine(esc(L(e.text)))}${metaLine(esc(what.join(' · ')))}`);
        };
        return `${h2(t('ty.eventH'))}<ul class="ty-list">${line(game.eventOf(game.day()), 'ty.eventToday')}${line(game.eventOf(game.day() + 1), 'ty.eventTomorrow')}</ul>`;
      },
      jobs() {
        const J = s().jobs, mine = J.taken;
        const row = j => {
          const from = find(theme.jobs, j.from), name = L(from.name), have = Math.min(game.jobStock(), j.n), pay = money(game.jobPay(j));
          const wants = t('ty.jobWants', { units: units(j.n), product: nameOf(theme.products, j.p), q: count(j.q) });
          const acts = j === mine
            ? `<p class="meta">${esc(t('ty.jobStock', { n: count(have), max: count(j.n) }))}</p><div class="meter" aria-hidden="true"><i style="width:${Math.round(have / j.n * 100)}%"></i></div><div class="ty-acts">${btn('jobdone', t('ty.deliver', { money: pay }), { off: have < j.n, primary: have >= j.n, ico: icon('truck-delivery') })}${btn('jobdrop', t('ty.jobDrop'), { aria: t('ty.jobDropLabel', { name }) })}</div>`
            : `<div class="ty-acts">${btn(`job:${j.id}`, t('ty.jobTake'), { off: !!mine, aria: t('ty.jobTakeLabel', { name }) })}${J.skips ? btn(`jobskip:${j.id}`, t('ty.jobSkip'), { aria: t('ty.jobSkipLabel', { name }) }) : ''}</div>`;
          return item(icon(from.icon), name, `${metaLine(esc(`${wants} · ${j === mine ? t('ty.jobMine') : t('ty.jobPays', { money: pay })}`))}`, '', `<div class="wide"><p class="meta">${esc(L(from.text))}</p>${acts}</div>`);
        };
        const all = [...(mine ? [mine] : []), ...J.open];
        return `${h2(t('ty.jobsH'))}<p class="muted">${esc(t('ty.jobsIntro'))}</p>${all.length ? `<ul class="ty-list">${all.map(row).join('')}</ul>` : ''}${J.open.length ? (J.skips ? `<p class="muted">${esc(t('ty.jobSkips', { n: count(J.skips) }))}</p>` : '') : `<p class="muted">${esc(t('ty.jobNone'))}</p>`}`;
      },
      regulars() {
        return `${h2(t('ty.regularsH'))}<p class="muted">${esc(t('ty.regularsIntro'))}</p><ul class="ty-list">${theme.regulars.map(g => {
          const name = L(g.name), locked = s().stage < g.stage, l = game.loyalty(g.id);
          if (locked) return item(icon('lock'), name, metaLine(esc(t('ty.fromStage', { name: L(theme.stages[g.stage].name) }))), '', '', true);
          const kinds = g.products.filter(id => game.unlocked(find(theme.products, id))), what = (kinds.length ? kinds : g.products).map(id => nameOf(theme.products, id)).join(', ');
          const have = s().lots.filter(x => g.products.includes(x.p)).sort((a, b) => game.liking(g, b) - game.liking(g, a)), good = have.filter(x => game.likes(g, x));
          let more;
          if (s().regulars[g.id].day === game.day()) more = `<p class="meta">${icon('circle-check')} ${esc(t('ty.servedToday'))}</p>`;
          else if (good.length) more = good.slice(0, 3).map(x => {
            const n = Math.min(x.n, game.appetite(g)), v = { group: name, n: count(n), product: nameOf(theme.products, x.p), money: money(game.servePay(g, x, n)), q: game.liking(g, x) };
            return `<div class="ty-acts">${btn(`serve:${g.id}:${x.id}`, t('ty.serve', v), { aria: t('ty.serveLabel', v) })}<span>${esc(t('ty.likes', v))}</span></div>`;
          }).join('');
          else more = `<p class="meta${have.length ? ' no' : ''}">${esc(have.length ? t('ty.serveBad', { q: game.liking(g, have[0]) }) : t('ty.serveNone', { what }))}</p>`;
          return item(icon(g.icon), name, `${metaLine(esc(L(g.text)))}${metaLine(esc(t('ty.takesKinds', { units: units(game.appetite(g)), what })))}`, '',
            `<div class="wide"><p class="meta">${esc(t('ty.loyalty', { n: l.level, max: l.max }))}</p><div class="meter" aria-hidden="true"><i style="width:${Math.round((l.level + (l.level < l.max ? l.share : 0)) / l.max * 100)}%"></i></div>${more}</div>`);
        }).join('')}</ul>`;
      },
      duel() {
        const d = s().duel, D = theme.duels, p = find(theme.products, d.p), name = nameOf(theme.rivals, d.rival), done = d.done;
        const head = `${h2(t('ty.duelH'))}<p>${esc(t(d.kind === 'race' ? 'ty.duelRace' : 'ty.duelTaste', { name, product: L(p.name), n: count(d.n), hours: count(D.hours) }))}</p>`;
        const staked = d.stake ? ` ${t('ty.stakeIn', { money: money(d.stake) })}` : '';
        if (done) {
          const score = done.score === undefined ? '' : ` ${t('ty.duelScore', { a: count(done.score), name, b: count(done.other) })}`;
          return `${head}<p class="notice ${done.win ? 'ok' : 'info'}">${icon(done.win ? 'trophy' : 'info-circle')}<span><b>${esc(t(done.win ? 'ty.duelWin' : 'ty.duelLoss'))}</b>${esc(score)} ${esc(t('ty.duelNext'))}</span></p>`;
        }
        if (d.at !== null) return `${head}<p><b>${esc(t('ty.raceSold', { n: count(d.sold), max: count(d.n) }))}</b> · ${timed('ty.raceLeft', d.end)}${esc(staked)}</p><div class="meter" aria-hidden="true"><i style="width:${Math.round(d.sold / d.n * 100)}%"></i></div>`;
        const list = game.stakes(), poor = list[stake] > s().money;
        const fit = s().lots.filter(l => l.p === p.id && l.n >= d.n);
        const seg = `<p id="ty-stake-label">${esc(t('ty.stake'))}</p><div class="seg" role="group" aria-labelledby="ty-stake-label">${list.map((x, i) => `<button type="button" data-do="stake:${i}" aria-pressed="${i === stake}"${x > s().money ? ' disabled' : ''}>${esc(i ? money(x) : t('ty.stakeNone'))}</button>`).join('')}</div><p class="muted">${esc(t(stake ? 'ty.stakeText' : 'ty.stakeFree'))}</p>`;
        const go = d.kind === 'race' ? btn('race', t('ty.raceStart'), { primary: true, off: poor, ico: icon('swords') }).replace('class="btn', 'class="btn block')
          : fit.length ? `<ul class="ty-list">${fit.map(l => item(icon(p.icon), `${L(p.name)} · ${units(l.n)}`, metaLine(esc(t('ty.quality', { q: l.q }))), '', `<div class="wide ty-acts">${btn(`duel:${l.id}`, t('ty.duelEnter', { n: count(d.n) }), { off: poor, ico: icon('swords'), aria: t('ty.duelEnterLabel', { n: count(d.n), q: l.q }) })}</div>`)).join('')}</ul>`
            : `<p class="notice info">${icon('info-circle')}<span>${esc(t('ty.duelNone', { n: count(d.n), name: L(p.name) }))}</span></p>`;
        return `${head}<p class="muted">${esc(t('ty.duelPrize', { money: money(game.duelPay()), rep: count(D.rep) }))}</p>${d.kind === 'race' || fit.length ? seg : ''}${go}`;
      },
      takeover() {
        return `${h2(t('ty.takeoverH'))}<p class="muted">${esc(t('ty.takeoverIntro', { n: count(theme.duels.wins) }))}</p><ul class="ty-list">${theme.rivals.filter(x => x.takeover).map(x => {
          const o = game.takeover(x.id), name = L(x.name), lines = [`<p class="meta">${esc(L(x.takeover.text))}</p>`];
          if (o.ready && !o.owned) lines.push(`<div class="ty-acts">${btn(`takeover:${x.id}`, t('ty.takeOver', { money: money(o.cost) }), { off: s().money < o.cost, aria: t('ty.takeOverLabel', { name, money: money(o.cost) }) })}</div>`);
          const meta = o.owned ? t('ty.yours') : [t('ty.duelsWon', { n: o.wins, max: o.need }), o.fame ? t('ty.needs', { what: t('ty.repN', { n: count(Math.ceil(s().rivals[x.id])) }) }) : '', money(o.cost).replace(' ', '\u00a0')].filter(Boolean).join(' · ');
          return item(icon(o.owned || o.ready ? 'building-store' : 'lock'), name, metaLine(esc(meta)), o.owned ? icon('circle-check') : '', `<div class="wide">${lines.join('')}</div>`, !o.owned && !o.ready);
        }).join('')}</ul>`;
      },
    };
    function extraList(list) {
      return `<ul class="ty-list">${list.map(x => {
          const own = s().extras.includes(x.id), lack = game.lacking(x.needs), poor = s().rep < (x.rep || 0), locked = s().stage < x.stage || lack.length > 0 || poor;
          const state = own ? t('ty.owned') : [s().stage < x.stage ? t('ty.fromStage', { name: L(theme.stages[x.stage].name) }) : '', lack.length ? needText(lack) : '', poor ? t('ty.needs', { what: t('ty.repN', { n: count(x.rep) }) }) : ''].filter(Boolean).join(' · ');
          const side = own || locked ? '' : `<div class="ty-acts">${btn(`extra:${x.id}`, t('ty.get', { money: money(x.cost) }), { off: s().money < x.cost, aria: t('ty.getLabel', { name: L(x.name), money: money(x.cost) }) })}</div>`;
          return item(icon(x.icon), L(x.name), state ? metaLine(esc(state)) : '', own ? icon('circle-check') : '', `<div class="wide"><p class="meta">${esc(L(x.text))}</p>${side}</div>`, !own);
        }).join('')}</ul>`;
    }
    function table(rows, about) {
      return `<ol class="ty-rank">${rows.map((x, i) => {
        const r = x.me ? null : find(theme.rivals, x.id);
        if (!x.me && !r) return '';
        return `<li${x.me ? ' class="me"' : ''}><span>${i + 1}.</span><span>${esc(x.me ? t('ty.you') : L(r.name))}${about && r ? `<small>${esc(s().owned.includes(r.id) ? t('ty.yours') : L(r.text))}</small>` : ''}</span><b>${esc(x.value)}</b></li>`;
      }).join('')}</ol>`;
    }

    /* ---------- Drawing ---------- */
    const drawn = {};
    let stake = 0;   // chosen for the next duel (index in game.stakes()), always none to begin with
    const same = el => el && el.dataset && (el.dataset.do ? `[data-do="${el.dataset.do}"]` : el.id ? `#${el.id}` : null);
    function draw(id) {
      const el = document.getElementById(`ty-${id}`);
      if (!el) return;
      const html = DRAW[id]();
      if (drawn[id] === html) return;
      const held = el.contains(document.activeElement) ? same(document.activeElement) || 'none' : null;
      drawn[id] = html; el.innerHTML = html;
      if (id === 'sliders') fillSliders();
      if (held) {   // the keyboard stays where it was; if that button is gone, on the region
        const next = held !== 'none' && el.querySelector(held);
        if (next && !next.disabled) next.focus({ preventScroll: true });
        else { el.tabIndex = -1; el.style.outline = 'none'; el.focus({ preventScroll: true }); }
      }
    }
    function fillSliders() {
      const v = recipe(product());
      for (const p of theme.params) {
        const input = document.getElementById(`ty-p-${p.id}`), text = `${T.fmt(v[p.id], String(p.step).includes('.') ? 1 : 0)} ${L(p.unit)}`;
        if (Number(input.value) !== v[p.id]) input.value = v[p.id];
        input.setAttribute('aria-valuetext', text);
        document.getElementById(`ty-o-${p.id}`).textContent = text;
      }
    }
    function render() {
      draw('status');
      for (const id of REGIONS[box && box.current() || 'overview']) draw(id);
      const ready = s().batches.filter(b => game.outlook(b).ready).length, c = game.today();
      tag('make', ready ? `${ready} ${t('ty.readyTag')}` : '');
      const d = s().duel, lot = (p, n) => s().lots.some(l => l.p === p && l.n >= n);
      tag('contest', (!c.done && lot(c.p, theme.contest.units)) || (d && !d.done && d.kind === 'taste' && lot(d.p, d.n)) ? t('ty.todayTag') : '');
      tag('market', s().jobs.taken && game.jobStock() >= s().jobs.taken.n ? t('ty.jobTag') : '');
      countdown();
    }
    function tag(area, text) { const el = document.getElementById(`ty-tag-${area}`); el.hidden = !text; el.textContent = text; }
    function countdown() {
      const n = now();
      main.querySelectorAll('[data-until]').forEach(el => { const x = left(el.dataset.until - n); if (el.textContent !== x) el.textContent = x; });
      main.querySelectorAll('progress[data-at]').forEach(el => { el.value = T.clamp((n - el.dataset.at) / (el.dataset.end - el.dataset.at), 0, 1); });
    }

    /* ---------- Playing ---------- */
    let failed = false;
    function save() {
      const ok = T.save(GAME, s());
      if (ok === false && !failed) { failed = true; T.notSaved(t('ty.saveFail')); T.diag.log('save failed'); }
    }
    let toNews = false;
    function showNews() {
      // Going back to the overview takes a moment and ends at the top, so scroll only after that (onOverview)
      const back = document.querySelector('[data-overview]');
      if (back && back.getClientRects().length) { toNews = true; back.click(); } else scrollToNews();
    }
    function scrollToNews() {
      toNews = false;
      T.$('ty-news').scrollIntoView({ block: 'start', behavior: T.reducedMotion() ? 'auto' : 'smooth' });
    }
    // After every move and every second: save if something happened, tell it, draw
    function update(changed) {
      const news = game.takeNews(), worked = game.takeWorked();
      if (changed || worked || news.length) save();
      if (news.length) {
        T.diag.log('news', news.map(e => e.k).join(' '));
        // Back after a while: what the team did is worth reading. The rest: the last two (result and goal).
        const team = news.filter(e => e.k === 'worked').pop(), top = news.filter(e => e.k !== 'start' && e.k !== 'worked').slice(-2);
        if (team) T.message({ key: 'team', icon: 'users', title: t('ty.workedH'), text: didText(team.v) + '.', action: { label: t('ty.toNews'), run: showNews } });
        if (top.length) T.toast(top.map(newsText).join(' '));
      }
      render();
    }
    function done(r, say) {
      if (!r.ok) T.toast(problem(r)); else if (say) T.toast(say);
      update(r.ok);
      return r;
    }
    const ACT = {
      go: area => box.open(area),
      tour: id => done(game.startTour(id)),
      kind: id => { view.product = id; saveView(); render(); },
      best: id => { view.recipes[id] = { ...s().best[id].v }; saveView(); fillSliders(); render(); },
      groupbest: (g, id) => { view.recipes[id] = { ...s().regulars[g].best[id].v }; saveView(); fillSliders(); render(); },
      missing: () => { const r = game.buyMissing(recipe(product())); done(r); },
      batch: () => { const p = product(), v = recipe(p); view.recipes[p.id] = v; saveView(); done(game.startBatch(p.id, v)); },
      collect: id => done(game.collect(Number(id))),
      sell: (id, n) => done(game.sell(Number(id), Number(n))),
      buy: (id, n) => { const r = game.buy(id, Number(n)); done(r, r.ok && t('ty.bought', { what: goods(id, r.amount) })); },
      sellmat: (id, n) => { const r = game.sellMaterial(id, Number(n)); done(r, r.ok && t('ty.soldMat', { money: money(r.money) })); },
      learn: id => done(game.startTraining(id)),
      hire: id => done(game.hire(id)),
      grant: id => done(game.applyGrant(id)),
      pause: id => done(game.pause(id)),
      upgrade: () => done(game.upgrade()),
      extra: id => done(game.buyExtra(id)),
      enter: id => done(game.enterContest(Number(id))),
      job: id => done(game.takeJob(Number(id))),
      jobskip: id => done(game.skipJob(Number(id))),
      jobdone: () => done(game.deliverJob()),
      jobdrop: () => done(game.dropJob()),
      serve: (g, id) => done(game.serve(g, Number(id))),
      stake: i => { stake = Number(i); render(); },
      race: () => { const r = game.startRace(stake); stake = 0; done(r); },
      duel: id => { const r = game.enterDuel(Number(id), stake); stake = 0; done(r); },
      takeover: id => done(game.takeOver(id)),
    };
    main.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (!b || b.disabled) return;
      const [act, ...args] = b.dataset.do.split(':');
      ACT[act](...args);
    });
    main.addEventListener('input', e => {
      const id = e.target.dataset && e.target.dataset.param;
      if (!id) return;
      const p = product();
      view.recipes[p.id] = game.cleanValues({ ...recipe(p), [id]: Number(e.target.value) });
      fillSliders(); draw('start');
    });
    main.addEventListener('change', e => {
      if (e.target.id === 'ty-plan') done(game.setPlan({ product: e.target.value }));
      if (e.target.id === 'ty-reserve') {
        // Whole euros; "1.000" and "1,000" are a thousand, cents are dropped
        const v = Number(e.target.value.replace(/[.,]\d{0,2}\s*€?\s*$/, '').replace(/\D/g, ''));
        if (/\d/.test(e.target.value)) done(game.setPlan({ reserve: Math.min(v, 1e9) * 100 }));
        drawn.orders = null; draw('orders');   // shows the number as it was understood
      }
    });
    main.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.param) saveView(); });
    document.getElementById('btnReset').addEventListener('click', async () => {
      if (!await T.confirm(t('ty.resetQ'), { action: 'reset' })) return;
      view.recipes = {}; view.product = null; saveView();
      game = root.Tycoon.create(theme, { now });
      T.menu.close(); box.overview(); update(true);
    });
    // Another tab played on: take over its game instead of overwriting it
    const storageKey = k => (T.profiles && T.profiles.key ? T.profiles.key(k) : k);
    window.addEventListener('storage', e => {
      if (e.key !== storageKey(GAME) || !e.newValue) return;
      game = root.Tycoon.create(theme, { state: T.load(GAME, null), now });
      render();
    });

    let box = null;
    box = root.Toolbox.init({
      state: { view: view.view, tab: view.tab },
      onChange: st => { view.view = st.view; view.tab = st.tab; saveView(); },
      onSelect: (name, { gesture }) => { if (gesture) T.diag.log('open', name); if (box) render(); },
      onOverview: () => { if (box) render(); if (toNews) setTimeout(scrollToNews, 0); },
    });
    T.onLang(render);
    T.diag.info(() => ({ stage: s().stage, money: s().money, fame: Math.floor(s().rep), goal: s().goal, batches: s().batches.length, lots: s().lots.length }));
    T.applyI18n(main);
    update(true);
    setInterval(() => { if (!document.hidden) { game.sync(); update(false); } }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { game.sync(); update(false); } });

    agentTools();
    /* ---------- WebMCP: the everyday moves (not: starting again, moving, training) ---------- */
    function agentTools() {
      const A = theme.agent, ids = list => list.map(x => x.id), en = x => x.name[1];
      const must = r => { if (!r.ok) throw new Error({ money: `Not enough money, ${(r.missing / 100).toFixed(2)} EUR short.`, material: `Not enough material: ${r.missing} more of "${r.material}" needed.`, busy: 'Already busy, wait until it is finished.', full: 'All places are in use.', level: `Not unlocked yet, needs skill level ${r.level}.`, early: 'Too early to collect.', needs: `Not unlocked yet, needs: ${(r.needs || []).map(x => x.id).join(', ')}.`, stock: 'Not that many in stock.' }[r.why] || 'Not possible: unknown id.'); return r; };
      const eventInfo = d => { const e = game.eventOf(d); return { name: en(e), demand_factors: e.demand || {}, price_factors: e.price || {} }; };
      const jobInfo = j => ({ customer: en(find(theme.jobs, j.from)), product: j.p, units: j.n, min_quality: j.q, pays_cents: game.jobPay(j) });
      const act = (area, r) => { box.open(area); update(r.ok); return must(r); };
      T.mcp.register({
        name: 'get_state', title: 'Read the game', readOnly: true,
        description: `Reads the whole situation of the game: money in cents, fame, place, materials, running work, stock with quality and what a taster says, prices, today's contest, the next goal, and – where the game has them – events, orders, regulars and today's duel.`,
        execute: () => {
          game.sync();
          const st = s(), c = game.today(), g = theme.goals[st.goal];
          return {
            money_cents: st.money, fame: Math.floor(st.rep), place: en(game.stage()), slots: game.slots(), units_per_batch: game.size(), ...(theme.staff ? { staff: { ...st.staff } } : {}), ...(theme.stream ? { automation_percent: Math.round(game.automation() * 100) } : {}), materials: { ...st.materials },
            material_lots: theme.materials.filter(m => m.buy !== false).map(m => ({ id: m.id, lot: m.lot, price_cents: game.materialPrice(m.id) })),
            tour: st.tour && { id: st.tour.id, minutes_left: Math.ceil((st.tour.end - st.seen) / 60000) },
            batches: st.batches.map(b => ({ id: b.id, product: b.p, units: b.n, ready: game.outlook(b).ready, minutes_left: Math.max(0, Math.ceil((b.end - st.seen) / 60000)) })),
            stock: st.lots.map(l => ({ id: l.id, product: l.p, units: l.n, quality: l.q, value_cents: game.quote(l, l.n), taster: game.hints(l.p, l.v).map(h => find(theme.params, h.param)[h.dir < 0 ? 'low' : 'high'][1]) })),
            products: theme.products.map(p => ({ id: p.id, name: en(p), unlocked: game.unlocked(p), minutes: p.minutes, best_recipe: st.best[p.id] || null })),
            recipe: theme.params.map(p => ({ id: p.id, name: en(p), min: p.min, max: p.max, step: p.step })),
            contest_today: { product: c.p, jury_wants: `${c.dir > 0 ? 'more' : 'less'} ${c.param}`, entered: !!c.done },
            goal: g ? g.text[1] : null,
            ...(theme.events ? { event_today: eventInfo(game.day()), event_tomorrow: eventInfo(game.day() + 1) } : {}),
            ...(theme.jobs ? { order_accepted: st.jobs.taken && { ...jobInfo(st.jobs.taken), units_in_stock: game.jobStock() }, orders_open: st.jobs.open.map(jobInfo) } : {}),
            ...(theme.regulars ? { regulars: theme.regulars.filter(r => st.stage >= r.stage).map(r => ({ name: en(r), wants: r.text[1], products: r.products, units_a_day: game.appetite(r), loyalty_level: game.loyalty(r.id).level, served_today: st.regulars[r.id].day === game.day() })) } : {}),
            ...(st.duel ? { duel_today: { rival: en(find(theme.rivals, st.duel.rival)), kind: st.duel.kind === 'race' ? 'sell units in time' : 'better quality', product: st.duel.p, units: st.duel.n, units_sold: st.duel.sold, running: st.duel.at !== null && !st.duel.done, finished: !!st.duel.done } } : {}),
          };
        },
      });
      T.mcp.register({
        name: 'start_tour', title: 'Go on a round', label: 'mcp.ty',
        description: `Starts a ${A.tour}. Only one at a time; it takes real time. Returns the minutes until it is finished.`,
        inputSchema: { type: 'object', properties: { tour: { type: 'string', enum: ids(theme.tours), description: theme.tours.map(x => `${x.id}: ${x.minutes} minutes`).join(', ') } }, required: ['tour'], additionalProperties: false },
        execute: ({ tour }) => ({ minutes: Math.round((act('gather', game.startTour(tour)).end - s().seen) / 60000) }),
      });
      T.mcp.register({
        name: 'start_batch', title: 'Start a batch', label: 'mcp.ty',
        description: `Starts a ${A.batch} with a recipe and uses up the materials for it (it does not buy them). Values left out keep what the sliders show. Returns the batch id and the minutes it takes.`,
        inputSchema: { type: 'object', properties: { product: { type: 'string', enum: ids(theme.products), description: `The ${A.product}.` }, ...Object.fromEntries(theme.params.map(p => [p.id, { type: 'number', minimum: p.min, maximum: p.max, description: `${en(p)}, ${p.unit[1]}` }])) }, required: ['product'], additionalProperties: false },
        execute: ({ product: id, ...values }) => {
          const p = find(theme.products, id), v = game.cleanValues({ ...recipe(p), ...values });
          if (game.unlocked(p)) { view.product = id; view.recipes[id] = v; saveView(); if (drawn.sliders) fillSliders(); }
          const r = act('make', game.startBatch(id, v));
          return { batch: r.id, minutes: Math.round((r.end - s().seen) / 60000) };
        },
      });
      T.mcp.register({
        name: 'collect_batch', title: 'Collect a finished batch', label: 'mcp.ty',
        description: `Collects a finished ${A.batch} into the stock. Refuses batches that are not ready, because collecting early loses part of them. Returns units and quality.`,
        inputSchema: { type: 'object', properties: { batch: { type: 'integer', minimum: 1, description: 'Batch id from get_state.' } }, required: ['batch'], additionalProperties: false },
        execute: ({ batch }) => {
          game.sync();
          const b = find(s().batches, batch);
          const r = act('make', b && !game.outlook(b).ready ? { ok: false, why: 'early' } : game.collect(batch));
          return { lot: r.lot, units: r.units, quality: r.quality };
        },
      });
      T.mcp.register({
        name: 'buy_material', title: 'Buy material', label: 'mcp.ty',
        description: 'Buys lots of a material at the price of the day (lot sizes and prices: get_state). Returns the cost in cents and the money left.',
        inputSchema: { type: 'object', properties: { material: { type: 'string', enum: ids(theme.materials.filter(m => m.buy !== false)), description: 'The material.' }, lots: { type: 'integer', minimum: 1, maximum: 100, description: 'How many lots.' } }, required: ['material', 'lots'], additionalProperties: false },
        execute: ({ material, lots }) => { const r = act('market', game.buy(material, lots)); return { cost_cents: r.cost, money_cents: s().money }; },
      });
      T.mcp.register({
        name: 'sell_batch', title: 'Sell from the stock', label: 'mcp.ty',
        description: `Sells units (one unit is a ${A.unit}) of a lot in stock. Every sold unit lowers the price, which recovers within hours. Returns the money earned in cents.`,
        inputSchema: { type: 'object', properties: { lot: { type: 'integer', minimum: 1, description: 'Lot id from get_state.' }, units: { type: 'integer', minimum: 1, maximum: 1000, description: 'How many units.' } }, required: ['lot', 'units'], additionalProperties: false },
        execute: ({ lot, units: n }) => { const r = act('market', game.sell(lot, n)); return { earned_cents: r.money, money_cents: s().money }; },
      });
    }
    return { game: () => game, open: name => box.open(name) };
  }

  root.TycoonUI = { start, TEXT };
})(window);
