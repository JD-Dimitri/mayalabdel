"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";

export default function MessageSelection({children}) {
  const form=useRef(null);const router=useRouter();
  const [ids,setIds]=useState(null);const [password,setPassword]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const select=all=>{const inputs=[...form.current.querySelectorAll('input[name="messageId"]')];setIds(inputs.filter(i=>all||i.checked).map(i=>i.value));setError("");};
  const remove=async()=>{setBusy(true);setError("");try{const r=await fetch('/api/admin/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,password})});const d=await r.json();if(!r.ok)throw Error(d.error);setIds(null);setPassword("");router.refresh();}catch(e){setError(e.message);}finally{setBusy(false);}};
  return <form ref={form} onSubmit={e=>e.preventDefault()}>
    <div className="rmc-delete-actions">
      <label><input type="checkbox" onChange={e=>form.current.querySelectorAll('input[name="messageId"]').forEach(i=>i.checked=e.target.checked)} /> Tout sélectionner</label>
      <button type="button" onClick={()=>select(false)}>Supprimer la sélection</button>
      <button type="button" onClick={()=>select(true)}>Supprimer tout</button>
    </div>
    {ids && <div className="rmc-card" role="dialog" aria-modal="true" aria-label="Supprimer les messages">
      <p>{ids.length} message(s) seront retirés de la correspondance reçue. Une archive est conservée ; les e-mails déjà reçus dans les boîtes ne sont pas supprimés.</p>
      <label>Mot de passe administrateur<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="rmc-delete-actions"><button type="button" disabled={busy||!ids.length||!password} onClick={remove}>Confirmer la suppression</button><button type="button" disabled={busy} onClick={()=>{setIds(null);setPassword("");}}>Annuler</button></div>
    </div>}
    {children}
  </form>;
}
