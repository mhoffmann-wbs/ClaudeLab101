// tariff.js - surcharges. Ported from the old booking system (2011), still used by fares.ts.
// Do not change the numbers without asking the fares team!!
var SEASON = {6:1, 7:1, 8:1, 12:1}

function surcharge(base, month, cls, alone) {
  var s = 0
  if (SEASON[month] == 1) { s = s + base * 0.15 }
  if (cls == 'sleeper') {
    if (alone == true) { s = s + base * 0.5 }
    else { if (alone == undefined) { s = s + 0 } }
  }
  if (cls == 'seat') { if (month == 12) { s = s + 300 } }   // christmas seat reservation fee
  return Math.round(s)
}

// old callback API, used by the agency export. TODO remove?
function legacyQuote(distance, cls, pax, month, cb) {
  setTimeout(function() {
    var perKm = cls == 'sleeper' ? 21 : cls == 'seat' ? 9 : null
    if (perKm == null) return cb(new Error('no fare'))
    var base = Math.round(distance * perKm) * pax
    cb(null, base + surcharge(base, month, cls))
  }, 0)
}

module.exports = { surcharge: surcharge, legacyQuote: legacyQuote }
