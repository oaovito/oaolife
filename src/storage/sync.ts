import { db } from './db';
import { decodeBackupPayload, restoreBackup } from './backup';
import { now } from '../domain/training';
import { merge, partition, type Part } from './syncPartition';

// Sincronização automática criptografada (cópia no GitHub via /api/sync).
// O código de recuperação (160 bits aleatórios) gera, por SHA-256, o identificador enviado ao
// servidor, a chave AES-GCM e o sal dos nomes de arquivo. A chave nunca sai do aparelho.
// Arquivo: [versão=1][IV 12 bytes][AES-GCM(gzip(JSON da parte))].

const CODE_KEY='oaolife-sync-code',STATE_KEY='oaolife-sync-state',HASH_KEY='oaolife-sync-hashes',SECURED_KEY='oaolife-key-secured',INTRO_KEY='oaolife-key-intro',CHUNK_BYTES=2_400_000,REQUEST_BYTES=3_500_000,ALPHABET='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export interface SyncState {lastSyncAt:string|null;syncedRevision:number;error:string|null}
const blank:SyncState={lastSyncAt:null,syncedRevision:-1,error:null};
const read=<T,>(k:string,fallback:T):T=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v) as T:fallback;}catch{return fallback;}};
const write=(k:string,v:unknown)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{/* armazenamento indisponível */}};
const listeners=new Set<()=>void>();
export const onSyncChange=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
export const syncState=():SyncState=>({...blank,...read<Partial<SyncState>>(STATE_KEY,{})});
function setState(patch:Partial<SyncState>){write(STATE_KEY,{...syncState(),...patch});listeners.forEach(f=>f());}

export function generateCode(){const b=crypto.getRandomValues(new Uint8Array(20));let bits=0,value=0,out='';for(const byte of b){value=(value<<8|byte)&0xffff;bits+=8;while(bits>=5){out+=ALPHABET[value>>>bits-5&31];bits-=5;}}return out.match(/.{4}/g)!.join('-');}
export function normalizeCode(input:string){const c=input.toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');if(c.length!==32||[...c].some(ch=>!ALPHABET.includes(ch)))throw Error('Código de recuperação inválido: confira os 32 caracteres.');return c.match(/.{4}/g)!.join('-');}
export const syncCode=()=>read<string|null>(CODE_KEY,null);
export function ensureCode(){let c=syncCode();if(!c){c=generateCode();write(CODE_KEY,c);}return c;}

// A chave está protegida quando o código atual já foi lido de volta de uma passkey (Senhas do iCloud).
export const keySecured=()=>{const c=syncCode();return !!c&&read<string|null>(SECURED_KEY,null)===c;};
export function markSecured(code:string){if(code!==syncCode())throw Error('A chave confirmada é de outra cópia. Use "Recuperar com Face ID" para juntar os registros.');write(SECURED_KEY,code);setState({});}
// Tela de chave na abertura: instalação nova (sem código) ou chave ainda presa a este aparelho.
export const introPending=()=>!read<boolean>(INTRO_KEY,false)&&!keySecured();
export const closeIntro=()=>write(INTRO_KEY,true);

const hex=(b:Uint8Array)=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
async function digest(text:string){return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));}
export async function deriveKeys(code:string){
 const c=normalizeCode(code).replace(/-/g,'');
 const key=await crypto.subtle.importKey('raw',await digest(`oaolife-key:${c}`),{name:'AES-GCM'},false,['encrypt','decrypt']);
 const salt=hex(await digest(`oaolife-name:${c}`));
 return {id:hex(await digest(`oaolife-id:${c}`)),key,fileName:async(part:string)=>hex(await digest(`${salt}:${part}`))};
}
const toBase64=(arr:Uint8Array)=>{let s='';for(let i=0;i<arr.length;i+=8192)s+=String.fromCharCode(...arr.subarray(i,i+8192));return btoa(s);};
const fromBase64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function pipe(bytes:Uint8Array<ArrayBuffer>,stream:CompressionStream|DecompressionStream){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());}
export async function pack(value:unknown,key:CryptoKey){
 const zipped=await pipe(new TextEncoder().encode(JSON.stringify(value)),new CompressionStream('gzip'));
 const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,zipped));
 const out=new Uint8Array(13+cipher.length);out[0]=1;out.set(iv,1);out.set(cipher,13);return out;
}
export async function unpack(bytes:Uint8Array<ArrayBuffer>,key:CryptoKey){
 if(bytes[0]!==1||bytes.length<29)throw Error('Cópia na nuvem em formato desconhecido.');
 let zipped:Uint8Array<ArrayBuffer>;try{zipped=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(1,13)},key,bytes.slice(13)));}catch{throw Error('Código incorreto ou cópia corrompida. Nenhum dado foi alterado.');}
 return JSON.parse(new TextDecoder().decode(await pipe(zipped,new DecompressionStream('gzip'))));
}

// Arquivo maior que um envio (fotos grandes): dividido em blocos [versão=2][grupo 16 bytes][índice][total][dados].
export function splitChunks(bytes:Uint8Array,size=CHUNK_BYTES):Uint8Array[]{
 if(bytes.length<=size)return [bytes];
 const total=Math.ceil(bytes.length/size),group=crypto.getRandomValues(new Uint8Array(16));if(total>255)throw Error('Registro grande demais para a nuvem.');
 return Array.from({length:total},(_,i)=>{const data=bytes.subarray(i*size,(i+1)*size),out=new Uint8Array(19+data.length);out[0]=2;out.set(group,1);out[17]=i;out[18]=total;out.set(data,19);return out;});
}
// Foto cujo envio não terminou é contada em `incomplete`; ela não pode impedir a volta dos demais registros.
export function joinChunks(files:Uint8Array<ArrayBuffer>[]):{files:Uint8Array<ArrayBuffer>[];incomplete:number}{
 let incomplete=0;const out:Uint8Array<ArrayBuffer>[]=[],groups=new Map<string,Uint8Array<ArrayBuffer>[]>();
 for(const f of files){if(f[0]!==2){out.push(f);continue;}const id=hex(f.slice(1,17));groups.set(id,[...groups.get(id)??[],f]);}
 for(const g of groups.values()){
  if(g.length!==g[0][18]){incomplete++;continue;}
  g.sort((a,b)=>a[17]-b[17]);const joined=new Uint8Array(g.reduce((n,f)=>n+f.length-19,0));let at=0;for(const f of g){joined.set(f.subarray(19),at);at+=f.length-19;}out.push(joined);
 }
 return {files:out,incomplete};
}

async function upload(id:string,files:{name:string;data:string}[]){
 const res=await fetch('/api/sync',{method:'PUT',body:JSON.stringify({files}),headers:{'content-type':'application/json','x-sync-id':id}});
 if(res.status===503||res.status===404)throw Error('Cópia na nuvem ainda não ativada no servidor. Os registros continuam salvos neste aparelho.');
 if(!res.ok)throw Error(`Falha ao enviar (${res.status}). Os registros continuam neste aparelho e serão reenviados.`);
}
let running:Promise<void>|null=null,again=false,timer:ReturnType<typeof setTimeout>|undefined;
async function pushOnce(){
 const {id,key,fileName}=await deriveKeys(ensureCode());
 const snap=await db.transaction('r',db.state,db.audit,db.outbox,async()=>({state:(await db.state.get('main'))!,audit:await db.audit.toArray(),outbox:await db.outbox.toArray()}));
 const hashes=read<Record<string,string>>(HASH_KEY,{}),changed:{part:Part;hash:string}[]=[];
 for(const part of partition({data:snap.state.data,audit:snap.audit,outbox:snap.outbox})){const hash=hex(await digest(JSON.stringify(part)));if(hashes[part.name]!==hash)changed.push({part,hash});}
 let batch:{name:string;data:string}[]=[],names:{name:string;hash:string}[]=[],size=0;
 const flush=async()=>{if(!batch.length)return;await upload(id,batch);for(const n of names)hashes[n.name]=n.hash;write(HASH_KEY,hashes);batch=[];names=[];size=0;};
 for(const {part,hash} of changed){
  // Os blocos de uma foto grande vão em envios seguidos; a parte só conta como salva após o último.
  const chunks=splitChunks(await pack(part,key));
  for(const [i,chunk] of chunks.entries()){
   const data=toBase64(chunk);if(size+data.length>REQUEST_BYTES||batch.length>=150)await flush();
   batch.push({name:await fileName(i?`${part.name}#${i}`:part.name),data});size+=data.length;
  }
  names.push({name:part.name,hash});
 }
 await flush();
 setState({lastSyncAt:now(),syncedRevision:snap.state.revision,error:null});
}
export function pushNow():Promise<void>{
 // Sem rede não é falha: os registros ficam no aparelho e são enviados quando a conexão voltar.
 if(typeof navigator!=='undefined'&&navigator.onLine===false)return Promise.resolve();
 if(running){again=true;return running;}
 running=pushOnce().catch(e=>{setState({error:(e as Error).message});}).finally(()=>{running=null;if(again){again=false;void pushNow();}});
 return running;
}
export function schedulePush(delay=4000){clearTimeout(timer);timer=setTimeout(()=>void pushNow(),delay);}

class EmptyVaultError extends Error {}
export async function fetchRemote(code:string){
 const {id,key}=await deriveKeys(code),headers={'x-sync-id':id};
 const res=await fetch('/api/sync',{headers,cache:'no-store'});
 if(res.status===503)throw Error('Cópia na nuvem ainda não ativada no servidor.');
 if(!res.ok)throw Error(`Não foi possível ler a nuvem (${res.status}).`);
 const {files}=await res.json() as {files:{name:string;size?:number}[]};if(!files.length)throw new EmptyVaultError('Nenhuma cópia encontrada para esta chave.');
 // Lotes por tamanho: a resposta do servidor também tem limite.
 const batches:string[][]=[];let bytes=0;
 for(const f of files){const size=(f.size??100_000)*4/3;if(!batches.length||batches.at(-1)!.length>=40||bytes+size>REQUEST_BYTES){batches.push([]);bytes=0;}batches.at(-1)!.push(f.name);bytes+=size;}
 const raw:Uint8Array<ArrayBuffer>[]=[];
 for(const names of batches){
  const r=await fetch(`/api/sync?files=${names.join(',')}`,{headers,cache:'no-store'});if(!r.ok)throw Error(`Não foi possível ler a nuvem (${r.status}).`);
  const {data}=await r.json() as {data:Record<string,string>};if(names.some(n=>!data[n]))throw Error('A nuvem respondeu incompleta. Nenhum dado foi alterado. Tente de novo.');
  for(const n of names)raw.push(fromBase64(data[n]));
 }
 const joined=joinChunks(raw),parts:Part[]=[];for(const f of joined.files)parts.push(await unpack(f,key) as Part);
 const merged=merge(parts);
 return {value:decodeBackupPayload({format:'oaolife-backup-9',exportedAt:now(),...merged}),parts,incomplete:joined.incomplete};
}
// Traz a cópia da nuvem e JUNTA aos registros deste aparelho (antes, guardados em db.snapshots).
// Chave lida da passkey: passa a ser a deste aparelho. Código digitado com chave própria já protegida:
// os registros entram na cópia atual, e a passkey existente continua valendo.
export async function restoreFromCloud(code:string,fromPasskey=false){
 const normalized=normalizeCode(code),adopt=fromPasskey||!keySecured()||normalized===syncCode();
 // Um envio em andamento gravaria o controle de partes da chave anterior.
 clearTimeout(timer);await running;
 const take=()=>{write(CODE_KEY,normalized);if(fromPasskey)write(SECURED_KEY,normalized);};
 let remote:Awaited<ReturnType<typeof fetchRemote>>;
 try{remote=await fetchRemote(normalized);}
 catch(e){if(!(fromPasskey&&e instanceof EmptyVaultError))throw e;take();write(HASH_KEY,{});setState({error:null});schedulePush(0);return null;}
 const {value,parts,incomplete}=remote,current=await db.state.get('main');if(!current)throw Error('Banco não inicializado.');
 const at=now();await db.snapshots.put({id:`pre-cloud-${at}`,at,revision:current.revision,reason:'Cópia local antes de recuperar da nuvem',data:current.data});
 const hashes:Record<string,string>={};for(const p of parts)hashes[p.name]=hex(await digest(JSON.stringify(p)));
 await restoreBackup(value,current.revision,true);
 clearTimeout(timer);await running;
 if(adopt){take();write(HASH_KEY,hashes);}
 setState({error:null});schedulePush(0);
 return {value,incomplete};
}

let started=false;
export function startSync(){
 if(started)return;started=true;ensureCode();
 db.state.hook('updating',()=>{schedulePush();});
 db.state.hook('creating',()=>{schedulePush();});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void pushNow();else schedulePush(500);});
 window.addEventListener('online',()=>schedulePush(500));
 schedulePush(1500);
}
