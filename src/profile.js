// Device-specific semantics. Raw transport and ranges remain in dn2-map.js.
const DN2Profile = {
  envelopes: {AMP:[84,86,87,88], FLTR:[20,21,22,23]},
  describe(p) {
    const n=p.name.toLowerCase(), group=p.group;
    const discrete=p.ccMax<=7 || /waveform|destination|algorithm|noise type|drum transient|routing|multiplier|wave table/.test(n)
      || (group==='filter' && p.cc===18) || (/ratio/.test(n)&&!n.includes('offset'));
    const neutral=/pan$|offset|env\. depth|(^| )tune$/.test(n) ? p.default :
      group==='lfo' && /speed|depth|fade/.test(n) ? 64 : null;
    const family=group==='lfo'?'LFO'+getLfoNumber(p):group;
    return {discrete,neutral,family,
      pitch:/tune|ratio|octave|lin offset|key tracking/.test(n),
      envelope:/attack|hold|decay|sustain|release|env\./.test(n),
      rhythm:/speed|multiplier|trig|delay time|sweep time/.test(n),
      timbre:group==='synth'||group==='filter'};
  },
  target(p, shape, t, e, length) {
    const n=p.name.toLowerCase(), x=t.x*2-1, y=t.y*2-1, z=e.y*2-1;
    const base=shape?.targets?.[p.id];
    let shift=0;
    if (/frequency|noise base|harmonics|noise filt base/.test(n)) shift+=x*35;
    if (/noise level/.test(n)) shift+=x*42;
    if (/body level/.test(n)) shift-=x*32;
    if (/feedback|overdrive$|wave fold|transient level|bit reduction/.test(n)) shift+=y*31;
    if (/decay|release|hold/.test(n)) shift+=length*(shape?.perc?12:34);
    if (/send|animation|drift/.test(n)) shift+=z*24;
    if (p.group==='lfo' && /depth/.test(n)) shift+=z*14;
    return {base,shift};
  }
};

// Fields: name, attack, hold, decay, sustain, release, cutoff, noise, body, transient, sweep.
const shapes = Object.create(null);
for(const [name,a,h,d,s,r,f,n,b,tr,sw] of [
  ['Kick',0,2,35,0,21,83,4,112,65,56],
  ['Snare',0,3,28,0,18,106,94,68,95,16],
  ['Tom',1,3,46,0,28,94,10,110,45,25],
  ['Hi-Hat',0,1,16,0,10,122,110,12,76,0],
  ['Cymbal',1,2,71,0,54,118,104,25,57,0],
  ['Bass',3,127,45,82,21,58,4,108,18,0],
  ['Pluck',1,3,32,0,24,90,8,90,68,8],
  ['Lead',6,127,50,98,35,105,6,104,28,0],
  ['Pad',58,127,82,101,85,80,16,85,6,0],
  ['Texture',35,127,68,79,76,97,68,64,15,12]
]){
  const common={cc_84:a,cc_85:h,cc_86:d,cc_87:s,cc_88:r,cc_16:f};
  shapes[name]={perc:s===0,common,fm_drum:{cc_77:n,cc_59:b,cc_73:tr,cc_42:sw,cc_57:d,cc_71:r},
    wavetone:{cc_59:n,cc_58:r,cc_43:b,cc_47:b*.65}};
}
function resolveShape(name,machine){
  const shape=shapes[name];
  return shape && {perc:shape.perc,targets:{...shape.common,...shape[machine]}};
}
