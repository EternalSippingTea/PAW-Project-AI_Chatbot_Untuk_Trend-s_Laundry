// Escape karakter khusus pola LIKE/ILIKE PostgreSQL: % (banyak karakter),
// _ (satu karakter), dan \ (karakter escape). Tanpa ini, kata kunci "%"
// akan cocok dengan semua baris.
function escapeLikePattern(value) {
    return value.replace(/[\\%_]/g, character => `\\${character}`);
}

module.exports = { escapeLikePattern };
