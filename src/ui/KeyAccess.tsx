import { useState, type FormEvent } from 'react';
import { KeyRound, ScanFace } from 'lucide-react';
import { closeIntro, ensureCode, markSecured, pushNow, restoreFromCloud, syncCode, syncState } from '../storage/sync';
import { createPasskey, passkeySupported, readPasskey } from '../storage/passkey';
import { Field } from './shared';

type Run=(action:()=>Promise<unknown>,message?:string)=>Promise<boolean>;

// Mensagem conforme o que voltou da nuvem (cópia vazia, completa ou com foto enviada pela metade).
export type Recovered=Awaited<ReturnType<typeof restoreFromCloud>>;
export function recoveredMessage(r:Recovered){
 if(!r)return 'Chave reconhecida. Ainda não havia registros na nuvem.';
 const n=r.value.data.days.length;
 return `Registros recuperados: ${n} ${n===1?'dia':'dias'} na nuvem, somados aos deste aparelho.${r.incomplete?` ${r.incomplete} foto(s) não tinham terminado de subir e não voltaram.`:''}`;
}

// Ativação em dois toques: o primeiro cria a chave, o segundo a lê de volta e prova que ela recupera a cópia.
export function ActivateKey({run,onDone}:{run:Run;onDone?:()=>void}){
 const [created,setCreated]=useState(false),[busy,setBusy]=useState(false);
 const step=()=>{setBusy(true);void (created
  ?run(async()=>{markSecured(await readPasskey());await pushNow();if(syncState().error)throw Error(`Chave confirmada. ${syncState().error}`);},'Chave confirmada. Os registros não dependem mais deste aparelho.').then(ok=>{if(ok)onDone?.();})
  :run(()=>createPasskey(ensureCode())).then(ok=>{if(ok)setCreated(true);})).finally(()=>setBusy(false));};
 return <><button type="button" className="primary" disabled={busy} onClick={step}><ScanFace size={18} aria-hidden="true"/>{created?'Confirmar com Face ID':'Ativar Face ID'}</button>{created&&<p role="status">Chave criada. Falta confirmar: toque de novo para provar que ela abre seus registros.</p>}</>;
}
export function RecoverByCode({run,onDone}:{run:Run;onDone?:()=>void}){
 const [message,setMessage]=useState('');
 const submit=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('code')??'');setMessage('');void run(async()=>{setMessage(recoveredMessage(await restoreFromCloud(value)));}).then(ok=>{if(ok)onDone?.();});};
 return <form onSubmit={submit}>
  <Field label="Código de recuperação"><input name="code" required autoComplete="current-password" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"/></Field>
  <button className="secondary">Recuperar com código</button>{message&&<p role="status">{message}</p>}
 </form>;
}
export function RecoverByFace({run,onDone}:{run:Run;onDone?:()=>void}){
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 return <><button type="button" className={onDone?'primary':'secondary'} disabled={busy} onClick={()=>{setBusy(true);setMessage('');void run(async()=>{setMessage(recoveredMessage(await restoreFromCloud(await readPasskey(),true)));}).then(ok=>{if(ok)onDone?.();}).finally(()=>setBusy(false));}}><ScanFace size={18} aria-hidden="true"/>{busy?'Recuperando…':'Recuperar com Face ID'}</button>{message&&<p role="status">{message}</p>}</>;
}

// Tela de abertura. Instalação nova: recupera antes de registrar, para não começar uma cópia vazia à parte.
// Instalação em uso com a chave só no aparelho: pede a ativação.
export function KeyGate({onDone}:{onDone:()=>void}){
 const [fresh]=useState(()=>!syncCode()),[error,setError]=useState(''),[first,setFirst]=useState(false),supported=passkeySupported();
 const run:Run=async action=>{setError('');try{await action();return true;}catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir. Nada foi alterado.');return false;}};
 const done=()=>{closeIntro();onDone();};
 const activating=!fresh||first;
 return <main className="key-gate"><div className="key-gate-body">
  <KeyRound size={34} aria-hidden="true"/><span className="ops-tag">Registros na nuvem</span>
  <h1>{activating?'Proteja a chave dos registros':'Recupere seus registros'}</h1>
  <p>{activating?'A chave que abre seus registros ainda está só neste aparelho. Com o Face ID, ela fica nas Senhas do iCloud e sobrevive à remoção do app.':'Este é um app recém-instalado. Traga o histórico da nuvem antes de registrar.'}</p>
  {error&&<p role="alert" className="key-gate-error">{error}</p>}
  {activating?supported&&<ActivateKey run={run} onDone={done}/>:supported&&<RecoverByFace run={run} onDone={done}/>}
  {!first&&<details><summary>{fresh?'Tenho o código de recuperação':'Tenho o código de outra instalação'}</summary><RecoverByCode run={run} onDone={fresh?done:undefined}/></details>}
  {fresh&&!first&&<button type="button" className="text-button" onClick={()=>{if(supported){ensureCode();setFirst(true);}else done();}}>Primeiro uso, sem registros anteriores</button>}
  {activating&&<button type="button" className="text-button" onClick={done}>Agora não</button>}
 </div></main>;
}
