/* ---------- vos sociétés : import, score avec la même grille, export CSV ---------- */
var CLE_PERSO="vigie-perso-v1";
var COLONNES=[["company","Société",/^(societe|entreprise|company|nom)$/],["signal","Signal",/^(signal|actualite|evenement|titre|news)/],["date","Date",/^(date|publie)/],["sector","Secteur",/^(secteur|activite|industry)/],["size","Effectif",/^(effectif|salaries|taille|size)/],["city","Ville",/^(ville|zone|region|pays|city)/],["contact_name","Décideur",/^(decideur|contact|nom du contact)/],["contact_role","Fonction",/^(fonction|poste|role)/],["contact_email","E-mail",/^(e-?mail|adresse)/],["url","Source",/^(source|lien|url)/]];
function sansAccent(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").trim()}
/** Découpe un CSV (point-virgule, tabulation ou virgule), guillemets compris. */
function lireCsv(texte){
  var t=String(texte||"").replace(/^\ufeff/,"").replace(/\r\n?/g,"\n"),un=t.split("\n")[0]||"",sep=un.indexOf("\t")>=0?"\t":un.indexOf(";")>=0?";":",",rows=[],row=[],v="",q=false;
  for(var i=0;i<t.length;i++){var c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}
    else if(c==='"'&&!v.trim()){q=true;v=""}else if(c===sep){row.push(v.trim());v=""}else if(c==="\n"){row.push(v.trim());rows.push(row);row=[];v=""}else v+=c}
  row.push(v.trim());rows.push(row);
  return rows.filter(function(r){return r.some(Boolean)});
}
function lireSocietes(texte){
  var rows=lireCsv(texte);if(!rows.length)return[];
  var ordre=rows[0].map(function(h){var k=COLONNES.filter(function(c){return c[2].test(sansAccent(h))})[0];return k?k[0]:null}),entete=ordre.indexOf("company")>=0&&ordre.filter(Boolean).length>=2;
  if(entete)rows.shift();else ordre=COLONNES.map(function(c){return c[0]});
  return rows.map(function(r){var o={};ordre.forEach(function(k,i){if(k&&r[i])o[k]=r[i]});return o}).filter(function(o){return o.company});
}
function lireDate(s){
  var m;s=String(s||"").trim();if(!s)return null;
  if((m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/)))s=m[3]+"-"+("0"+m[2]).slice(-2)+"-"+("0"+m[1]).slice(-2);
  var d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+"T09:00:00":s);return isNaN(d)?null:d.toISOString();
}
/** Applique la grille : adéquation sur 40, besoin sur 60. Un point sans preuve vaut zéro. */
function noter(o,cfg){
  var texte=[o.signal,o.sector,o.city].filter(Boolean).join(". "),plat=sansAccent(texte+" "+o.company),t=cfg.targets,d=[],src=o.url||"votre import";
  var a=function(axe,critere,points,max,preuve){d.push({axe:axe,critere:critere,points:points,max:max,preuve:preuve,source:src})};
  var trouve=function(l){return(l||[]).filter(function(k){return k&&plat.indexOf(sansAccent(k))>=0})[0]};
  var sec=trouve(t.sectors);a("fit","Secteur cible",sec||!t.sectors.length?15:0,15,sec?"« "+sec+" » présent dans vos données":t.sectors.length?"secteur absent de vos données ou hors cible":"aucun secteur imposé");
  var geo=trouve(t.geos);a("fit","Zone géographique",geo||!t.geos.length?10:0,10,geo?geo:t.geos.length?"hors des zones choisies":"aucune zone imposée par l'espace");
  var n=parseInt(String(o.size||"").replace(/\s/g,""),10),dans=n>=(t.size_min||0)&&n<=(t.size_max||1e9);a("fit","Taille de la société",dans?10:0,10,isNaN(n)?"effectif non renseigné":n+" salariés (cible : "+t.size_min+" à "+t.size_max+")");
  a("fit","Décideur identifié",o.contact_name?5:0,5,o.contact_name?o.contact_name+(o.contact_role?", "+o.contact_role:""):"aucun décideur renseigné");
  var sg=cfg.signals.filter(function(g){return g.active!==false&&g.keywords.some(function(k){return sansAccent(o.signal).indexOf(sansAccent(k))>=0})}).sort(function(x,y){return y.weight-x.weight})[0];
  a("need","Type de signal : "+(sg?sg.label:"non reconnu"),sg?sg.weight:0,30,sg?o.signal:"aucun mot-clé de vos signaux dans la phrase");
  var iso=lireDate(o.date),age=iso?Math.floor((Date.now()-new Date(iso))/864e5):null;
  a("need","Fraîcheur",age===null||age<0?0:age<=14?15:age<=30?10:age<=45?5:0,15,age===null?"date non renseignée":age<0?"date dans le futur":age===0?"aujourd'hui":"il y a "+age+" jours");
  var ech=(o.signal||"").match(/\b(d'ici|avant|en|au) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|printemps|20\d\d)[^.,;]*/i);a("need","Échéance annoncée",ech?5:0,5,ech?ech[0]:"aucune échéance dans la phrase");
  var amp=(o.signal||"").match(/\d[\d\s.,]*\s*(millions?|M€|k€|€|m²|postes|emplois|personnes|salariés|sites|%)/i);a("need","Ampleur chiffrée",amp?5:0,5,amp?amp[0].trim():"aucun chiffre dans la phrase");
  var lien=(cfg.need_keywords||[]).filter(function(k){return sansAccent(o.signal).indexOf(sansAccent(k))>=0})[0];a("need","Lien direct avec l'offre",lien?5:0,5,lien?"« "+lien+" » dans la phrase":"aucun mot de l'offre dans la phrase");
  var somme=function(axe){return d.filter(function(x){return x.axe===axe}).reduce(function(s,x){return s+x.points},0)},f=somme("fit"),b=somme("need"),tot=f+b,th=cfg.thresholds;
  return{detail:d,fit:f,need:b,total:tot,tier:tot>=th.a?"A":tot>=th.b?"B":tot>=th.c?"C":"D",signal:sg||null,date:iso};
}
function importer(texte,garder){
  var liste=lireSocietes(texte),cfg=M.state.workspaces[0].config,exclu=0,double=0,ajout=0;
  if(!liste.length)refus("Aucune société lue. Mettez une société par ligne.");if(liste.length>500)refus("500 sociétés au maximum par import.");
  if(!garder){M.leads=[];M.events={};M.journal=[];M.crm.companies=[];M.crm.contacts=[];M.crm.deals=[];M.crm.tasks=[];M.crm.acts=[];M.suggestions=[]}
  var id=M.leads.reduce(function(m,l){return Math.max(m,l.id)},0);
  liste.forEach(function(o){
    var k=cKey(o.company);
    if(cfg.exclusions.companies.some(function(c){return cKey(c)===k})||cfg.exclusions.keywords.some(function(w){return sansAccent(o.signal).indexOf(sansAccent(w))>=0})){exclu++;return}
    if(M.leads.some(function(l){return cKey(l.company)===k})){double++;return}
    var s=noter(o,cfg),nom=(o.contact_name||"").split(" ")[0],hi=nom?"Bonjour "+nom+", ":"Bonjour, ",phrase=(o.signal||"").replace(/[ .]+$/,""),peremption=s.signal&&s.date?new Date(new Date(s.date).getTime()+s.signal.shelf_days*864e5):null;
    var l={id:++id,company:o.company,company_key:k,signal_type:s.signal?s.signal.type:"",signal_title:phrase||"Aucun signal renseigné",signal_summary:phrase,signal_quote:phrase,signal_url:/^https?:\/\//.test(o.url||"")?o.url:"",signal_source:/^https?:\/\//.test(o.url||"")?o.url.split("/")[2]:(o.url||"votre import"),signal_date:s.date,extraction:"import",step:1,fit:s.fit,need:s.need,total:s.total,tier:s.tier,score_detail:s.detail,contact_name:o.contact_name||null,contact_role:o.contact_role||null,contact_email:o.contact_email||null,email_status:o.contact_email?"saisi":"inconnu",email_note:o.contact_email?"adresse fournie dans votre import":"",contact_source:"import",draft_warnings:[],created_at:mNow(),expires_at:peremption?peremption.toISOString():null,_text:[o.signal,o.size,o.city].join(" "),events:[]};
    if(phrase){mTemplate(l,1);if(!/^https?:/.test(o.url||""))l.draft_body=l.draft_body.replace("J'ai lu dans "+l.signal_source+" : « "+phrase+" »","J'ai noté cette actualité : « "+phrase+" »");mWarn(l);
      l.draft_call=hi+cfg.tone.sender_name+(cfg.tone.sender_company?" de "+cfg.tone.sender_company:"")+". Je vous appelle pour une raison précise : « "+phrase+" ». "+cfg.value_prop+" Est-ce le bon moment pour en parler deux minutes ?";
      l.draft_linkedin=hi+"j'ai vu que « "+phrase+" ». "+cfg.value_prop+" Ouvert à un échange ?"}
    var perime=peremption&&peremption<new Date();
    l.status=perime?"expire":!phrase||s.total<cfg.thresholds.c?"ecarte":s.total<cfg.thresholds.b?"observe":"a_valider";
    M.leads.push(l);mEv(l.id,"moteur","importé","score "+s.total+" sur 100");ajout++;
  });
  M.state.perso=true;garderPerso();S.i=0;
  return{ajoutees:ajout,a_valider:M.leads.filter(function(l){return l.status==="a_valider"}).length,exclues:exclu,doublons:double};
}
function garderPerso(){if(!M||!M.state.perso)return;try{localStorage.setItem(CLE_PERSO,JSON.stringify(M))}catch(e){}}
function reprendrePerso(){try{var x=JSON.parse(localStorage.getItem(CLE_PERSO)||"null");return x&&x.state&&x.state.perso&&Array.isArray(x.leads)?x:null}catch(e){return null}}
function oublierPerso(){try{localStorage.removeItem(CLE_PERSO)}catch(e){}}
function simule(){return MOCK&&!(S.st&&S.st.perso)}

/** Une cellule qui commence par = + - @ serait exécutée comme formule par un tableur : on la neutralise. */
function cellule(v){v=v==null?"":String(v);if(/^[=+\-@\t]/.test(v))v="'"+v;return/[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csvLeads(liste){
  var C=[["Société","company"],["Score","total"],["Rang","tier"],["Statut","status"],["Signal","signal_title"],["Type",function(l){return sig(l.signal_type)}],["Date",function(l){return(l.signal_date||"").slice(0,10)}],["Décideur","contact_name"],["Fonction","contact_role"],["E-mail","contact_email"],["Objet","draft_subject"],["Message","draft_body"],["Accroche d'appel","draft_call"],["Source","signal_url"]];
  return"\ufeff"+[C.map(function(c){return c[0]})].concat(liste.map(function(l){return C.map(function(c){var v=typeof c[1]==="function"?c[1](l):c[1]==="status"?STATUS[l.status]||l.status:l[c[1]];return v})})).map(function(r){return r.map(cellule).join(";")}).join("\r\n");
}
function telecharger(nom,texte){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([texte],{type:"text/csv;charset=utf-8"}));a.download=nom;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},2000)}

var EXEMPLE_IMPORT="Société;Signal;Date;Secteur;Effectif;Ville;Décideur;Fonction;E-mail\n";
function panneauImport(){
  var j=function(n){return new Date(Date.now()-n*864e5).toLocaleDateString("fr-FR")},ex=EXEMPLE_IMPORT+"Atelier Rive;Atelier Rive ouvre un entrepôt et va recruter 40 personnes d'ici mars;"+j(4)+";logistique;120;Lyon;Ana Roche;Directrice des opérations;ana.roche@atelier-rive.example";
  return'<form class="card" id="importLeads"><div><h1 class="h2">Importer mes sociétés</h1><p class="note" style="margin-top:6px">Une société par ligne, avec la phrase qui justifie de l\'appeler maintenant. Vigie note chaque ligne avec votre grille et prépare les messages. Tout reste dans ce navigateur.</p></div><label class="f"><span>Collez depuis un tableur, ou choisissez un fichier CSV</span><textarea id="imp_leads" data-nosave="1" rows="6" spellcheck="false" placeholder="'+esc(ex)+'"></textarea></label><div class="actions"><button class="btn primary" type="submit">Noter ces sociétés</button><label class="btn" for="imp_file" style="cursor:pointer">Choisir un fichier</label><input id="imp_file" type="file" accept=".csv,.txt,text/csv" data-nosave="1" class="sr"><button class="link" type="button" data-impex="1">Remplir avec un exemple</button><button class="link" type="button" data-impclose="1">Annuler</button></div><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="imp_keep" data-nosave="1"> Garder aussi les sociétés déjà présentes</label><p class="note">La note dépend de votre offre et de vos cibles : réglez-les dans Réglages avant l\'import.</p></form>';
}
document.addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b)return;
  if(b.dataset.impopen){S.imp=true;window.scrollTo(0,0);render();var t=$("imp_leads");if(t)t.focus()}
  if(b.dataset.impclose){S.imp=false;render()}
  if(b.dataset.impex){$("imp_leads").value=$("imp_leads").placeholder}
  if(b.dataset.export){telecharger("vigie-leads.csv",csvLeads(S.filter?by(S.filter):S.leads));toast("Export téléchargé.")}
});
document.addEventListener("change",function(e){
  if(e.target.id!=="imp_file"||!e.target.files[0])return;
  var r=new FileReader();r.onload=function(){$("imp_leads").value=r.result};r.onerror=function(){fail(new Error("Fichier illisible."))};r.readAsText(e.target.files[0]);
});
document.addEventListener("submit",function(e){
  if(e.target.id!=="importLeads")return;e.preventDefault();
  api("/api/leads/import",{text:$("imp_leads").value,garder:$("imp_keep").checked}).then(function(r){
    S.imp=false;S.filter="";S.tab=r.a_valider?"today":"leads";
    toast(r.ajoutees+" société"+(r.ajoutees>1?"s":"")+" notée"+(r.ajoutees>1?"s":"")+", "+r.a_valider+" à valider"+(r.exclues?", "+r.exclues+" exclue(s)":"")+(r.doublons?", "+r.doublons+" en double":"")+".",null,null,6000);
    return refresh();
  }).catch(fail);
});
