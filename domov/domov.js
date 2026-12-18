/* Hlavná stránka apoliak.online: kalkulačka ceny, jazykové menu a rok v pätičke.
   Ceny a texty zostavy sú v data-* atribútoch #kalk v index.html, nie tu — tak ich vie preložiť _PRACA/preklad.
   Kalkulačka nič neodosiela: z výberu poskladá text do e-mailu, WhatsAppu, SMS alebo schránky. */
(function () {
  "use strict";

  var rok = document.getElementById("rok");
  if (rok) rok.textContent = String(new Date().getFullYear());

  // jazykové menu sa zavrie klikom mimo neho aj klávesom Escape
  var jazyk = document.querySelector(".jazyk");
  if (jazyk) {
    document.addEventListener("click", function (e) {
      if (jazyk.open && !jazyk.contains(e.target)) jazyk.open = false;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && jazyk.open) {
        jazyk.open = false;
        jazyk.querySelector("summary").focus();
      }
    });
    // pri prepnutí jazyka ostane kotva (#cennik ostane #cennik), sekcie majú vo všetkých jazykoch rovnaké id
    Array.prototype.forEach.call(jazyk.querySelectorAll(".jazyk-menu a"), function (a) {
      a.addEventListener("click", function () {
        var zaklad = a.getAttribute("data-zaklad") || a.getAttribute("href");
        a.setAttribute("data-zaklad", zaklad);
        a.setAttribute("href", zaklad + (window.location.hash || ""));
      });
    });
  }

  var kalk = document.getElementById("kalk");
  if (!kalk) return;

  var MAIL = "kontakt@apoliak.online";
  var TEL = "421902464022";
  var MAX_PODSTRANOK = 30;
  var MAX_JAZYKOV = 8;
  var d = kalk.dataset;
  var cenaPodstranka = Number(d.cenaPodstranka);
  var cenaTexty = Number(d.cenaTexty);
  var cenaAi = Number(d.cenaAi);
  var cenaKalkulacka = Number(d.cenaKalkulacka) || 0;
  var cenaJazykPodstranka = Number(d.cenaJazykPodstranka) || 0;
  var podstranky = document.getElementById("d-podstranky");
  var jazykyPole = document.getElementById("d-jazyky");
  var jazykCena = document.getElementById("d-jazyk-cena");
  var texty = document.getElementById("d-texty");
  var ai = document.getElementById("d-ai");
  var kalkulacka = document.getElementById("d-kalkulacka");
  var udrzba = document.getElementById("d-udrzba");
  var riadky = document.getElementById("z-riadky");
  var spolu = document.getElementById("z-spolu");
  var cas = document.getElementById("z-cas");
  var odkazMail = document.getElementById("z-mail");
  var odkazWa = document.getElementById("z-wa");
  var odkazSms = document.getElementById("z-sms");
  var kopia = document.getElementById("z-kopia");
  var textSpravy = "";

  // jazykové verzie (/cs/ … /fr/) zdieľajú tento súbor: zápis čísel a množné čísla podľa <html lang>
  var LOKALITA = {
    sk: "sk-SK", cs: "cs-CZ", hu: "hu-HU", pl: "pl-PL", en: "en-IE", de: "de-DE", it: "it-IT", es: "es-ES", fr: "fr-FR"
  }[document.documentElement.lang] || "sk-SK";
  var pravidla = window.Intl && Intl.PluralRules ? new Intl.PluralRules(LOKALITA) : null;

  function eur(n) { return n.toLocaleString(LOKALITA); }

  function dosad(sablona, hodnoty) {
    return sablona.replace(/\{(\w+)\}/g, function (cela, kluc) {
      return Object.prototype.hasOwnProperty.call(hodnoty, kluc) ? hodnoty[kluc] : cela;
    });
  }

  // 1 stránka · 2 až 4 stránky · 5 a viac stránok; poľština má tvar „few“ aj pri 22 až 24
  function tvar(n, tvary) {
    var t = tvary.split("|");
    var druh = pravidla ? pravidla.select(n) : (n === 1 ? "one" : n >= 2 && n <= 4 ? "few" : "other");
    return druh === "one" ? t[0] : druh === "few" ? t[1] : t[2];
  }

  function pocet(pole, max) {
    var n = parseInt(pole.value, 10);
    if (isNaN(n) || n < 0) return 0;
    return Math.min(n, max);
  }

  function pocetPodstranok() { return pocet(podstranky, MAX_PODSTRANOK); }
  function pocetJazykov() { return jazykyPole ? pocet(jazykyPole, MAX_JAZYKOV) : 0; }

  // Akcia do dňa data-akcia-do (vrátane, miestny čas). Percento zľavy má každý balík vo vlastnom
  // data-akcia-percent (čím väčší web, tým väčšia zľava) a platí na celú jednorazovú sumu vrátane doplnkov.
  // Zľava sa zaokrúhľuje nahor na 5 € v prospech zákazníka, takže je vždy aspoň sľúbené percento
  // (390 → 350, 650 → 550, 1 190 → 950, 1 490 → 1 190; bežné ceny = cenník od 1. 1. 2027). Po skončení akcie web sám skryje pás a preškrtnuté ceny
  // a v kartách ukáže bežné ceny, aj keby statické HTML ešte nebolo upravené.
  var akciaKoniec = d.akciaDo ? new Date(d.akciaDo + "T23:59:59") : null;
  var akcia = akciaKoniec !== null && new Date() <= akciaKoniec;

  function percentAkcie(balik) {
    return akcia ? Number(balik.dataset.akciaPercent) || 0 : 0;
  }

  function zlavaZ(suma, percent) {
    return percent > 0 ? Math.ceil(suma * percent / 500) * 5 : 0;
  }

  if (!akcia) {
    // bežnú cenu (už preloženú) vezme z preškrtnutej ceny v karte a dá ju do veľkej ceny namiesto akciovej;
    // mení len textový uzol s číslom, takže „od“ / „-tól“ / „from“ ostane na svojom mieste v každom jazyku
    Array.prototype.forEach.call(kalk.querySelectorAll(".balik"), function (b) {
      var cena = b.querySelector(".balik-cena");
      var predtym = b.querySelector(".balik-akcia del");
      if (!cena || !predtym) return;
      var bezna = predtym.textContent.trim();
      Array.prototype.forEach.call(cena.childNodes, function (uzol) {
        if (uzol.nodeType === 3 && /\d/.test(uzol.nodeValue)) uzol.nodeValue = uzol.nodeValue.replace(/\S(.*\S)?/, bezna);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-akcia]"), function (el) {
      el.parentNode.removeChild(el);
    });
  }

  // Komplet na mieru (data-dohodou) nemá cenu: doplnky sú súčasťou jeho ponuky, preto sa pri ňom vypnú
  var doplnky = kalk.querySelector(".doplnky");
  var doplnkyKomplet = document.getElementById("d-komplet");

  function prepocitaj() {
    var balik = kalk.querySelector(".balik-volba:checked") || document.getElementById("b-standard");
    var nazov = balik.dataset.nazov;
    var dohodou = balik.dataset.dohodou === "1";
    // E-shop má pevnú cenu (data-pevna): v súčte, v správe ani v SMS sa pri ňom nepíše „od“
    var pevna = balik.dataset.pevna === "1";
    // balík s mesačnou časťou (Prevádzka online, len po slovensky): mesačná suma ide do zostavy ako samostatný riadok,
    // do súčtu jednorazových položiek nie; jeho texty sú na samotnej voľbe, takže jazykové verzie ich nepotrebujú
    var mesacne = Number(balik.dataset.mesacne) || 0;
    var uvod = d.mUvod.split("|");
    var polozky, sumaText, sprava, sms;

    if (doplnky) doplnky.disabled = dohodou;
    if (doplnkyKomplet) doplnkyKomplet.hidden = !dohodou;

    if (dohodou) {
      polozky = [[nazov, d.tDohodou]];
      sumaText = d.tDohodou;
      sprava = [uvod[0], "", uvod[1], "- " + dosad(d.mBalicekDohodou, { n: nazov }), ""];
      (d.mPoliaDohodou || d.mPolia).split("|").forEach(function (pole) { sprava.push(pole + " "); });
      sms = dosad(d.mSmsDohodou, { zostava: nazov });
    } else {
      var zaklad = Number(balik.dataset.cena);
      var n = pocetPodstranok();
      var sucet = zaklad;
      polozky = [[nazov, dosad(d.tSuma, { s: eur(zaklad) })]];

      if (n > 0) {
        sucet += n * cenaPodstranka;
        polozky.push([dosad(d.tPodstranky, { p: n }), dosad(d.tSuma, { s: eur(n * cenaPodstranka) })]);
      }
      // ďalší jazyk: cena podľa balíka (data-cena-jazyk = štvrtina ceny nahor na 5 €) a 15 € za každú ďalšiu podstránku;
      // cenu za jazyk ukáže aj pri počítadle, aby bola vidno ešte pred pridaním jazyka
      var zaJazyk = (Number(balik.dataset.cenaJazyk) || 0) + n * cenaJazykPodstranka;
      if (jazykCena && zaJazyk > 0) jazykCena.textContent = dosad(d.tJazykCena, { c: eur(zaJazyk) });
      var j = pocetJazykov();
      if (j > 0 && zaJazyk > 0) {
        sucet += j * zaJazyk;
        polozky.push([dosad(d.tJazyky, { p: j, c: eur(zaJazyk) }), dosad(d.tSuma, { s: eur(j * zaJazyk) })]);
      }
      if (texty.checked) {
        if (balik.dataset.textyVCene === "1") {
          polozky.push([d.tTextyPro, d.tVCene]);
        } else {
          var stranok = 1 + n;
          sucet += stranok * cenaTexty;
          polozky.push([
            dosad(d.tTexty, { p: stranok, slovo: tvar(stranok, d.tStranky) }),
            dosad(d.tSuma, { s: eur(stranok * cenaTexty) })
          ]);
        }
      }
      if (ai && ai.checked) {
        sucet += cenaAi;
        polozky.push([d.tAi, dosad(d.tSuma, { s: eur(cenaAi) })]);
      }
      if (kalkulacka && kalkulacka.checked && cenaKalkulacka > 0) {
        sucet += cenaKalkulacka;
        polozky.push([d.tKalkulacka, dosad(d.tSuma, { s: eur(cenaKalkulacka) })]);
      }
      // zľava ide len z jednorazových položiek, mesačná údržba v súčte nie je
      var percent = percentAkcie(balik);
      var zlava = zlavaZ(sucet, percent);
      if (zlava > 0) {
        sucet -= zlava;
        polozky.push([dosad(d.tZlava, { p: percent }), dosad(d.tZlavaSuma, { s: eur(zlava) }), "zostava-zlava"]);
      }
      if (mesacne > 0) {
        polozky.push([balik.dataset.tMesacne, dosad(balik.dataset.tMesacneCena, { m: eur(mesacne) }), "zostava-mesacne"]);
      }
      // pri balíku s mesačnou časťou je údržba webu už v nej, platí sa len drobná úprava
      if (udrzba.checked) {
        if (mesacne > 0 && balik.dataset.tUdrzbaVBaliku) polozky.push([d.tUdrzba, balik.dataset.tUdrzbaVBaliku]);
        else polozky.push([d.tUdrzba, d.tUdrzbaCena, "zostava-udrzba"]);
      }

      sumaText = dosad(pevna ? d.tSpoluPevna : d.tSpolu, { s: eur(sucet) });
      var sablonaBalika = balik.dataset.mBalicek || (pevna ? d.mBalicekPevna : d.mBalicek);
      sprava = [uvod[0], "", uvod[1], "- " + dosad(sablonaBalika, { n: nazov, s: eur(zaklad), m: eur(mesacne) })];
      polozky.slice(1).forEach(function (p) { sprava.push("- " + p[0] + " (" + p[1] + ")"); });
      sprava.push(dosad(pevna ? d.mSpoluPevna : d.mSpolu, { s: eur(sucet) }), "");
      var polia = d.mPolia.split("|");
      // pri ďalších jazykoch sa v správe hneď za činnosťou spýta, ktoré to majú byť
      if (j > 0 && d.mJazyky) polia.splice(1, 0, d.mJazyky);
      polia.forEach(function (pole) { sprava.push(pole + " "); });
      var zostava = polozky.map(function (p) { return p[0]; }).join(", ");
      sms = dosad(pevna ? d.mSmsPevna : d.mSms, { zostava: zostava, s: eur(sucet) });
    }

    riadky.textContent = "";
    polozky.forEach(function (p) {
      var r = document.createElement("div");
      var dt = document.createElement("dt");
      var dd = document.createElement("dd");
      if (p[2]) r.className = p[2];
      dt.textContent = p[0];
      if (p[2] === "zostava-udrzba" && p[1].indexOf(" + ") > 0) {
        // údržba „5 € / mesiac + 5 € / úprava“: na úzkom mobile sa zalomí len medzi dvoma cenami, nie uprostred ceny
        p[1].split(" + ").forEach(function (cast, i) {
          var s = document.createElement("span");
          s.textContent = (i ? "+ " : "") + cast;
          if (i) dd.appendChild(document.createTextNode(" "));
          dd.appendChild(s);
        });
      } else {
        dd.textContent = p[1];
      }
      r.appendChild(dt);
      r.appendChild(dd);
      riadky.appendChild(r);
    });
    spolu.textContent = sumaText;
    cas.textContent = dosad(d.tCas, { cas: balik.dataset.cas });

    // nezlomiteľná medzera z toLocaleString patrí na stránku, do správy ide obyčajná
    textSpravy = sprava.join("\n").replace(/[  ]/g, " ");

    odkazMail.href = "mailto:" + MAIL + "?subject=" + encodeURIComponent(dosad(d.mPredmet, { n: nazov })) +
      "&body=" + encodeURIComponent(textSpravy);
    odkazWa.href = "https://wa.me/" + TEL + "?text=" + encodeURIComponent(textSpravy);
    // „?&body=“ prečíta Android aj iPhone
    odkazSms.href = "sms:+" + TEL + "?&body=" + encodeURIComponent(sms.replace(/[  ]/g, " "));
  }

  kalk.addEventListener("change", prepocitaj);
  // počítadlá (podstránky, jazyky): tlačidlá menia pole vo svojom vlastnom .pocitadlo
  [[podstranky, MAX_PODSTRANOK], [jazykyPole, MAX_JAZYKOV]].forEach(function (par) {
    var pole = par[0], max = par[1];
    if (!pole) return;
    pole.addEventListener("input", prepocitaj);
    pole.addEventListener("blur", function () {
      pole.value = pocet(pole, max);
      prepocitaj();
    });
    Array.prototype.forEach.call(pole.parentNode.querySelectorAll(".pocitadlo-btn"), function (btn) {
      btn.addEventListener("click", function () {
        pole.value = Math.max(0, Math.min(max, pocet(pole, max) + Number(btn.dataset.krok)));
        prepocitaj();
      });
    });
  });

  kopia.addEventListener("click", function () {
    var popis = kopia.textContent;
    function hotovo() {
      kopia.textContent = d.tSkopirovane;
      setTimeout(function () { kopia.textContent = popis; }, 2000);
    }
    function cezPole() {
      var pole = document.createElement("textarea");
      pole.value = textSpravy;
      pole.setAttribute("readonly", "");
      pole.style.position = "fixed";
      pole.style.opacity = "0";
      document.body.appendChild(pole);
      pole.select();
      try { if (document.execCommand("copy")) hotovo(); } catch (e) { /* schránka nedostupná */ }
      document.body.removeChild(pole);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(textSpravy).then(hotovo, cezPole);
    } else {
      cezPole();
    }
  });

  // prehliadač pri návrate na stránku obnoví zaškrtnutia, zostava sa musí prepočítať s nimi
  window.addEventListener("pageshow", prepocitaj);
  prepocitaj();
})();
