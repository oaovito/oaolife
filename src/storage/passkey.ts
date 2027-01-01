import { normalizeCode } from './sync';

// Chave de acesso (passkey) guardada nas Senhas do iCloud, fora do app: sobrevive à remoção do app e
// acompanha o proprietário em outro iPhone. O código de recuperação vai no identificador de usuário
// (user.id, até 64 bytes), que o aparelho só devolve após Face ID/Touch ID. Nada disso passa pelo servidor.
// A extensão PRF não é usada: há relatos de resultados diferentes entre aparelhos com a mesma passkey.

const PREFIX='oaolife:';
export const encodeHandle=(code:string)=>new TextEncoder().encode(PREFIX+normalizeCode(code).replace(/-/g,''));
export function decodeHandle(handle:ArrayBuffer|null|undefined){
 const text=handle?new TextDecoder().decode(handle):'';
 if(!text.startsWith(PREFIX))throw Error('Esta chave não é do oaolife. Nada foi alterado.');
 return normalizeCode(text.slice(PREFIX.length));
}
export const passkeySupported=()=>typeof window!=='undefined'&&window.isSecureContext&&'PublicKeyCredential' in window&&!!navigator.credentials;
const challenge=()=>crypto.getRandomValues(new Uint8Array(32));
function explain(e:unknown):Error{
 const name=(e as Error)?.name;
 if(name==='NotAllowedError'||name==='AbortError')return Error('Face ID não confirmado ou chave não encontrada. Nada foi alterado.');
 if(name==='NotSupportedError'||name==='SecurityError'||name==='ConstraintError')return Error('Este aparelho não aceitou a chave. Ative Senhas do iCloud nos Ajustes do iPhone.');
 return e instanceof Error?e:Error('Não foi possível usar o Face ID.');
}
export async function createPasskey(code:string){
 const day=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
 try{await navigator.credentials.create({publicKey:{challenge:challenge(),rp:{name:'oaolife',id:location.hostname},user:{id:encodeHandle(code),name:`oaolife ${day}`,displayName:'oaolife'},
  pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'},attestation:'none',timeout:120000}});}
 catch(e){throw explain(e);}
}
export async function readPasskey(){
 let credential:PublicKeyCredential|null;
 try{credential=await navigator.credentials.get({publicKey:{challenge:challenge(),rpId:location.hostname,userVerification:'required',timeout:120000}}) as PublicKeyCredential|null;}
 catch(e){throw explain(e);}
 return decodeHandle((credential?.response as AuthenticatorAssertionResponse|undefined)?.userHandle);
}
