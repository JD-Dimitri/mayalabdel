import {NextResponse} from "next/server";
import {isAdmin,sameOrigin} from "@/lib/gestion/http";
import {verifyPassword} from "@/lib/admin-auth";
import {deleteMessages} from "@/lib/messages";
export async function POST(request) {
  if(!(await isAdmin())) return NextResponse.json({error:"Non autorisé"},{status:401});
  if(!sameOrigin(request)) return NextResponse.json({error:"Origine refusée"},{status:403});
  const body=await request.json().catch(()=>null);
  if(!body || !Array.isArray(body.ids) || !body.ids.length || body.ids.length>5000 || body.ids.some(id=>typeof id!=="string")) return NextResponse.json({error:"Sélection invalide"},{status:400});
  if(!verifyPassword(String(body.password || ""))) return NextResponse.json({error:"Mot de passe administrateur incorrect"},{status:403});
  try {return NextResponse.json({ok:true,deleted:deleteMessages(body.ids)});}catch{return NextResponse.json({error:"Suppression impossible ; les messages sont conservés."},{status:500});}
}
