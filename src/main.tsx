import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initialize, requestPersistence } from './storage/db';
import { introPending, startSync, syncCode } from './storage/sync';
import { passkeySupported } from './storage/passkey';
import { KeyGate } from './ui/KeyAccess';
import './styles.css';
import './design-system.css';
import './command.css';
class ErrorBoundary extends React.Component<{children:React.ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return {error:true};}render(){return this.state.error?<div className="startup-error"><h1>Falha na interface. Registros intactos.</h1><p>A interface encontrou um erro. Reabra o aplicativo. Os dados locais não foram apagados.</p><button onClick={()=>location.reload()}>Reabrir oaolife</button></div>:this.props.children;}}
// Instalação nova só começa a registrar e enviar depois de recuperar a cópia ou declarar primeiro uso.
function Root(){const [gate,setGate]=React.useState(()=>introPending()&&(!syncCode()||passkeySupported()));
 React.useEffect(()=>{if(!gate||syncCode())startSync();},[gate]);
 return gate?<KeyGate onDone={()=>setGate(false)}/>:<App/>;}
const root=createRoot(document.getElementById('root')!);
// Pede armazenamento persistente a cada abertura: reduz o risco de o sistema descartar os dados.
void requestPersistence().catch(()=>false);
initialize().then(()=>{root.render(<ErrorBoundary><Root/></ErrorBoundary>);}).catch(()=>root.render(<div className="startup-error"><h1>Não foi possível abrir o armazenamento local.</h1><p>Verifique se o navegador permite IndexedDB e se há espaço disponível. Tente reabrir o aplicativo. Evite limpar os dados sem ter um backup.</p><button onClick={()=>location.reload()}>Tentar novamente</button></div>));
