// Series styles in spectral order. Keep indices stable when filtering.
export const styles = [
  // DE, EN, light, dark, dash array, marker path (centred at 0,0)
  ['Rot','Red','#b21f38','#ff8087','', 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
  ['Zinnober','Vermilion','#d44712','#f1653b','10 4','M-5-5H5V5H-5Z'],
  ['Orange','Orange','#aa4f00','#ffb54d','2 4','M0-6L6 5H-6Z'],
  ['Goldgelb','Gold','#a88100','#ffe268','12 4 2 4','M0-7L6 0 0 7-6 0Z'],
  ['Gelbgrün','Lime','#537100','#a7d743','5 4','M-6-5H6L0 6Z'],
  ['Grün','Green','#008b40','#4bea92','14 4 2 4 2 4','M-2-6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z'],
  ['Türkis','Teal','#006761','#31bbad','16 5','M0-7L2-2 7-2 3 1 4 6 0 3-4 6-3 1-7-2-2-2Z'],
  ['Cyan','Cyan','#0086a4','#67ddff','6 3 2 3','M-6-3L-3-6 0-3 3-6 6-3 3 0 6 3 3 6 0 3-3 6-6 3-3 0Z'],
  ['Blau','Blue','#1550b4','#659eff','3 3','M-6 0L-3-5H3L6 0 3 5H-3Z'],
  ['Indigo','Indigo','#6152ce','#aaa1ff','12 3 5 3','M-5-6L6 0-5 6Z'],
  ['Violett','Violet','#742595','#c087f9','8 3 2 3 2 3','M0-6L6-2 4 5H-4L-6-2Z'],
  ['Magenta','Magenta','#c02680','#ff97cf','18 3 4 3','M5-6L-6 0 5 6Z']
];

export function seriesStyle(index,dark){
  const i=index%styles.length;
  const [,,light,night,dash,path]=styles[i];
  return {color:dark?night:light,dash,path,angle:[45,-45,90,0][i%4],pitch:5+i%3*2};
}

// Spread shorter series lists across the full spectrum before filtering.
export function spectrumStyle(index,count,dark){
  // Nine categories can retain each main hue without adjacent reds or blues.
  if(count===9)return seriesStyle([0,2,3,4,5,6,8,10,11][index],dark);
  const slot=count>1&&count<styles.length
    ?Math.round(index*(styles.length-1)/(count-1)):index;
  return seriesStyle(slot,dark);
}
