// Fase 36: samfunnsrolle (state.person.roles). Styreverv, næringsforening, bystyret og Stortinget gir innflytelse,
// prestisje og fordeler, men tar timer hver dag og gir litt stress. Innflytelse (state.person.influence) samles opp
// og åpner de neste rollene. Valg til bystyret og Stortinget tar tid, og utfallet bruker Investments.dayNoise.
var Society = (function () {
  function cfg() { return Config.society; }
  function fmt(n) { return Engine.formatMoney(n); }
  function person(state) { return state.person; }
  function ensure(state) {
    var p = person(state);
    if (!p) return;
    if (!p.roles) p.roles = [];
    if (p.influence === undefined) p.influence = 0;
    if (p.campaign === undefined) p.campaign = null;
  }
  function role(id) { return cfg().roles.find(function (r) { return r.id === id; }); }
  function holds(state, id) { ensure(state); return person(state).roles.some(function (r) { return r.id === id; }); }
  function active(state) { ensure(state); return person(state).roles.map(function (r) { return role(r.id); }).filter(Boolean); }

  // Timer per dag rollene tar (trekkes fra timene dine i Engine.freeHours).
  function hours(state) {
    if (!state.person || !state.person.roles) return 0;
    var h = active(state).reduce(function (s, r) { return s + r.hours; }, 0);
    if (state.person.campaign) h += role(state.person.campaign.id).hours;
    return h;
  }
  function stress(state) { return state.person && state.person.roles ? active(state).reduce(function (s, r) { return s + (r.stress || 0); }, 0) : 0; }
  // Fordeler fra rollene (samme nøkler som eiendelene: acquisitions, reputation, travel …).
  function perk(state, key) { return state.person && state.person.roles ? active(state).reduce(function (s, r) { return s + (r.perk && r.perk[key] || 0); }, 0) : 0; }
  function prestige(state) { return state.person && state.person.roles ? active(state).reduce(function (s, r) { return s + (r.prestige || 0); }, 0) : 0; }

  function problem(state, id) {
    ensure(state);
    var r = role(id), p = person(state);
    if (!r) return 'Ukjent rolle';
    if (holds(state, id)) return 'Du har allerede denne rollen';
    if (p.campaign) return 'Du er midt i en valgkamp';
    if (r.needs && !holds(state, r.needs)) return 'Krever at du først er ' + role(r.needs).short;
    if (p.influence < (r.influence || 0)) return 'Krever ' + r.influence + ' i innflytelse (du har ' + Math.floor(p.influence) + ')';
    if (p.leaderRep < (r.rep || 0)) return 'Krever omdømme som leder på ' + r.rep;
    if (Engine.freeHours(state) < r.hours) return 'Krever ' + String(r.hours).replace('.', ',') + ' ledige timer om dagen';
    if (r.campaign && state.personalWealth < r.campaign.cost) return 'Valgkampen koster ' + fmt(r.campaign.cost) + ' (privat)';
    return null;
  }
  function take(state, id) {
    if (problem(state, id)) return false;
    var r = role(id), p = person(state);
    if (r.campaign) {
      Wallet.spend(state, r.campaign.cost, 'samfunn');
      p.campaign = { id: id, until: state.day + r.campaign.days };
      Engine.inArea('privat', function () { Engine.log(state, 'info', '🗳️ Du stiller til valg: ' + r.label.toLowerCase() + '. Valget er om ' + r.campaign.days + ' dager.'); });
      return true;
    }
    p.roles.push({ id: id, since: state.day });
    Engine.inArea('privat', function () { Engine.log(state, 'good', '🏛️ Du er nå ' + r.short + '.'); });
    return true;
  }
  function quit(state, id) {
    ensure(state);
    var p = person(state);
    if (!holds(state, id)) return false;
    p.roles = p.roles.filter(function (r) { return r.id !== id; });
    // Roller som bygger på denne, faller bort.
    cfg().roles.forEach(function (r) { if (r.needs === id && holds(state, r.id)) quit(state, r.id); });
    Engine.inArea('privat', function () { Engine.log(state, 'info', 'Du gikk av som ' + role(id).short + '.'); });
    return true;
  }
  // Fase 59: hvordan du kommer til et låst verv: hva som mangler, og når innflytelsen er nok med vervene du har.
  function path(state, id) {
    ensure(state);
    var r = role(id), p = person(state);
    if (!r || holds(state, id)) return null;
    if (r.needs && !holds(state, r.needs)) return null;   // problem() sier allerede hvilket verv som trengs først
    var need = (r.influence || 0) - p.influence;
    if (need <= 0) return null;
    var gainers = active(state).filter(function (x) { return x.influence_gain; });
    var per = gainers.reduce(function (s, x) { return s + x.influence_gain; }, 0);
    if (!per) {
      var first = cfg().roles.find(function (x) { return !x.influence && !x.needs && x.influence_gain; });
      return first ? 'Ta et verv som gir innflytelse. ' + first.short.charAt(0).toUpperCase() + first.short.slice(1) + ' gir +' + first.influence_gain + ' i måneden' : 'Krever ' + r.influence + ' i innflytelse';
    }
    var who = gainers.length === 1 ? cap(gainers[0].short) + ' gir' : 'Vervene dine gir';
    return who + ' +' + per + ' i måneden → om ca. ' + Math.ceil(need / per) + ' mnd';
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Sjansen for å bli valgt: omdømmet ditt og innflytelsen.
  function electionChance(state, id) {
    var r = role(id), p = person(state);
    return Math.max(0.1, Math.min(0.95, r.campaign.base + (p.leaderRep - 50) / 100 + (p.influence - (r.influence || 0)) * 0.01));
  }

  // Hver dag: valg som avgjøres, og ved månedsslutt innflytelse, honorar og (sjelden) en habilitetssak.
  function tick(state) {
    ensure(state);
    var p = person(state);
    if (!p || p.dead) return;
    if (p.campaign && state.day >= p.campaign.until) {
      var r = role(p.campaign.id), ch = electionChance(state, r.id), won = Investments.dayNoise(state.day, 7100)() < ch;
      p.campaign = null;
      Engine.inArea('privat', function () {
        if (won) {
          p.roles.push({ id: r.id, since: state.day });
          Engine.log(state, 'good', '🗳️ Du ble valgt! Du er nå ' + r.short + '.');
          Timeline.add(state, '🗳️', p.name + ' ble valgt som ' + r.short + '.', { key: 'role-' + r.id, big: r.id === 'storting' });
        } else {
          Engine.log(state, 'bad', '🗳️ Du ble ikke valgt som ' + r.short + '. Pengene til valgkampen er brukt.');
        }
      });
    }
    if (state.day % Config.monthLength !== 0) return;
    var roles = active(state);
    if (!roles.length) return;
    roles.forEach(function (r) {
      p.influence += r.influence_gain || 0;
      if (r.fee) Wallet.add(state, r.fee, 'honorar');
      if (r.repGain) Personal.changeRep(state, r.repGain);
    });
    // Habilitetssak: jo flere roller, jo større sjanse.
    if (Investments.dayNoise(state.day, 7200)() < cfg().scandal * roles.length) {
      Personal.changeRep(state, -cfg().scandalRep);
      p.influence = Math.max(0, p.influence - cfg().scandalInfluence);
      Engine.inArea('privat', function () { Engine.log(state, 'bad', '📰 Avisene stiller spørsmål ved rollene dine (habilitet). Omdømmet ditt faller.'); });
      if (typeof News !== 'undefined') News.add(state, 'Spørsmål om habilitet for ' + p.name, { icon: '📰', tag: 'Samfunn', tone: 'bad' });
    }
  }

  return { role: role, holds: holds, active: active, hours: hours, stress: stress, perk: perk, prestige: prestige, problem: problem, take: take, quit: quit,
    electionChance: electionChance, tick: tick, ensure: ensure, path: path };
})();
