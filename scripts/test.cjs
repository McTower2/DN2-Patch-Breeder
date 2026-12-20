// Run from any path with node scripts/test.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
const env={assert:require('node:assert/strict'),console,presets:JSON.parse(source('factory-presets.json'))};
vm.runInNewContext(['dn2-map.js','genetics.js','profile.js'].map(source).join('\n')+'\n('+test.toString()+')()',env);
function test(){
  for(const key of Object.keys(DN2_MAP.synthMachines)){
    const defs=getActiveParameterDefs(key), base=createBasePatchValues(defs);
    const opts={seed:203,explore:true,shape:resolveShape('Snare',key),xyEnv:{x:0,y:1},lockFlags:{lockAmp:true,manualLockedIds:new Set([defs[0].id])}};
    const first=generateCloud16(base,defs,opts);
    assert.deepEqual(first,generateCloud16(base,defs,opts));
    assert.equal(first.length,16);
    for(const child of generateCloud16(base,defs,{...opts,mutationAmount:0})){
      assert.deepEqual(child,base);assert.notEqual(child,base);
    }
    for(const child of first) for(const p of defs){
      const v=child[p.id];assert(Number.isInteger(v)&&v>=p.ccMin&&v<=p.ccMax,key+' '+p.id+' '+v);
      if(p.group==='amp'||p===defs[0])assert.equal(v,base[p.id]);
    }
    const a={...base,cc_86:20,cc_18:3},b={...base,cc_86:100,cc_18:7};
    const hybrid=breed([a,b],defs,{weights:[3,1]});
    assert.equal(hybrid.cc_86,40);assert([3,7].includes(hybrid.cc_18));
    assert.equal(breed([a,b],defs,{donors:{amp:1}}).cc_86,100);
    assert.deepEqual(breed([a,b],defs,{weights:[0,1],mode:'Crossover'}),b);
    for(const name of Object.keys(shapes)){
      const opt={shape:resolveShape(name,key),seed:99,mutationAmount:1,guidance:1};
      const cloud=generateCloud16(base,defs,opt);
      for(const child of cloud){
        if(opt.shape.perc)assert(child.cc_87===0&&child.cc_86>0&&child.cc_88>0);
        for(const p of defs)assert.equal(quantize(child[p.id],p),child[p.id]);
      }
    }
  }
  for(const i of [1,5]){
    const p=presets[i],defs=getActiveParameterDefs(p.machine);
    const base={...createBasePatchValues(defs),...p.values};
    for(const name of ['Free',i===1?'Kick':'Snare']){
      const rng=seeded(42),shape=resolveShape(name,p.machine);
      const cloud=Array.from({length:250},()=>generateCloud16(base,defs,{...p,shape,rng})).flat();
      console.log(p.name,name,'zero D/S/R (%)',[86,87,88].map(n=>cloud.filter(c=>c['cc_'+n]===0).length/40));
    }
  }
  console.log('Engine tests passed');
}
