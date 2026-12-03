'use strict';
const PDFDocument = require('pdfkit');

module.exports = function handler(req, res) {
  if (!['GET','HEAD'].includes(req.method)) {
    res.setHeader('Allow','GET, HEAD');
    return res.status(405).end('Méthode non autorisée');
  }
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition','inline; filename="PF-Nettoyage-Guide-Interventions-Urgentes.pdf"');
  res.setHeader('Cache-Control','no-cache, no-store, must-revalidate');
  if (req.method === 'HEAD') return res.status(200).end();

  const doc = new PDFDocument({
    size:'A4', autoFirstPage:false, margin:0,
    info:{Title:'Guide des interventions urgentes - PF Nettoyage',Author:'PF Nettoyage - Facility Services',Subject:'Prestations, conditions et règlement des interventions urgentes'}
  });
  doc.pipe(res);
  const W=595.28,H=841.89,L=52,R=543,CW=491;
  const N='#0F2D4F',N2='#0F2D4F',G='#4277A3',INK='#24354A',MID='#667486',PALE='#E9F4FB',BORDER='#D6E3EC',WHITE='#FFFFFF';
  function txt(t,x,y,w,size=10,color=INK,font='Helvetica',opts={}) {
    doc.fillColor(color).font(font).fontSize(size).text(t,x,y,{width:w,lineGap:2,...opts});
  }
  function rule(y){doc.strokeColor(BORDER).lineWidth(.8).moveTo(L,y).lineTo(R,y).stroke();}
  function pageBase(num,label){
    doc.addPage({size:'A4',margin:0});
    doc.rect(0,0,W,12).fill(G);
    doc.rect(0,12,W,102).fill(N);
    txt('PF NETTOYAGE',L,33,280,18,WHITE,'Helvetica-Bold');
    txt('F A C I L I T Y   S E R V I C E S',L,61,365,8.3,'#D5E7F7','Helvetica-Bold');
    txt(label,L,86,440,9.2,'#D9E2EC','Helvetica');
    rule(785);
    txt('PF NETTOYAGE  |  SUISSE ROMANDE',L,797,340,8,MID,'Helvetica-Bold');
    txt('VERSION DU 3 DÉCEMBRE 2026 - V3',L,813,340,7.2,MID,'Helvetica');
    txt(String(num).padStart(2,'0')+' / 02',477,797,65,8,MID,'Helvetica',{align:'right'});
  }
  function heading(title,y){doc.rect(L,y,3,18).fill(G);txt(title,L+13,y,460,13,N,'Helvetica-Bold');}
  function box(x,y,w,h,fill=PALE){doc.roundedRect(x,y,w,h,8).fill(fill);doc.roundedRect(x,y,w,h,8).lineWidth(.7).strokeColor(BORDER).stroke();}
  function row(t,desc,y){
    box(L,y,CW,49,PALE);
    doc.rect(L,y,5,49).fill(G);
    txt(t,L+18,y+10,178,10.3,N,'Helvetica-Bold');
    txt(desc,L+199,y+9,276,9.4,INK);
  }

  // PAGE 1 - Services et aperçu client
  pageBase(1,'GUIDE DES INTERVENTIONS URGENTES / CONTACTS & PRESTATIONS');
  txt('INTERVENTIONS URGENTES',L,138,CW,24,N,'Helvetica-Bold');
  txt('Un service prioritaire, une intervention encadrée.',L,174,CW,11,G,'Helvetica-Bold');
  doc.roundedRect(L,196,CW,116,8).fill(N2);
  txt('BESOIN D’UNE INTERVENTION RAPIDE ?',L+16,209,CW-32,14,WHITE,'Helvetica-Bold');
  txt('TÉLÉPHONE',L+16,235,210,8.8,'#D5E7F7','Helvetica-Bold');
  txt('+41 79 967 02 95',L+16,251,218,16,WHITE,'Helvetica-Bold',{link:'tel:+41799670295'});
  txt('Contacter par WhatsApp',300,233,225,10.8,WHITE,'Helvetica-Bold',{link:'https://wa.me/41799670295'});
  txt('E-mail : pfnettoyage@gmail.com',300,253,225,9.8,WHITE,'Helvetica-Bold',{link:'mailto:pfnettoyage@gmail.com'});
  txt('Devis : devis@pfnettoyage.ch',300,271,225,9.8,WHITE,'Helvetica-Bold',{link:'mailto:devis@pfnettoyage.ch'});
  txt('Demandes possibles 7j/7. Intervention après confirmation.',L+16,291,CW-32,9.8,'#DCE6F0');
  txt('Nettoyage, fin de bail, débarras, évacuation et déménagement en Suisse romande. Des prestations peuvent être combinées selon votre besoin, sous réserve de disponibilité et de sécurité.',L,329,CW,10.2,INK,'Helvetica',{lineGap:3});
  heading('SITUATIONS PRISES EN CHARGE',380);
  row('Fin de bail imminente','État des lieux proche ou remise rapide des clés.',410);
  row('Sinistre / dégât d’eau','Nettoyage et remise en état, après vérification des conditions de sécurité.',464);
  row('Débarras urgent','Évacuation d’encombrants et libération de locaux.',518);
  row('Déménagement imprévu','Départ imprévu ou logement à libérer rapidement.',572);
  row('Prestations combinées','Transport de meubles, débarras et nettoyage final selon le besoin.',626);
  box(L,698,CW,65,PALE);
  txt('IMPORTANT',L+16,708,CW-32,9.4,N,'Helvetica-Bold');
  txt('Une demande qualifiée d’urgente par le client ne constitue pas automatiquement une urgence légale autorisant le travail de nuit, du dimanche ou des jours fériés.',L+16,726,CW-32,9,INK);

  // PAGE 2 - Règlement, demandes et contacts
  pageBase(2,'GUIDE DES INTERVENTIONS URGENTES / CONDITIONS D’INTERVENTION');
  txt('VOTRE DEMANDE, EN 3 ÉTAPES',L,138,CW,21,N,'Helvetica-Bold');
  txt('Devis gratuit et sans engagement.',L,172,CW,11,G,'Helvetica-Bold');
  const steps=[
    ['01','Décrire le besoin','Précisez la prestation, le lieu, la situation et le créneau souhaité.'],
    ['02','Recevoir une proposition','Nous vérifions les disponibilités et vous présentons une proposition.'],
    ['03','Confirmer l’intervention','Validez les prestations, le prix et le créneau avec PF Nettoyage.']
  ];
  const stepW=(CW-24)/3;
  steps.forEach(([n,title,description],i)=>{
    const x=L+i*(stepW+12);
    box(x,209,stepW,108,PALE);
    txt(n,x+13,221,stepW-26,16,G,'Helvetica-Bold');
    txt(title,x+13,246,stepW-26,9.7,N,'Helvetica-Bold');
    txt(description,x+13,268,stepW-26,9.1,INK);
  });
  heading('LES 5 CONDITIONS ESSENTIELLES',337);
  const conditions=[
    ['01  DISPONIBILITÉS & PRIORITÉ','Demandes possibles 7j/7. La prise en charge dépend de l’urgence réelle, des disponibilités et des conditions de sécurité.'],
    ['02  CONFIRMATION OBLIGATOIRE','L’intervention est confirmée après validation des disponibilités par PF Nettoyage et accord du client sur les prestations, le prix et le créneau.'],
    ['03  TARIFS & DEVIS','Le devis est gratuit et sans engagement. Prestations, frais de déplacement et majorations éventuelles sont annoncés pour accord avant l’intervention.'],
    ['04  TRAVAIL DE NUIT, DIMANCHE & JOURS FÉRIÉS','Les autorisations, dérogations ou exemptions applicables doivent être vérifiées avant toute planification.'],
    ['05  SÉCURITÉ & ACCÈS','Vérification des accès, du stationnement, de la manutention, des équipements et des conditions sur place.']
  ];
  let y=367;
  for(const [n,d] of conditions){
    box(L,y,CW,53,PALE);
    txt(n,L+15,y+8,CW-30,9.5,N,'Helvetica-Bold');
    txt(d,L+15,y+25,CW-30,9.1,INK);
    y+=61;
  }
  txt('Une demande ne réserve pas automatiquement un créneau.',L,676,CW,9.1,MID);
  doc.roundedRect(L,697,CW,63,8).fill(N2);
  txt('CONTACT PRIORITAIRE',L+15,706,160,9.2,'#D5E7F7','Helvetica-Bold');
  txt('+41 79 967 02 95',L+15,724,190,11.1,WHITE,'Helvetica-Bold',{link:'tel:+41799670295'});
  txt('WhatsApp',265,724,70,10.3,WHITE,'Helvetica-Bold',{link:'https://wa.me/41799670295'});
  txt('pfnettoyage@gmail.com',343,716,182,9.3,WHITE,'Helvetica-Bold',{align:'right',link:'mailto:pfnettoyage@gmail.com'});
  txt('www.pfnettoyage.ch',343,734,182,8.9,'#DCE6F0','Helvetica',{align:'right',link:'https://www.pfnettoyage.ch'});
  doc.end();
};
