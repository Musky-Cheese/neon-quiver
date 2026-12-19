// Check Three's emitted main functions after shader warm-up. A shared TSL
// expression can be assigned in just one material branch and read as zero
// in a sibling. Verify the generated numeric temporaries on every path.
// The input is Three's structured WGSL / GLSL, one statement per line.
// This deliberately skips helper functions and their separate local names.
const assert=require('node:assert/strict');
function check(src){
 const lines=src.split('\n'),issues=new Map(),stack=[],written=new Map();
 let live=new Set(),inMain=false;
 function merge(a,b){return new Set([...a].filter(t=>b.has(t)))}
 for(let i=0;i<lines.length;i++){
   const line=lines[i].trim().replace(/\/\/.*$/,'');
   if(!line)continue;
   if(/^(fn|void) main\b/.test(line)){inMain=true;continue}
   if(!inMain)continue;
   if(line.startsWith('}')){
     const scope=stack.pop();if(!scope)continue;
     if(line.includes('else')){
        scope.left=live;live=new Set(scope.pre);stack.push(scope);
     }else live=scope.left?merge(live,scope.left):scope.pre;
     continue;
   }
   if(/^(var|let|float|bool|int|vec\d)\s+nodeVar/.test(line)&&!line.includes('='))continue;
   const lhs=line.match(/^(nodeVar\d+)(?:\.[xyzwrgba]+)?\s*=\s*(?!=)/);
   const reads=lhs?line.slice(lhs[0].length):line;
   for(const [t] of reads.matchAll(/\bnodeVar\d+\b/g)){
      if(!live.has(t)&&!issues.has(t))issues.set(t,{id:t,at:i+1,use:line.slice(0,121),set:written.get(t)});
   }
   if(lhs){live.add(lhs[1]);written.set(lhs[1],{line:i+1,expr:line.slice(0,121)})}
   if(line.endsWith('{'))stack.push({pre:new Set(live)});
 }
 return [...issues.values()];
}

function verify(programs){
  const failures=[],report={};
  for(const type of ['fragment','vertex']){
    const shaders=programs[type];
    assert.ok(shaders.length>10&&shaders.some(s=>s.includes('nodeVar')&&/(?:fn|void) main\b/.test(s)),'Missing '+type+' code');
    for(const src of shaders)for(const issue of check(src)){
      failures.push({type,length:src.length,...issue});
    }
    report[type]=shaders.length;
  }
  console.log(report,'unassigned reads',failures.length);
  assert.equal(failures.length,0,JSON.stringify(failures.slice(0,5)));
  return report;
}
const both='fn main() {\n if ( input ) {\n nodeVar1 = 0.8;\n } else {\n nodeVar1 = 0.7;\n }\n color = nodeVar1;\n}';
assert.equal(check(both).length,0);
assert.equal(check(both.replace('nodeVar1 = 0.7;','')).length,1);
if(require.main===module)verify(JSON.parse(require('node:fs').readFileSync(process.argv[2])));
module.exports=async(p,save)=>{
  const programs=await p.evaluate(()=>Object.fromEntries(['vertex','fragment'].map(k=>[k,[...NQ.renderer._pipelines.programs[k].keys()]])));
  save('shader-flow',verify(programs));
};
