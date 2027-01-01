import { useEffect, useState } from 'react';
import { keySecured, onSyncChange, pushNow, syncCode, syncState, type SyncState } from '../storage/sync';
import { passkeySupported } from '../storage/passkey';
import { ActivateKey, RecoverByCode, RecoverByFace } from './KeyAccess';
import { Panel, Field, type PageProps } from './shared';
const formatDateTime=(iso:string)=>new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));

export function useSyncState():SyncState {const [s,set]=useState(syncState);useEffect(()=>onSyncChange(()=>set(syncState())),[]);return s;}

// Aviso para a tela inicial: a cópia não está funcionando ou a chave dela ainda existe só neste aparelho.
export function syncAlert(s:SyncState){return s.error?`Cópia na nuvem pendente: ${s.error}`:passkeySupported()&&!keySecured()?'Chave dos registros só neste aparelho. Ative o Face ID em Ajustes.':null;}

export function CloudSync({run}:{run:PageProps['run']}){
 const s=useSyncState(),code=syncCode(),[shown,setShown]=useState(false),[busy,setBusy]=useState(false);
 return <Panel className="cloud-sync"><h2>Cópia automática na nuvem</h2>
  <p>Cada registro é cifrado neste aparelho e enviado sempre que houver internet. A cópia só cresce. Nada é apagado.</p>
  <p className={s.error?'sync-status warn':'sync-status ok'} aria-live="polite">{s.error?s.error:s.lastSyncAt?`Última cópia: ${formatDateTime(s.lastSyncAt)}.`:'Primeira cópia pendente.'}</p>
  <button type="button" className="secondary" disabled={busy} onClick={()=>{setBusy(true);void pushNow().finally(()=>setBusy(false));}}>Enviar agora</button>
  <h3>Chave com Face ID</h3>
  {!passkeySupported()?<p>Este navegador não oferece chave com Face ID. Use o código de recuperação.</p>:keySecured()?<p className="sync-status ok">Chave guardada nas Senhas do iCloud. Ao reinstalar o app ou trocar de iPhone, o Face ID traz os registros de volta.</p>:<><p className="sync-status warn">A chave está só neste aparelho. Se o app for removido, os registros na nuvem não abrem.</p><ActivateKey run={run}/></>}
  <h3>Código de recuperação</h3>
  <p>Segunda via da chave, para guardar fora do iPhone. Sem a chave ou o código, ninguém lê a cópia, nem o servidor.</p>
  {code&&<form className="sync-code" onSubmit={e=>e.preventDefault()}>
   <input type="hidden" name="username" autoComplete="username" value="oaolife"/>
   <Field label="Código"><input name="password" readOnly autoComplete="new-password" type={shown?'text':'password'} value={code} className="mono" onFocus={e=>e.currentTarget.select()}/></Field>
   <div className="button-row"><button type="button" className="secondary" onClick={()=>setShown(v=>!v)}>{shown?'Ocultar':'Mostrar'}</button><button type="button" className="secondary" onClick={()=>void run(()=>navigator.clipboard.writeText(code),'Código copiado.')}>Copiar</button></div>
  </form>}
  <h3>Recuperar registros de outra instalação</h3>
  <p>Os registros recuperados são somados aos deste aparelho. Nada é substituído.</p>
  {passkeySupported()&&<RecoverByFace run={run}/>}
  <RecoverByCode run={run}/>
 </Panel>;
}
