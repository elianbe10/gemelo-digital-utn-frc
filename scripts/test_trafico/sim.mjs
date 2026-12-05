// Arnés headless: corre el motor de tráfico sin navegador y audita choques, cordones y orientaciones.
// Uso (desde la raíz del repo):  cd scripts/test_trafico && node --import ./register.mjs sim.mjs [filtro|all] [semilla]
// Reemplaza three.js por un stub, corre 15 escenarios (2-2 / 3-1 / 1-3, horas pico, +4 autos, cambios en vivo)
// y reporta choques OBB, autos que pisan los cordones centrales, contramano en M. López, carriles de garita
// usados contra la orientación y autos trabados más de 45 s. Sale con código 1 si algo falla.
const REPO = new URL('../../', import.meta.url).pathname;
globalThis.document = { createElement: () => new Proxy({}, { get: (t,k)=> k==='getContext' ? () => new Proxy({}, {get:(t2,k2)=> (k2 in t2? t2[k2] : (()=>({width:0}))), set:()=>true}) : (t[k] ?? 0), set:(t,k,v)=>{t[k]=v;return true;} }) };
const { uvAMundo, ROTONDA_CRUZ_ROJA_ML } = await import(`${REPO}/core/js/entorno.js`);
const { crearMotorTraficoGTA } = await import(`${REPO}/modulos/estacionamiento/trafico_gta.js`);

// Inversa de uvAMundo
const EXU=-0.5710,EXV=0.8209,EZU=-0.8209,EZV=-0.5710,PX=21.125;
function mundoAUV(x,z){ const a=(x+13.79)*PX, b=(z+8.66)*PX; const det=EXU*EZV-EXV*EZU; return {u:882+(a*EZV-b*EXV)/det, v:1179+(EXU*b-EZU*a)/det}; }

// SAT exacto (sin márgenes) con caja real
const HL=2.48-0.25, HW=1.04-0.12; // caja algo menor que la protegida: chapa real
function overlap(a,b){
  const dx=b.wx-a.wx, dz=b.wz-a.wz; if (dx*dx+dz*dz>36) return false;
  const sa=Math.sin(a.heading),ca=Math.cos(a.heading),sb=Math.sin(b.heading),cb=Math.cos(b.heading);
  for (const [ux,uz] of [[sa,ca],[ca,-sa],[sb,cb],[cb,-sb]]) {
    const d=Math.abs(dx*ux+dz*uz);
    const rA=HL*Math.abs(sa*ux+ca*uz)+HW*Math.abs(ca*ux-sa*uz);
    const rB=HL*Math.abs(sb*ux+cb*uz)+HW*Math.abs(cb*ux-sb*uz);
    if (d>=rA+rB) return false;
  }
  return true;
}

const ESC = process.argv[2] || 'all';
const SEED = +(process.argv[3]||1);
let seed=SEED; Math.random=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };

function correr({ ori, accion, cambiarA, segundos=240 }) {
  seed=SEED;
  let orient = ori;
  const motor = crearMotorTraficoGTA({ scene:{add(){}}, uvAMundo, rotondaCfg: ROTONDA_CRUZ_ROJA_ML, getOrientacion:()=>orient });
  if (accion==='pico_in') motor.lanzarHoraPico('in');
  if (accion==='pico_out') motor.lanzarHoraPico('out');
  const dt=1/60; const res={ choques:new Map(), cordonML:new Map(), cordonCR:new Map(), contramano:new Map(), orient:new Map(), trabados:new Map(), maxAgentes:0, salidas:0 };
  const add=(m,k,t)=>{ if(!m.has(k)) m.set(k,{n:0,t0:t}); m.get(k).n++; };
  for (let i=0;i<segundos/dt;i++){
    const t=i*dt;
    if (cambiarA && Math.abs(t-cambiarA.t)<dt/2){ orient=cambiarA.ori; motor.reevaluarOrientacionEnVivo(orient); }
    if (accion==='batch' && i%(20*60)===0) motor.inyectarBatch(4);
    motor.update(dt);
    const A=motor.agents; res.maxAgentes=Math.max(res.maxAgentes,A.length);
    for (let p=0;p<A.length;p++) for (let q=p+1;q<A.length;q++) if (overlap(A[p],A[q])) {
      const k=[A[p].edge.id,A[q].edge.id].sort().join(' x '); add(res.choques,k,t);
    }
    for (const a of A){
      const fx=Math.sin(a.heading);
      // Cordón central ML: x en [-113, 179.3], z=21.40 ±0.17
      if (a.wx>-113 && a.wx<179.3 && Math.abs(a.wz-21.4) < 0.17+HW*0.9) add(res.cordonML,a.edge.id,t);
      // Contramano ML: lado norte (z<21.4) debe ir a -x, lado sur a +x
      if (a.wx>-110 && a.wx<176 && a.wz>16.4 && a.wz<26.4 && Math.abs(fx)>0.7){
        if (a.wz<21.4 && fx>0) add(res.contramano,'ML_norte:'+a.edge.id,t);
        if (a.wz>21.4 && fx<0) add(res.contramano,'ML_sur:'+a.edge.id,t);
      }
      const {u,v}=mundoAUV(a.wx,a.wz);
      const enTramo=(u>-3220&&u<-2325)||(u>-1885&&u<4520);
      if (enTramo && Math.abs(v-4360) < 8+HW*PX*0.9) add(res.cordonCR,a.edge.id,t);
      // Orientación: quién pisa carriles de garita
      const id=a.edge.id;
      const malIn = (id==='ml2_in_from_rot' && orient!=='3-1') || (id==='ml1_in_from_rot' && orient==='1-3');
      const malOut = (id==='ml1_out_approach' && orient!=='1-3') || (id==='ml2_out_approach' && orient==='3-1');
      if (malIn||malOut) add(res.orient,`${orient}:${id}`,t);
      if (a.waitTime>45) add(res.trabados,id,t);
    }
  }
  return res;
}
const fmt=m=>[...m].sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`    ${k}: ${v.n} frames (desde t=${v.t0.toFixed(1)}s)`).join('\n')||'    —';
const escenarios = [
  ...['2-2','3-1','1-3'].flatMap(o=>[
    {nombre:`${o} fondo`, ori:o},
    {nombre:`${o} pico ingreso`, ori:o, accion:'pico_in'},
    {nombre:`${o} pico egreso`, ori:o, accion:'pico_out'},
    {nombre:`${o} +4 autos c/20s`, ori:o, accion:'batch'},
  ]),
  {nombre:'2-2 -> 3-1 en vivo (pico in)', ori:'2-2', accion:'pico_in', cambiarA:{t:30, ori:'3-1'}},
  {nombre:'3-1 -> 1-3 en vivo (pico in)', ori:'3-1', accion:'pico_in', cambiarA:{t:30, ori:'1-3'}},
  {nombre:'1-3 -> 2-2 en vivo (pico out)', ori:'1-3', accion:'pico_out', cambiarA:{t:30, ori:'2-2'}},
];
let total=0;
for (const e of escenarios){
  if (ESC!=='all' && !e.nombre.includes(ESC)) continue;
  const r=correr(e);
  const n=[r.choques,r.cordonML,r.cordonCR,r.contramano,r.orient,r.trabados].reduce((s,m)=>s+m.size,0); total+=n;
  console.log(`\n== ${e.nombre} (seed ${SEED}) maxAgentes=${r.maxAgentes} ${n?'❌':'✅'}`);
  if (n){
    console.log('  Choques OBB:\n'+fmt(r.choques));
    console.log('  Pisa cordón ML:\n'+fmt(r.cordonML));
    console.log('  Pisa cordón CR:\n'+fmt(r.cordonCR));
    console.log('  Contramano ML:\n'+fmt(r.contramano));
    console.log('  Violación orientación:\n'+fmt(r.orient));
    console.log('  Trabados >45s:\n'+fmt(r.trabados));
  }
}
process.exitCode = total?1:0;
