/* Bikram Sambat lookup table. Month lengths are never calculated.
   2075-2083 checked against published tables; 2084-2085 are provisional. */
(function (g) {
  const DATA = {
    2075:[31,31,32,31,31,31,30,29,30,29,30,30], 2076:[31,32,31,32,31,30,30,30,29,29,30,30],
    2077:[31,32,31,32,31,30,30,30,29,30,29,31], 2078:[31,31,31,32,31,31,30,29,30,29,30,30],
    2079:[31,31,32,31,31,31,30,29,30,29,30,30], 2080:[31,32,31,32,31,30,30,30,29,29,30,30],
    2081:[31,32,31,32,31,30,30,30,29,30,29,31], 2082:[31,31,32,31,31,31,30,29,30,29,30,30],
    2083:[31,31,32,31,31,31,30,29,30,29,30,30], 2084:[31,31,32,31,31,30,30,30,29,30,30,30],
    2085:[31,32,31,32,30,31,30,30,29,30,30,30]
  };
  const FIRST = 2075, LAST = 2085, PROVISIONAL = 2084;
  const EPOCH = Date.UTC(2018, 3, 14); /* 1 Baisakh 2075 */
  const DAY = 86400000;
  const MONTHS = ['Baisakh','Jestha','Asar','Shrawan','Bhadra','Ashwin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'];
  const MONTHS_NE = ['वैशाख','जेठ','असार','साउन','भदौ','असोज','कात्तिक','मंसिर','पुस','माघ','फागुन','चैत'];
  function toBS(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    let n = Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY);
    if (n < 0) return null;
    for (let by = FIRST; by <= LAST; by++)
      for (let bm = 0; bm < 12; bm++) {
        const len = DATA[by][bm];
        if (n < len) return { y: by, m: bm + 1, d: n + 1 };
        n -= len;
      }
    return null;
  }
  function toAD(by, bm, bd) {
    if (!DATA[by] || bm < 1 || bm > 12 || bd < 1 || bd > DATA[by][bm - 1]) return null;
    let n = bd - 1;
    for (let y = FIRST; y < by; y++) n += DATA[y].reduce((a, b) => a + b, 0);
    for (let m = 0; m < bm - 1; m++) n += DATA[by][m];
    return new Date(EPOCH + n * DAY).toISOString().slice(0, 10);
  }
  g.BS = { toBS, toAD, MONTHS, MONTHS_NE, FIRST, LAST, PROVISIONAL, monthDays: (y, m) => DATA[y] && DATA[y][m - 1] };
  if (typeof module !== 'undefined') module.exports = g.BS;
})(typeof window !== 'undefined' ? window : globalThis);
