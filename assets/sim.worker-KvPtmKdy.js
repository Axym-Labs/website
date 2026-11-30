var Me=Object.defineProperty;var qe=(X,k,rt)=>k in X?Me(X,k,{enumerable:!0,configurable:!0,writable:!0,value:rt}):X[k]=rt;var w=(X,k,rt)=>qe(X,typeof k!="symbol"?k+"":k,rt);(function(){"use strict";const dt=c=>Math.ceil(c/.016-1e-9),W=c=>Math.round(c/.004);async function nt(c){const t=await fetch(c);if(!t.ok)throw new Error(`Failed to load ${c} (${t.status})`);if(c.endsWith(".gz")){const e=t.body.pipeThrough(new DecompressionStream("gzip"));return new Response(e).arrayBuffer()}return t.arrayBuffer()}async function Nt(c){const t=await fetch(`${c}/runtime.json`);if(!t.ok)throw new Error(`Failed to load runtime (${t.status})`);const e=await t.json(),r=f=>`${c}/${e.files[f].path}`,[s,i,a,n]=await Promise.all([nt(r("row_ptr")),nt(r("col")),nt(r("weight_index")),nt(r("weight_table"))]),o=new Uint16Array(a),l=new Float32Array(n),u=new Float32Array(o.length);for(let f=0;f<o.length;f++)u[f]=l[o[f]];return{nodes:e.nodes,edges:e.edges,inputCells:e.input_cells,columns:e.columns,recordIndex:Int32Array.from(e.record_index),latticeX:Float64Array.from(e.lattice_x),latticeY:Float64Array.from(e.lattice_y),stimulus:e.stimulus,protocol:e.image_protocol,model:e.model,rowPtr:new Int32Array(s),col:new Int32Array(i),weight:u}}function mt(c){const t=Math.imul(c>>>0,747796405)+2891336453>>>0,e=(t>>>28)+4>>>0,r=Math.imul((t>>>e^t)>>>0,277803737)>>>0;return(r>>>22^r)>>>0}function Yt(c,t){const e=mt(t*2^mt(c)),r=mt(t*2+1^mt(c+2654435769)),s=(e+1)/4294967297,i=r/4294967296;return Math.fround(Math.sqrt(-2*Math.log(s))*Math.cos(2*Math.PI*i))}const bt=0,z=2048,K=5120,wt=8192,St=8256,At=8320,vt=8384,Tt=8416,_t=8448,G=8480,N=8576,it=8672,at=8736,Mt=8740;function Dt(c){const t=new Float32Array(Mt),e=c.model;e.Wf.forEach((s,i)=>s.forEach((a,n)=>t[bt+n*32+i]=a)),e.Wih.forEach((s,i)=>s.forEach((a,n)=>t[z+i*32+n]=a)),e.Whh.forEach((s,i)=>s.forEach((a,n)=>t[K+i*32+n]=a)),t.set(e.keep,wt),t.set(e.Fe,St),t.set(e.Fi,At),t.set(e.De,vt),t.set(e.Di,Tt),t.set(e.shift,_t),t.set(e.bih,G),t.set(e.bhh,N),t.set(e.wv,it),t[at]=e.bv[0];let r=0;for(const s of e.wv)r+=Math.fround(s);return t[at+1]=r,t}function ot(c){const t=Float64Array.from(c).sort();return t[Math.floor((t.length-1)/2)]}function qt(c,t,e){const{dims:r,features:s,mean:i,scale:a,components:n}=c,o=new Float32Array(e*r),l=new Float32Array(s);for(let u=0;u<e;u++){const f=u*s;for(let h=0;h<s;h++)l[h]=(t[f+h]-i[h])/a[h];for(let h=0;h<r;h++){let d=0;const p=h*s;for(let m=0;m<s;m++)d+=l[m]*n[p+m];o[u*r+h]=d}}return o}function Vt(c,t,e){const{dims:r,densityReference:s,densityCount:i,densityNeighbors:a}=c,n=new Float64Array(a).fill(1/0);for(let o=0;o<i;o++){let l=0;const u=o*r;for(let f=0;f<r;f++){const h=t[e+f]-s[u+f];if(l+=h*h,l>=n[a-1])break}if(l<n[a-1]){let f=a-1;for(;f>0&&n[f-1]>l;)n[f]=n[f-1],f--;n[f]=l}}return Math.sqrt(n[a-1])}function Xt(c,t){const e=c.densitySortedRadius;let r=0,s=e.length;for(;r<s;){const i=r+s>>1;e[i]<=t?r=i+1:s=i}return 100*(e.length-r)/e.length}function Bt(c,t){const e=c+(-(c+1)%4+4)%4,r=[];for(let s=e;s<t;s+=4)r.push(s);return r}function Ht(c,t,e,r){const s=Bt(e,r);let i=0;for(let a=1;a<s.length;a++){let n=0;for(let o=0;o<t;o++){const l=c[s[a]*t+o]-c[s[a-1]*t+o];n+=l*l}i+=Math.sqrt(n)}return i/(s.length-1)/.016}function Lt(c,t,e,r,s,i,a){let n=1/0;for(let o=r;o<s;o++){let l=0;for(let u=0;u<a;u++){const f=c[t*i+u]-e[o*i+u];l+=f*f}l<n&&(n=l)}return Math.sqrt(n)}function Zt(c,t,e,r=100){let s=new Float64Array(e).fill(1/Math.sqrt(e));const i=new Float64Array(t);for(let n=0;n<r;n++){for(let u=0;u<t;u++){let f=0;const h=u*e;for(let d=0;d<e;d++)f+=c[h+d]*s[d];i[u]=f}const o=new Float64Array(e);for(let u=0;u<t;u++){const f=u*e,h=i[u];for(let d=0;d<e;d++)o[d]+=c[f+d]*h}let l=0;for(let u=0;u<e;u++)l+=o[u]*o[u];l=Math.max(Math.sqrt(l),1e-30);for(let u=0;u<e;u++)o[u]/=l;s=o}const a=new Float64Array(t);for(let n=0;n<t;n++){let o=0;const l=n*e;for(let u=0;u<e;u++)o+=c[l+u]*s[u];a[n]=o}return a}function Ft(c){const t=c.length;let e=0,r=0,s=0,i=0;for(let m=0;m<t;m++)e+=m,r+=c[m],s+=m*m,i+=m*c[m];const a=(t*i-e*r)/(t*s-e*e),n=(r-a*e)/t,o=new Float64Array(t);let l=0;for(let m=0;m<t;m++)o[m]=c[m]-(a*m+n),l+=o[m];l/=t;let u=0;for(let m=0;m<t;m++)u+=(o[m]-l)**2;const f=Math.floor(t/2)+1,h=new Float64Array(f);for(let m=1;m<f;m++){let b=0,A=0;for(let v=0;v<t;v++){const x=-2*Math.PI*m*v/t;b+=o[v]*Math.cos(x),A+=o[v]*Math.sin(x)}h[m]=b*b+A*A}let d=0,p=0;for(let m=0;m<f;m++)p+=h[m],h[m]>h[d]&&(d=m);return{peakHz:d/(t*.004),peakPowerFraction:h[d]/p,amplitude:Math.sqrt(u/t)}}function Jt(c,t,e,r,s,i,a){const n=s.features,o=s.dims,l=qt(s,c,t),u=qt(s,e,r),[f,h]=i.speed_seconds.map(W),d=Ht(l,o,f,Math.min(h,t)),p=Bt(0,t),m=p.map((y,S)=>(a&&S%16===0&&a(S/p.length),Xt(s,Vt(s,l,y*o)))),b=m.reduce((y,S)=>y+S,0)/m.length,[A,v]=i.descriptor_seconds.map(W),x=new Float32Array(o);for(let y=A;y<v;y++)for(let S=0;S<o;S++)x[S]+=l[y*o+S];for(let y=0;y<o;y++)x[y]/=v-A;const T=i.orbit,[M,E]=T.reference_orbit_seconds.map(W),Q=T.approach_pca_components,[Y,tt]=T.transition_seconds.map(W),[q,D]=T.post_transition_seconds.map(W),H=[];for(let y=r+Y;y<r+tt;y++)H.push(Lt(u,y,l,M,E,o,Q));const $=[];for(let y=q;y<D;y++)$.push(Lt(l,y,l,M,E,o,Q));const B=ot(H)/Math.max(ot($),1e-12),[L,g]=T.oscillation_seconds.map(W),C=g-L,U=new Float64Array(C*n);for(let y=0;y<n;y++){let S=0;for(let P=L;P<g;P++)S+=c[P*n+y];S/=C;let Kt=0;for(let P=L;P<g;P++)Kt+=(c[P*n+y]-S)**2;const Gt=Math.sqrt(Kt/C);if(Gt>1e-8)for(let P=L;P<g;P++)U[(P-L)*n+y]=(c[P*n+y]-S)/Gt}const V=Zt(U,C,n),F=Math.ceil(C/2),ut=Ft(V.slice(0,F)),et=Ft(V.slice(F)),pt=Math.abs(ut.peakHz-et.peakHz),gt=Math.min(ut.peakPowerFraction,et.peakPowerFraction),lt=et.amplitude/Math.max(ut.amplitude,1e-30),[It,Pt]=T.amplitude_ratio,yt=B>=T.minimum_orbit_approach_ratio&&pt<=T.maximum_peak_frequency_drift_hz&&gt>=T.minimum_peak_power_fraction&&lt>=It&&lt<=Pt,ft=new Float64Array(o);for(let y=M;y<E;y++)for(let S=0;S<o;S++)ft[S]+=l[y*o+S];for(let y=0;y<o;y++)ft[y]/=E-M;let ht=0;for(let y=M;y<E;y++)for(let S=0;S<o;S++)ht+=(l[y*o+S]-ft[S])**2;const st=Math.sqrt(ht/(E-M)),I=Ht(l,o,M,E),Ut=p.map((y,S)=>[y,m[S]]).filter(([y])=>y>=M&&y<E),_e=Ut.reduce((y,[,S])=>y+S,0)/Ut.length,zt=new Float32Array(p.length*o);return p.forEach((y,S)=>zt.set(l.subarray(y*o,(y+1)*o),S*o)),{latentSpeed:d,pathDensityPercentile:b,descriptor:x,approachRatio:B,peakFrequencyDriftHz:pt,minPeakPowerFraction:gt,amplitudeRatio:lt,orbitFrequencyHz:et.peakHz,stableOrbit:yt,orbitRadius:st,orbitSpeed:I,orbitDensityPercentile:_e,path:zt}}class Qt{constructor(t,e,r,s,i,a){w(this,"scale");w(this,"weight");w(this,"count");w(this,"orbit");w(this,"distances",[]);this.R=s,this.branches=a;const n=r-e;this.scale=new Float64Array(s),this.weight=new Float64Array(s);let o=0;for(let l=0;l<s;l++){let u=0;for(let p=e;p<r;p++)u+=t[p*s+l];u/=n;let f=0;for(let p=e;p<r;p++)f+=(t[p*s+l]-u)**2;const h=Math.sqrt(f/n),d=h>i;this.scale[l]=d?h:1,this.weight[l]=d?1:0,o+=d?1:0}this.count=Math.max(o,1),this.orbit=new Float64Array(n*s);for(let l=e;l<r;l++)for(let u=0;u<s;u++)this.orbit[(l-e)*s+u]=t[l*s+u]/this.scale[u]*this.weight[u];for(let l=0;l<a;l++)this.distances.push([])}measure(t){const{R:e}=this,r=this.orbit.length/e,s=new Float64Array(e);for(let i=0;i<this.branches;i++){for(let n=0;n<e;n++)s[n]=t[i*e+n]/this.scale[n]*this.weight[n];let a=1/0;for(let n=0;n<r;n++){let o=0;const l=n*e;for(let u=0;u<e;u++){const f=s[u]-this.orbit[l+u];if(o+=f*f,o>=a)break}o<a&&(a=o)}this.distances[i].push(Math.sqrt(a)/Math.sqrt(this.count))}}result(t,e){const r=this.distances[0],s=Math.round(t/.016),i=[],a=[];for(let n=1;n<this.branches;n++){const o=this.distances[n],l=Math.max(o[0],1e-12),u=o.map((f,h)=>(f-r[h])/l);i.push(u.reduce((f,h)=>f+Math.max(h,0),0)*.016),a.push(ot(u.slice(-s)))}return{returnTime:ot(i),returnRatio:ot(a),returnedSeeds:a.filter(n=>n<e).length,returnTimes:i,excessCurves:this.distances.slice(1).map(n=>n.map((o,l)=>(o-r[l])/Math.max(n[0],1e-12)))}}}function te(c,t){const e=t.shape.reduce((r,s)=>r*s,1);switch(t.dtype){case"float32":return new Float32Array(c.slice(t.offset,t.offset+e*4));case"float16":{const r=new Uint16Array(c.slice(t.offset,t.offset+e*2));return Float32Array.from(r,ee)}case"int8":return new Int8Array(c.slice(t.offset,t.offset+e));case"uint8":return new Uint8Array(c.slice(t.offset,t.offset+e));case"uint16":return new Uint16Array(c.slice(t.offset,t.offset+e*2));case"int32":return new Int32Array(c.slice(t.offset,t.offset+e*4));default:throw new Error(`Unsupported dtype ${t.dtype}`)}}function ee(c){const t=c&32768?-1:1,e=c>>10&31,r=c&1023;return e===0?t*2**-14*(r/1024):e===31?r?NaN:t*(1/0):t*2**(e-15)*(1+r/1024)}async function $t(c,t){const[e,r]=await Promise.all([fetch(`${c}/${t}.json`).then(i=>{if(!i.ok)throw new Error(`Failed to load ${c}/${t}.json (${i.status})`);return i.json()}),nt(`${c}/${t}.bin`)]),s={};for(const[i,a]of Object.entries(e))i!=="meta"&&(s[i]=te(r,a));return{arrays:s,meta:e.meta}}function kt(c,t,e){const r=new Float32Array(c.length);for(let s=0;s<c.length;s++)r[s]=c[s]*t[s%e];return r}async function se(c,t){const{arrays:e}=await $t(c,"latent"),r=e.components,s=e.mean,i=r.length/s.length,a=e.density_quant,n=kt(e.density_reference_q,a,i);return{dims:i,features:s.length,mean:s,scale:e.scale,components:r,densityReference:n,densityCount:n.length/i,densitySortedRadius:e.density_sorted_radius,densityNeighbors:t}}function re(c,t,e,r,s,i){const a=t.length/r,n=new Float64Array(i).fill(1/0),o=new Int32Array(i).fill(-1);for(let f=0;f<a;f++){let h=0;const d=f*r;for(let p=0;p<r;p++){const m=c[p]-t[d+p];if(h+=m*m,h>=n[i-1])break}if(h<n[i-1]){let p=i-1;for(;p>0&&n[p-1]>h;)n[p]=n[p-1],o[p]=o[p-1],p--;n[p]=h,o[p]=f}}const l=new Float32Array(s);let u=0;for(let f=0;f<i;f++){const h=1/Math.max(Math.sqrt(n[f]),1e-9);u+=h;for(let d=0;d<s;d++)l[d]+=h*e[o[f]*s+d]}for(let f=0;f<s;f++)l[f]/=u;return{coords:l,neighbors:Array.from(o),distances:Array.from(n,Math.sqrt)}}class ne{constructor(t,e=9){w(this,"kind","cpu");w(this,"maxBatch");w(this,"batch",1);w(this,"free");w(this,"h");w(this,"tr");w(this,"activity");w(this,"next");w(this,"sigmaShift");w(this,"sigmaSum");w(this,"sigmaSquare");w(this,"sigmaCount",0);w(this,"m");w(this,"x",new Float64Array(32));w(this,"nx",new Float64Array(32));w(this,"hv",new Float64Array(32));this.rt=t,this.maxBatch=e,this.free=t.nodes-t.inputCells,this.h=new Float32Array(e*32*this.free),this.tr=new Float32Array(e*64*this.free),this.activity=new Float32Array(e*t.nodes),this.next=new Float32Array(e*t.nodes),this.sigmaShift=new Float32Array(this.free*97),this.sigmaSum=new Float64Array(this.free*97),this.sigmaSquare=new Float64Array(this.free*97),this.m=Dt(t)}reset(t){this.batch=t,this.h.fill(0),this.tr.fill(0),this.activity.fill(0),this.next.fill(0)}async broadcast(t){const{free:e}=this,r=this.rt.nodes;for(let s=1;s<t;s++)this.h.copyWithin(s*32*e,0,32*e),this.tr.copyWithin(s*64*e,0,64*e),this.activity.copyWithin(s*r,0,r);this.batch=t}resetSigma(){this.sigmaCount=0,this.sigmaSum.fill(0),this.sigmaSquare.fill(0)}clamp(t){const{nodes:e,inputCells:r,columns:s}=this.rt,i=t.length===s;for(let a=0;a<this.batch;a++){const n=i?0:a*s;for(let o=0;o<r;o++){const l=t[n+o%s];this.activity[a*e+o]=l,this.next[a*e+o]=l}}}stepMs(){const{nodes:t,inputCells:e,rowPtr:r,col:s,weight:i}=this.rt,{free:a,m:n,x:o,nx:l,hv:u}=this;for(let h=0;h<this.batch;h++){const d=h*t,p=h*32*a,m=h*64*a;for(let b=0;b<a;b++){const A=e+b;let v=0;for(let g=r[A];g<r[A+1];g++)v+=i[g]*this.activity[d+s[g]];v=Math.fround(v);const x=Math.max(v,0),T=Math.max(-v,0);o.fill(0);for(let g=0;g<64;g++){const C=m+g*a+b,U=Math.fround(n[wt+g]*this.tr[C]+x*n[St+g]-T*n[At+g]);this.tr[C]=U;const V=bt+g*32;for(let F=0;F<32;F++)o[F]+=n[V+F]*U}let M=0;for(let g=0;g<32;g++)o[g]=o[g]+x*n[vt+g]-T*n[Tt+g]+n[_t+g],M+=o[g];M/=32;let E=0;for(let g=0;g<32;g++)E+=(o[g]-M)**2;E/=32;const Q=1/Math.sqrt(E+1e-5);for(let g=0;g<32;g++)l[g]=(o[g]-M)*Q,u[g]=this.h[p+g*a+b];let Y=0,tt=0,q=0;for(let g=0;g<32;g++){let C=n[G+g]+n[N+g],U=n[G+32+g]+n[N+32+g],V=n[G+2*32+g],F=n[N+2*32+g];const ut=z+g*32,et=z+(32+g)*32,pt=z+(2*32+g)*32,gt=K+g*32,lt=K+(32+g)*32,It=K+(2*32+g)*32;for(let I=0;I<32;I++)C+=n[ut+I]*l[I]+n[gt+I]*u[I],U+=n[et+I]*l[I]+n[lt+I]*u[I],V+=n[pt+I]*l[I],F+=n[It+I]*u[I];const Pt=1/(1+Math.exp(-C)),yt=1/(1+Math.exp(-U)),ft=Math.tanh(V+Pt*F),ht=Math.fround((1-yt)*ft+yt*u[g]);this.h[p+g*a+b]=ht;const st=o[g]+ht-M;Y+=st,tt+=st*st,q+=n[it+g]*st}let D=0,H=0,$=0;for(let g=0;g<32;g++){const C=o[g]-M;D+=C,H+=C*C,$+=n[it+32+g]*C}const B=(Y+D)/64,L=(tt+H)/64-B*B;this.next[d+A]=(q+$-B*n[at+1])/Math.sqrt(L+1e-5)+n[at]}}const f=this.activity;this.activity=this.next,this.next=f}async run(t,e,r){const{recordIndex:s,nodes:i}=this.rt,a=this.batch,n=s.length,o=new Float32Array(e*a*4*n);this.clamp(t);for(let l=0;l<e;l++){for(let f=0;f<16;f++)if(this.stepMs(),f%4===3){const h=Math.floor(f/4);for(let d=0;d<a;d++){const p=((l*a+d)*4+h)*n;for(let m=0;m<n;m++)o[p+m]=this.activity[d*i+s[m]]}}const u=r==null?void 0:r.sigma;if(u){const f=u.offset+l;f>=u.from&&f<u.to&&this.accumulateSigma()}}return o}value(t,e,r){const{free:s}=this;return r<32?this.h[(t*32+r)*s+e]:r<96?this.tr[(t*64+r-32)*s+e]:this.activity[t*this.rt.nodes+this.rt.inputCells+e]}accumulateSigma(){const t=this.sigmaCount===0;for(let e=0;e<this.free;e++)for(let r=0;r<97;r++){const s=e*97+r,i=this.value(0,e,r);t&&(this.sigmaShift[s]=i);const a=i-this.sigmaShift[s];this.sigmaSum[s]+=a,this.sigmaSquare[s]+=a*a}this.sigmaCount++}async perturb(t,e,r){const{free:s}=this,i=this.rt.nodes;for(let a=1;a<this.batch;a++){const n=e[a-1];for(let o=0;o<s;o++)for(let l=0;l<97;l++){const u=o*97+l,f=this.sigmaSum[u]/this.sigmaCount,h=Math.sqrt(Math.max(this.sigmaSquare[u]/this.sigmaCount-f*f,0)),d=t*h*Yt(n,u);l<32?this.h[(a*32+l)*s+o]+=d:l<96?this.tr[(a*64+l-32)*s+o]+=d:this.activity[a*i+this.rt.inputCells+o]+=d}}}async snapshot(){const{free:t}=this;return{h:this.h.slice(0,32*t),tr:this.tr.slice(0,64*t),activity:this.activity.slice(0,this.rt.nodes)}}async restore(t){this.h.set(t.h,0),this.tr.set(t.tr,0),this.activity.set(t.activity,0),this.next.set(t.activity,0),this.batch=1}destroy(){}}const j=64,xt=8,_=c=>c/4,ct=`
struct Dims { batch: u32, nodes: u32, inputs: u32, free: u32, records: u32, columns: u32, slot: u32, pad: u32 };
@group(0) @binding(0) var<uniform> dims: Dims;
`,ie=ct+`
@group(0) @binding(1) var<storage, read> stim: array<f32>;
@group(0) @binding(2) var<storage, read_write> act0: array<f32>;
@group(0) @binding(3) var<storage, read_write> act1: array<f32>;
@compute @workgroup_size(${j})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= dims.batch * dims.inputs) { return; }
  let b = id / dims.inputs;
  let i = id - b * dims.inputs;
  let value = stim[b * dims.columns + i % dims.columns];
  act0[b * dims.nodes + i] = value;
  act1[b * dims.nodes + i] = value;
}`,ae=ct+`
@group(0) @binding(1) var<uniform> m: array<vec4<f32>, ${Mt/4}>;
@group(0) @binding(2) var<storage, read> rowPtr: array<u32>;
@group(0) @binding(3) var<storage, read> col: array<u32>;
@group(0) @binding(4) var<storage, read> weight: array<f32>;
@group(0) @binding(5) var<storage, read> actIn: array<f32>;
@group(0) @binding(6) var<storage, read_write> actOut: array<f32>;
@group(0) @binding(7) var<storage, read_write> h: array<f32>;
@group(0) @binding(8) var<storage, read_write> tr: array<f32>;
var<private> x: array<vec4<f32>, 8>;
var<private> nx: array<vec4<f32>, 8>;
var<private> hv: array<vec4<f32>, 8>;
fn sigmoid(v: f32) -> f32 { return 1.0 / (1.0 + exp(-clamp(v, -80.0, 80.0))); }
// GRU unit u; returns its new state.
fn unit(u: u32, hold: f32) -> f32 {
  let q4 = u / 4u;
  let c4 = u % 4u;
  var gr = m[${_(G)}u + q4][c4] + m[${_(N)}u + q4][c4];
  var gz = m[${_(G+32)}u + q4][c4] + m[${_(N+32)}u + q4][c4];
  var gin = m[${_(G+2*32)}u + q4][c4];
  var ghn = m[${_(N+2*32)}u + q4][c4];
  let ir = ${_(z)}u + u * 8u;
  let iz = ${_(z+32*32)}u + u * 8u;
  let ic = ${_(z+2*32*32)}u + u * 8u;
  let hr = ${_(K)}u + u * 8u;
  let hz = ${_(K+32*32)}u + u * 8u;
  let hc = ${_(K+2*32*32)}u + u * 8u;
  for (var q = 0u; q < 8u; q = q + 1u) {
    gr = gr + dot(m[ir + q], nx[q]) + dot(m[hr + q], hv[q]);
    gz = gz + dot(m[iz + q], nx[q]) + dot(m[hz + q], hv[q]);
    gin = gin + dot(m[ic + q], nx[q]);
    ghn = ghn + dot(m[hc + q], hv[q]);
  }
  let reset = sigmoid(gr);
  let update = sigmoid(gz);
  let cand = tanh(clamp(gin + reset * ghn, -20.0, 20.0));
  return (1.0 - update) * cand + update * hold;
}
@compute @workgroup_size(${j})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  let F = dims.free;
  if (id >= dims.batch * F) { return; }
  let b = id / F;
  let k = id - b * F;
  let cell = dims.inputs + k;
  let abase = b * dims.nodes;
  var s = 0.0;
  let end = rowPtr[cell + 1u];
  for (var e = rowPtr[cell]; e < end; e = e + 1u) { s = s + weight[e] * actIn[abase + col[e]]; }
  let ex = max(s, 0.0);
  let inh = max(-s, 0.0);
  for (var q = 0u; q < 8u; q = q + 1u) { x[q] = vec4<f32>(0.0); }
  let tbase = b * 64u * F + k;
  for (var jj = 0u; jj < 16u; jj = jj + 1u) {
    let i0 = tbase + jj * 4u * F;
    let old = vec4<f32>(tr[i0], tr[i0 + F], tr[i0 + 2u * F], tr[i0 + 3u * F]);
    let t = m[${_(wt)}u + jj] * old + ex * m[${_(St)}u + jj] - inh * m[${_(At)}u + jj];
    tr[i0] = t.x;
    tr[i0 + F] = t.y;
    tr[i0 + 2u * F] = t.z;
    tr[i0 + 3u * F] = t.w;
    let w = ${_(bt)}u + jj * 32u;
    for (var q = 0u; q < 8u; q = q + 1u) {
      x[q] = x[q] + m[w + q] * t.x + m[w + 8u + q] * t.y + m[w + 16u + q] * t.z + m[w + 24u + q] * t.w;
    }
  }
  var mean = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    x[q] = x[q] + ex * m[${_(vt)}u + q] - inh * m[${_(Tt)}u + q] + m[${_(_t)}u + q];
    mean = mean + x[q].x + x[q].y + x[q].z + x[q].w;
  }
  mean = mean / 32.0;
  var variance = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) { let d = x[q] - vec4<f32>(mean); variance = variance + dot(d, d); }
  variance = variance / 32.0;
  let inv = 1.0 / sqrt(variance + 1e-5);
  let hbase = b * 32u * F + k;
  for (var q = 0u; q < 8u; q = q + 1u) {
    nx[q] = (x[q] - vec4<f32>(mean)) * inv;
    let i0 = hbase + q * 4u * F;
    hv[q] = vec4<f32>(h[i0], h[i0 + F], h[i0 + 2u * F], h[i0 + 3u * F]);
  }
  var sy = 0.0;
  var syy = 0.0;
  var swy = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    let xq = x[q];
    let hq = hv[q];
    let n = vec4<f32>(unit(q * 4u, hq.x), unit(q * 4u + 1u, hq.y), unit(q * 4u + 2u, hq.z), unit(q * 4u + 3u, hq.w));
    let i0 = hbase + q * 4u * F;
    h[i0] = n.x;
    h[i0 + F] = n.y;
    h[i0 + 2u * F] = n.z;
    h[i0 + 3u * F] = n.w;
    let yc = xq + n - vec4<f32>(mean);
    sy = sy + yc.x + yc.y + yc.z + yc.w;
    syy = syy + dot(yc, yc);
    swy = swy + dot(m[${_(it)}u + q], yc);
  }
  var sx = 0.0;
  var sxx = 0.0;
  var swx = 0.0;
  for (var q = 0u; q < 8u; q = q + 1u) {
    let d = x[q] - vec4<f32>(mean);
    sx = sx + d.x + d.y + d.z + d.w;
    sxx = sxx + dot(d, d);
    swx = swx + dot(m[${_(it+32)}u + q], d);
  }
  let m2 = (sy + sx) / 64.0;
  let var2 = (syy + sxx) / 64.0 - m2 * m2;
  let misc = m[${_(at)}u];
  actOut[abase + cell] = (swy + swx - m2 * misc.y) / sqrt(var2 + 1e-5) + misc.x;
}`,oe=ct+`
@group(0) @binding(1) var<storage, read> recIndex: array<u32>;
@group(0) @binding(2) var<storage, read> act: array<f32>;
@group(0) @binding(3) var<storage, read_write> rec: array<f32>;
@compute @workgroup_size(${j})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= dims.batch * dims.records) { return; }
  let b = id / dims.records;
  let r = id - b * dims.records;
  rec[(b * 4u + dims.slot) * dims.records + r] = act[b * dims.nodes + recIndex[r]];
}`,Wt=ct+`
@group(0) @binding(1) var<storage, read> act: array<f32>;
@group(0) @binding(2) var<storage, read> h: array<f32>;
@group(0) @binding(3) var<storage, read> tr: array<f32>;
@group(0) @binding(4) var<storage, read_write> shift: array<f32>;
@group(0) @binding(5) var<storage, read_write> total: array<f32>;
@group(0) @binding(6) var<storage, read_write> square: array<f32>;

fn value(k: u32, j: u32) -> f32 {
  if (j < 32u) { return h[j * dims.free + k]; }
  if (j < 96u) { return tr[(j - 32u) * dims.free + k]; }
  return act[dims.inputs + k];
}
@compute @workgroup_size(${j})
fn init(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k = gid.x;
  if (k >= dims.free) { return; }
  for (var j = 0u; j < 97u; j = j + 1u) {
    shift[k * 97u + j] = value(k, j);
    total[k * 97u + j] = 0.0;
    square[k * 97u + j] = 0.0;
  }
}
@compute @workgroup_size(${j})
fn accumulate(@builtin(global_invocation_id) gid: vec3<u32>) {
  let k = gid.x;
  if (k >= dims.free) { return; }
  for (var j = 0u; j < 97u; j = j + 1u) {
    let delta = value(k, j) - shift[k * 97u + j];
    total[k * 97u + j] = total[k * 97u + j] + delta;
    square[k * 97u + j] = square[k * 97u + j] + delta * delta;
  }
}`,ce=`
struct Perturb { batch: u32, nodes: u32, inputs: u32, free: u32, count: f32, amplitude: f32, pad0: u32, pad1: u32, seeds: array<vec4<u32>, 2> };
@group(0) @binding(0) var<uniform> p: Perturb;
@group(0) @binding(1) var<storage, read> total: array<f32>;
@group(0) @binding(2) var<storage, read> square: array<f32>;
@group(0) @binding(3) var<storage, read_write> act: array<f32>;
@group(0) @binding(4) var<storage, read_write> h: array<f32>;
@group(0) @binding(5) var<storage, read_write> tr: array<f32>;
fn pcg(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
fn normal(seed: u32, index: u32) -> f32 {
  let a = pcg((index * 2u) ^ pcg(seed));
  let b = pcg((index * 2u + 1u) ^ pcg(seed + 0x9e3779b9u));
  let u1 = (f32(a) + 1.0) / 4294967297.0;
  let u2 = f32(b) / 4294967296.0;
  return sqrt(-2.0 * log(u1)) * cos(6.283185307179586 * u2);
}
@compute @workgroup_size(${j})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= (p.batch - 1u) * p.free) { return; }
  let copy = 1u + id / p.free;
  let k = id % p.free;
  let seedIndex = copy - 1u;
  let seed = p.seeds[seedIndex / 4u][seedIndex % 4u];
  for (var j = 0u; j < 97u; j = j + 1u) {
    let index = k * 97u + j;
    let mean = total[index] / p.count;
    let sigma = sqrt(max(square[index] / p.count - mean * mean, 0.0));
    let noise = p.amplitude * sigma * normal(seed, index);
    if (j < 32u) {
      let at = (copy * 32u + j) * p.free + k;
      h[at] = h[at] + noise;
    } else if (j < 96u) {
      let at = (copy * 64u + j - 32u) * p.free + k;
      tr[at] = tr[at] + noise;
    } else {
      let at = copy * p.nodes + p.inputs + k;
      act[at] = act[at] + noise;
    }
  }
}`,ue=ct+`
@group(0) @binding(1) var<storage, read_write> act: array<f32>;
@group(0) @binding(2) var<storage, read_write> h: array<f32>;
@group(0) @binding(3) var<storage, read_write> tr: array<f32>;
@compute @workgroup_size(${j})
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let id = gid.x;
  if (id >= (dims.batch - 1u) * dims.nodes) { return; }
  let copy = 1u + id / dims.nodes;
  let node = id % dims.nodes;
  act[copy * dims.nodes + node] = act[node];
  if (node < dims.inputs) { return; }
  let k = node - dims.inputs;
  for (var j = 0u; j < 32u; j = j + 1u) { h[(copy * 32u + j) * dims.free + k] = h[j * dims.free + k]; }
  for (var j = 0u; j < 64u; j = j + 1u) { tr[(copy * 64u + j) * dims.free + k] = tr[j * dims.free + k]; }
}`;async function le(){if(typeof navigator>"u"||!("gpu"in navigator))return null;try{const c=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});return c?await c.requestDevice({requiredLimits:{maxStorageBufferBindingSize:Math.min(c.limits.maxStorageBufferBindingSize,256*1024*1024),maxBufferSize:Math.min(c.limits.maxBufferSize,256*1024*1024),maxStorageBuffersPerShaderStage:Math.min(c.limits.maxStorageBuffersPerShaderStage,8)}}):null}catch{return null}}class Et{constructor(t,e,r){w(this,"kind","webgpu");w(this,"batch",1);w(this,"parity",0);w(this,"sigmaCount",0);w(this,"n");w(this,"free");w(this,"R");w(this,"bufs",{});w(this,"pipelines",{});w(this,"groups",{});w(this,"error",null);this.device=t,this.rt=e,this.maxBatch=r,this.n=e.nodes,this.free=e.nodes-e.inputCells,this.R=e.recordIndex.length}static async create(t,e,r=9){const s=new Et(t,e,r);if(t.addEventListener("uncapturederror",i=>{s.error=i.error.message}),await s.build(),await t.queue.onSubmittedWorkDone(),s.error)throw new Error(`WebGPU setup failed: ${s.error}`);return s}check(){if(this.error)throw new Error(`WebGPU error: ${this.error}`)}buffer(t,e,r,s){const i=this.device.createBuffer({size:Math.ceil(e/4)*4,usage:r,mappedAtCreation:!!s});return s&&(new Uint8Array(i.getMappedRange()).set(new Uint8Array(s.buffer,s.byteOffset,s.byteLength)),i.unmap()),this.bufs[t]=i,i}async build(){const{device:t,rt:e,n:r,R:s,maxBatch:i,free:a}=this,n=GPUBufferUsage.STORAGE,o=GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST,l=GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST;for(let h=0;h<4;h++)this.buffer(`dims${h}`,32,l);this.buffer("perturb",64,l),this.buffer("model",Mt*4,GPUBufferUsage.UNIFORM,Dt(e)),this.buffer("rowPtr",e.rowPtr.byteLength,n,new Uint32Array(e.rowPtr.buffer)),this.buffer("col",e.col.byteLength,n,new Uint32Array(e.col.buffer)),this.buffer("weight",e.weight.byteLength,n,e.weight),this.buffer("recIndex",s*4,n,new Uint32Array(e.recordIndex.buffer)),this.buffer("act0",i*r*4,n|o),this.buffer("act1",i*r*4,n|o),this.buffer("h",i*32*a*4,n|o),this.buffer("tr",i*64*a*4,n|o),this.buffer("stim",i*e.columns*4,n|o),this.buffer("recCur",i*4*s*4,n|o),this.buffer("recAll",xt*i*4*s*4,n|o),this.buffer("staging",xt*i*4*s*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.buffer("shift",a*97*4,n),this.buffer("total",a*97*4,n),this.buffer("square",a*97*4,n),this.buffer("snapH",32*a*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.buffer("snapTr",64*a*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),this.buffer("snapAct",r*4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST);const u=async(h,d,p="main")=>{const m=t.createShaderModule({code:d});this.pipelines[h]=await t.createComputePipelineAsync({layout:"auto",compute:{module:m,entryPoint:p}})};await Promise.all([u("clamp",ie),u("step",ae),u("record",oe),u("sigmaInit",Wt,"init"),u("sigmaAdd",Wt,"accumulate"),u("perturb",ce),u("broadcast",ue)]);const f=(h,d,p)=>{this.groups[h]=t.createBindGroup({layout:this.pipelines[d].getBindGroupLayout(0),entries:p.map((m,b)=>({binding:b,resource:{buffer:this.bufs[m]}}))})};f("clamp","clamp",["dims0","stim","act0","act1"]);for(const h of[0,1]){const d=`act${1-h}`,p=`act${h}`;f(`step${h}`,"step",["dims0","model","rowPtr","col","weight",d,p,"h","tr"]);for(let m=0;m<4;m++)f(`record${h}${m}`,"record",[`dims${m}`,"recIndex",p,"recCur"]);f(`sigmaInit${h}`,"sigmaInit",["dims0",p,"h","tr","shift","total","square"]),f(`sigmaAdd${h}`,"sigmaAdd",["dims0",p,"h","tr","shift","total","square"]),f(`perturb${h}`,"perturb",["perturb","total","square",p,"h","tr"]),f(`broadcast${h}`,"broadcast",["dims0",p,"h","tr"])}}writeDims(){const{rt:t}=this;for(let e=0;e<4;e++)this.device.queue.writeBuffer(this.bufs[`dims${e}`],0,new Uint32Array([this.batch,this.n,t.inputCells,this.free,this.R,t.columns,e,0]))}reset(t){this.batch=t,this.parity=0;const e=this.device.createCommandEncoder();for(const r of["act0","act1","h","tr"])e.clearBuffer(this.bufs[r]);this.device.queue.submit([e.finish()])}dispatch(t,e,r,s){t.setPipeline(this.pipelines[e]),t.setBindGroup(0,this.groups[r]),t.dispatchWorkgroups(Math.ceil(s/j))}async broadcast(t){this.batch=t,this.writeDims();const e=this.device.createCommandEncoder(),r=e.beginComputePass();this.dispatch(r,"broadcast",`broadcast${this.parity}`,(t-1)*this.n),r.end(),this.device.queue.submit([e.finish()]),await this.device.queue.onSubmittedWorkDone(),this.check()}resetSigma(){this.sigmaCount=0}async run(t,e,r){const{rt:s,R:i}=this,a=this.batch,n=new Float32Array(e*a*4*i);this.writeDims();const o=s.columns,l=t.length===o?new Float32Array(a*o).map((d,p)=>t[p%o]):t;this.device.queue.writeBuffer(this.bufs.stim,0,l);let u=!1;const f=a*4*i*4,h=a>1?2:xt;for(let d=0;d<e;d+=h){const p=Math.min(h,e-d),m=this.device.createCommandEncoder();for(let A=0;A<p;A++){const v=m.beginComputePass();u||(this.dispatch(v,"clamp","clamp",a*s.inputCells),u=!0);for(let T=0;T<16;T++){const M=1-this.parity;this.dispatch(v,"step",`step${M}`,a*this.free),this.parity=M,T%4===3&&this.dispatch(v,"record",`record${M}${Math.floor(T/4)}`,a*i)}const x=r==null?void 0:r.sigma;if(x){const T=x.offset+d+A;T>=x.from&&T<x.to&&(this.sigmaCount===0&&this.dispatch(v,"sigmaInit",`sigmaInit${this.parity}`,this.free),this.dispatch(v,"sigmaAdd",`sigmaAdd${this.parity}`,this.free),this.sigmaCount++)}v.end(),m.copyBufferToBuffer(this.bufs.recCur,0,this.bufs.recAll,A*f,f)}const b=p*f;m.copyBufferToBuffer(this.bufs.recAll,0,this.bufs.staging,0,b),this.device.queue.submit([m.finish()]),await this.bufs.staging.mapAsync(GPUMapMode.READ,0,b),n.set(new Float32Array(this.bufs.staging.getMappedRange(0,b)),d*a*4*i),this.bufs.staging.unmap(),this.check()}return n}async perturb(t,e,r){const s=new ArrayBuffer(64),i=new Uint32Array(s),a=new Float32Array(s);i[0]=this.batch,i[1]=this.n,i[2]=this.rt.inputCells,i[3]=this.free,a[4]=this.sigmaCount,a[5]=t,e.forEach((l,u)=>i[8+u]=l),this.device.queue.writeBuffer(this.bufs.perturb,0,s);const n=this.device.createCommandEncoder(),o=n.beginComputePass();this.dispatch(o,"perturb",`perturb${this.parity}`,(this.batch-1)*this.free),o.end(),this.device.queue.submit([n.finish()]),await this.device.queue.onSubmittedWorkDone(),this.check()}async snapshot(){const{free:t,n:e}=this,r=this.device.createCommandEncoder();r.copyBufferToBuffer(this.bufs.h,0,this.bufs.snapH,0,32*t*4),r.copyBufferToBuffer(this.bufs.tr,0,this.bufs.snapTr,0,64*t*4),r.copyBufferToBuffer(this.bufs[`act${this.parity}`],0,this.bufs.snapAct,0,e*4),this.device.queue.submit([r.finish()]);const s=["snapH","snapTr","snapAct"];await Promise.all(s.map(o=>this.bufs[o].mapAsync(GPUMapMode.READ)));const[i,a,n]=s.map(o=>{const l=new Float32Array(this.bufs[o].getMappedRange()).slice();return this.bufs[o].unmap(),l});return{h:i,tr:a,activity:n}}async restore(t){this.device.queue.writeBuffer(this.bufs.h,0,t.h),this.device.queue.writeBuffer(this.bufs.tr,0,t.tr),this.device.queue.writeBuffer(this.bufs[`act${this.parity}`],0,t.activity),this.batch=1}destroy(){Object.values(this.bufs).forEach(t=>t.destroy())}}async function fe(c,t){c.reset(1);const e=new Float32Array(t.columns).fill(t.stimulus.gray_level),r=dt(t.protocol.warmup_seconds),s=await c.run(e,r);return{snapshot:await c.snapshot(),record:s,samples:r*4}}function he(c){const[t,e]=c.protocol.perturbation.sigma_window_seconds.map(W),r=dt(c.protocol.hold_seconds);let s=-1,i=-1;for(let a=0;a<r;a++)t<=a*4&&a*4+3<e&&(s<0&&(s=a),i=a+1);return{from:s,to:i}}async function de(c,t,e,r,s,i){const a={},n=t.recordIndex.length,o=t.protocol,l=s;await c.restore(r.snapshot),c.resetSigma();const u=dt(o.hold_seconds),f=he(t),h=new Float32Array(u*4*n);let d=performance.now();const p=16;for(let q=0;q<u;q+=p){const D=Math.min(p,u-q),H=await c.run(l,D,{sigma:{...f,offset:q}});h.set(H,q*4*n),i("hold",(q+D)/u,{recorded:H,firstBlock:q})}a.hold=performance.now()-d,d=performance.now(),i("analysis",0);const m=Jt(h,u*4,r.record,r.samples,e,o,q=>i("analysis",q));if(a.analysis=performance.now()-d,!m.stableOrbit)return i("done",1),{stats:m,stability:null,timings:a};d=performance.now();const b=o.perturbation,A=b.seeds.length+1,[v,x]=b.distance_orbit_seconds.map(W),T=new Qt(h,v,x,n,b.sigma_floor,A);await c.broadcast(A),await c.perturb(b.amplitude_sigma,b.seeds,b.sigma_floor);const M=l,E=dt(b.continuation_seconds),Q=4*n,Y=new Float32Array(A*n);for(let q=0;q<E;q+=4){const D=Math.min(4,E-q),H=await c.run(M,D);for(let $=0;$<D;$++){for(let B=0;B<A;B++){const L=($*A+B)*Q+3*n;Y.set(H.subarray(L,L+n),B*n)}T.measure(Y)}i("perturbation",(q+D)/E)}a.perturbation=performance.now()-d;const tt=T.result(b.late_seconds,b.return_threshold);return i("done",1),{stats:m,stability:tt,timings:a}}function me(c,t){const e=Math.min(c,Math.round(t*16/9)),r=Math.min(t,Math.round(c*9/16));return{x0:Math.floor((c-e)/2),y0:Math.floor((t-r)/2),width:e,height:r}}function jt(c,t){const e=c/t,r=[];for(let s=0;s<t;s++){const i=s*e,a=(s+1)*e,n=Math.floor(i),o=Math.ceil(a),l=[];let u=0;for(let f=n;f<Math.min(o,c);f++){const h=Math.min(a,f+1)-Math.max(i,f),d=h>0?h:0;l.push(d),u+=d}r.push({first:n,weights:l.map(f=>f/u)})}return r}function pe(c,t,e,r,s){const i=me(t,e),a=jt(i.width,r),n=jt(i.height,s),o=new Float64Array(i.height*r),l=new Float64Array(i.width);for(let f=0;f<i.height;f++){const h=((i.y0+f)*t+i.x0)*4;for(let d=0;d<i.width;d++){const p=h+d*4;l[d]=.2126*(c[p]/255)+.7152*(c[p+1]/255)+.0722*(c[p+2]/255)}for(let d=0;d<r;d++){const{first:p,weights:m}=a[d];let b=0;for(let A=0;A<m.length;A++)b+=m[A]*l[p+A];o[f*r+d]=b}}const u=new Float64Array(s*r);for(let f=0;f<s;f++){const{first:h,weights:d}=n[f];for(let p=0;p<r;p++){let m=0;for(let b=0;b<d.length;b++)m+=d[b]*o[(h+b)*r+p];u[f*r+p]=m}}return u}function ge(c,t,e,r){const s=r.stimulus.lattice_scale,i=new Float64Array(r.columns);for(let a=0;a<r.columns;a++){const n=(.5+s*r.latticeX[a])*(t-1),o=(.5+s*r.latticeY[a])*(e-1),l=Math.min(Math.max(Math.floor(n),0),t-2),u=Math.min(Math.max(Math.floor(o),0),e-2),f=n-l,h=o-u,d=c[u*t+l]*(1-f)+c[u*t+l+1]*f,p=c[(u+1)*t+l]*(1-f)+c[(u+1)*t+l+1]*f;i[a]=d*(1-h)+p*h}return i}function ye(c,t){const{mean:e,standard_deviation:r,clip:s}=t.stimulus.normalization,i=c.length;let a=0;for(let u=0;u<i;u++)a+=c[u];a/=i;let n=0;for(let u=0;u<i;u++)n+=(c[u]-a)**2;const o=Math.max(Math.sqrt(n/i),1e-6),l=new Float32Array(i);for(let u=0;u<i;u++)l[u]=Math.min(Math.max((c[u]-a)/o*r+e,s[0]),s[1]);return l}function be(c,t,e,r){const{frame_width:s,frame_height:i}=r.stimulus,a=pe(c,t,e,s,i);return ye(ge(a,s,i,r),r)}let R,Ct,Z,Rt,J,Ot=Promise.resolve();const O=(c,t=[])=>self.postMessage(c,t),we=10;function Se(c,t){return re(c.subarray(t*J.dims,(t+1)*J.dims),J.latent,J.coords,J.dims,3,we).coords}function Ae(c,t,e=2){const r=R.recordIndex.length,s=new Float32Array(t*r);for(let n=0;n<t;n++){const o=(n*4+4-1)*r;s.set(c.subarray(o,o+r),n*r)}const i=qt(Ct,s,t),a=new Float32Array(t*3).fill(NaN);for(let n=0;n<t;n+=e)a.set(Se(i,n),n*3);return a}async function ve(c,t){const e=performance.now();O({type:"status",text:"Loading connectome (45,669 cells, 1.5M synapses)…"}),R=await Nt(c),Ct=await se(c,10);const{arrays:r}=await $t(c,"state-cloud"),s=r.latent_quant.length;J={dims:s,latent:kt(r.latent_q,r.latent_quant,s),coords:r.coords};const i=t?null:await le();if(i)try{Z=await Et.create(i,R,9)}catch(a){console.warn("WebGPU unavailable, using CPU",a)}if(!Z){if(!t){O({type:"unsupported"});return}Z=new ne(R,9)}O({type:"status",text:"Settling the circuit under a gray field…"}),Rt=await fe(Z,R),O({type:"ready",kind:Z.kind,seconds:(performance.now()-e)/1e3})}async function Te(c,t,e,r){const s=be(t,e,r,R);O({type:"retina",id:c,samples:s});const i=performance.now(),a=await de(Z,R,Ct,Rt,s,(l,u,f)=>{const h={type:"imageProgress",id:c,phase:l,fraction:u};f!=null&&f.recorded&&(h.coords=Ae(f.recorded,f.recorded.length/(4*R.recordIndex.length)),h.firstBlock=f.firstBlock),O(h)}),{path:n,...o}=a.stats;O({type:"imageResult",id:c,stats:o,stability:a.stability,timings:a.timings,seconds:(performance.now()-i)/1e3})}self.onmessage=c=>{const t=c.data;Ot=Ot.then(async()=>{t.type==="init"?await ve(t.base,t.preferCpu):t.type==="image"&&await Te(t.id,t.rgba,t.width,t.height)}).catch(e=>O({type:"error",id:t.id,message:String((e==null?void 0:e.message)??e)}))}})();
