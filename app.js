'use strict';
const $=sel=>document.querySelector(sel);
const root=$('main'), modal=$('dialog');
const portal='https://ttdevasthanams.ap.gov.in/';
const shapes={
 globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 12h18"/>',
 external:'<path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M14 3h7v7M21 3 10 14"/>',
 down:'<path d="m6 9 6 6 6-6"/>',next:'<path d="m9 6 6 6-6 6"/>',prev:'<path d="m15 6-6 6 6 6"/>',
 book:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>',
 timer:'<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 8v4l3 1m2-7 2-2"/>',
 play:'<path d="M5 4Q5 2 7 3L20 11Q21 12 20 13L7 21Q5 22 5 20Z" fill="currentColor" stroke="none"/>',
 check:'<path d="m5 12 4 4 10-10"/>',
 shield:'<path d="M12 2c3 2 6 3 9 3v6c0 5-4 9-9 11-5-2-9-6-9-11V5c3 0 6-1 9-3Z"/><path d="m8 12 3 3 5-6"/>',
 info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.2"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
 bulb:'<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8ZM10 21h4"/>',
 minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14M12 5v14"/>',
 person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
 reload:'<path d="M3 4v6h6M4 9a8.5 8.5 0 1 1 .5 7"/>',
};
function icon(name){return `<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</svg>`}
function loadSetting(key,def){try{return JSON.parse(localStorage.getItem('darshan-v1-'+key))??def}catch{return def}}
function saveSetting(key,val){try{localStorage.setItem('darshan-v1-'+key,JSON.stringify(val));return true}catch{return false}}
let te=loadSetting('te',false), timed=false, run=null, tickId=null, screen='practice', pending=null;
// Official release times are editorial data from the TTD notice dated 12 Dec 2026.
// Rehearsals use yesterday-relative dates and the same IST clock times before each release.
const RELEASES=[
 {actual:'2026-12-24T10:00:00+05:30',hour:10},
 {actual:'2026-12-22T10:00:00+05:30',hour:10},
 {actual:'2026-12-19T10:00:00+05:30',hour:10,close:'2026-12-21T10:00:00+05:30'},
 {actual:'2026-12-24T15:00:00+05:30',hour:15},
 // Homam January quota release confirmed on TTD public dashboard, 20 Dec 2026.
 {actual:'2026-12-25T10:00:00+05:30',hour:10,homam:true}
];
const NOTICE_URL='https://news.tirumala.org/march-2027-darshan-and-accommodation-quota-details-_-%E0%B0%AE%E0%B0%BE%E0%B0%B0%E0%B1%8D%E0%B0%9A%E0%B0%BF-%E0%B0%A8%E0%B1%86%E0%B0%B2-%E0%B0%A6%E0%B0%B0%E0%B1%8D%E0%B0%B6%E0%B0%A8-%E0%B0%AE%E0%B0%B0/';
const JOIN_WINDOW=120000,PREOPEN=120000,DAY=86400000,IST=19800000;
const timestamp=(ms,full=true)=>new Intl.DateTimeFormat(te?'te-IN':'en-IN',{timeZone:'Asia/Kolkata',...(full?{day:'numeric',month:'short',year:'numeric'}:{}),hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date(ms))+' IST';
function rehearsalFor(kind,now=Date.now()){
 const actual=Date.parse(RELEASES[kind].actual),last=actual-DAY;
 const day=Math.floor((now+IST)/DAY)*DAY-IST, today=day+RELEASES[kind].hour*3600000;
 const next=now<=today+JOIN_WINDOW?today:today+DAY;
 return next<=last?next:null
}
function saveQueue(value){try{if(value)sessionStorage.setItem('darshan-practice-queue-v3',JSON.stringify(value));else sessionStorage.removeItem('darshan-practice-queue-v3')}catch{}}
function restoreQueue(){try{const q=JSON.parse(sessionStorage.getItem('darshan-practice-queue-v3'));return q&&[0,1,2,3,4].includes(q.kind)&&Number.isFinite(q.release)&&Number.isFinite(q.joined)&&Number.isFinite(q.rank)&&q.rank>=1&&q.mode==='scheduled'&&typeof q.timed==='boolean'?q:null}catch{return null}}
let historyData=loadSetting('records',[]);
if(!Array.isArray(historyData))historyData=[];
historyData=historyData.filter(r=>r&&[0,1,2,3,4].includes(r.kind)&&Number.isFinite(r.seconds)&&Number.isFinite(r.when)&&!isNaN(new Date(r.when))).slice(0,40);
let localOk=saveSetting('te',te);
const t=(en,tel)=>te?tel:en, rupees=v=>'₹'+v.toLocaleString('en-IN');
const duration=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
const btn=(action,text,cls='btn',props='')=>`<button type="button" class="${cls}" data-action="${action}" ${props}>${text}</button>`;
const iconBtn=(a,i,title,off=false)=>btn(a,icon(i),'iconbtn',`title="${title}" aria-label="${title}" ${off?'disabled':''}`);
const guide=()=>t('Guided','సూచనలతో'), sprint=()=>t('Timed','సమయ పరిమితితో');
const startLabel=()=>t('Start practice','సాధన మొదలుపెట్టండి');
const services=()=>[
 [t('Special Entry Darshan','ప్రత్యేక ప్రవేశ దర్శనం'),t('Choose a ₹300 darshan slot and add pilgrim details.','₹300 దర్శనానికి సమయం ఎంచుకుని భక్తుల వివరాలు జోడించండి.')],
 [t('Arjitha Sevas','ఆర్జిత సేవలు'),t('Select a seva and check dates for direct booking.','నేరుగా బుక్ చేసుకునే సేవను, అందుబాటులో ఉన్న తేదీని ఎంచుకోండి.')],
 [t('Seva Electronic Dip','సేవా ఎలక్ట్రానిక్ డిప్'),t('Register for the lucky draw and explore both outcomes.','లక్కీ డిప్‌లో నమోదు చేసుకుని రెండు రకాల ఫలితాలు తెలుసుకోండి.')],
 [t('Accommodation','వసతి'),t('Choose a room and check-in time in Tirumala or Tirupati.','తిరుమల లేదా తిరుపతిలో గది, చేరుకునే సమయం ఎంచుకోండి.')],
 [t('Srinivasa Divyanugraha Visesha Homam','శ్రీనివాస దివ్యానుగ్రహ విశేష హోమం'),t('Practise booking one ₹1,600 couple ticket including Special Entry Darshan.','ప్రత్యేక ప్రవేశ దర్శనంతో పాటు దంపతులకు ₹1,600 టికెట్ బుకింగ్ సాధన చేయండి.')]
];
function official(label,cls='official'){return `<a class="${cls}" href="${portal}" target="_blank" rel="noopener noreferrer">${label} ${icon('external')}</a>`}
const serviceArt=i=>'art/service-'+i+'.webp';

// Original line-art pictograms for the service categories, not official TTD artwork.
const serviceGlyphs=[
 // Tirunamam: Vaishnava forehead mark, with a warm accent.
 '<path d="M11 8c0 17 5 26 13 30 8-4 13-13 13-30M17 10c0 12 2 20 7 25 5-5 7-13 7-25" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 10v16" stroke="#d99535" stroke-width="3" stroke-linecap="round"/>',
 // Diya/flame and offering hand.
 '<path d="M14 23h25c-2 7-7 10-13 10s-10-3-12-10Z" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round"/><path d="M26 8c4 5 6 9 2 12-5 3-9-2-7-6 1-2 3-4 5-6Z" fill="#d99535"/><path d="M5 40l8-7 7 3h8c2 0 3 1 3 3l-14 1M31 38l8-5c3-1 5 1 2 4l-10 8H17l-6 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
 // Electronic draw: ballot ticket entering a rounded offering vessel.
 '<path d="M8 26h32c0 9-6 16-16 16S8 35 8 26Z M13 25h22 M16 42h16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><rect x="17" y="7" width="15" height="18" rx="2" transform="rotate(-14 24 16)" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="m21 16 3 3 5-6" stroke="#d99535" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
 // Accommodation: two wings with central entry and room windows.
 '<path d="M5 41V20l12-8 7 5 7-5 12 8v21H5Z M17 41V25h14v16 M11 24v5 M11 34v2 M37 24v5 M37 34v2 M21 29h6" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 10h10" stroke="#d99535" stroke-width="2.8" stroke-linecap="round"/>',
 // Homam: stylized flame above a stepped altar.
 '<path d="M23 5c3 7 11 12 11 20 0 6-4 10-10 10s-11-4-11-10c0-5 3-8 5-10 0 4 2 5 4 5 4-3 3-9 1-15Z" fill="#d99535" stroke="#d99535" stroke-linejoin="round"/><path d="M10 34h28l-4 6H14l-4-6ZM8 40h32v5H8zM18 40h12" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>'
];
const serviceIcon=(i,cls='')=>`<span class="service-glyph ${cls}" data-service-icon="${i}" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false">${serviceGlyphs[i]}</svg></span>`;

const nav=()=>[['practice',t('Simulator','సిమ్యులేటర్')],['guide',t('Booking guide','బుకింగ్ గైడ్')],['progress',t('My progress','నా పురోగతి')]];
function header(){
 document.documentElement.lang=te?'te':'en';
 const links=nav().map(([id,label])=>btn('nav:'+id,label,'',screen===id?'aria-current="page"':'')).join('');
 const off=official(t('Official TTD site','టీటీడీ వెబ్‌సైట్'));
 $('header').innerHTML=`<div class="wrap across menu">
 ${btn('nav:practice','<img src="lotus.svg" alt="" width="43" height="42"><span>Darshan Practice</span>','brand')}
 <nav aria-label="${t('Main navigation','ప్రధాన మెనూ')}">${links}</nav>
 <div class="tools flex"><div class="lang-box">
 ${btn('lang',icon('globe')+(te?'తెలుగు':'English')+icon('down'),'language flex','aria-expanded="false" aria-controls="lang-options"')}
 <div hidden id="lang-options" class="lang-options">${[false,true].map(x=>btn('language:'+Number(x),(x?'తెలుగు':'English')+(x===te?icon('check'):''),'across',`aria-pressed="${x===te}" lang="${x?'te':'en'}"`)).join('')}</div></div>
 ${off}${btn('menu',icon('menu'),'nav-toggle iconbtn','aria-expanded="false" aria-label="'+t('Menu','మెనూ')+'"')}</div>
 <div class="mobile-link" hidden>${links}${off}</div></div>`;
 $('footer').innerHTML=`<div class="wrap across"><span>${t('Darshan Practice is an independent simulator, unaffiliated with TTD.','దర్శన్ ప్రాక్టీస్ స్వతంత్ర సిమ్యులేటర్. దీనికి టీటీడీతో సంబంధం లేదు.')}</span><div class="inline">${btn('help',t('How it works','ఎలా ఉపయోగించాలి'),'')}${btn('privacy',t('Privacy','గోప్యత'),'')}</div></div>`;
}
function home(){
 return `<section class="hero"><div class="wrap"><div class="hero-copy">
 <div class="flex eyebrow">${icon('shield')}${t('Practice only','సాధన కోసం మాత్రమే')}<span class="ornament"></span></div>
 <h1>${t('TTD Booking Simulator','టీటీడీ బుకింగ్ సిమ్యులేటర్')}</h1>
 <p>${t('Practise Tirumala darshan, seva and room bookings at your own pace. No real tickets or payments.','తిరుమల దర్శనం, సేవలు, వసతి బుకింగ్‌ను ముందుగా సాధన చేయండి. ఇక్కడ నిజమైన టికెట్లు, చెల్లింపులు ఉండవు.')}</p>
 </div></div></section>
 <section class="wrap home" aria-labelledby="services">
 <div class="across choice"><h2 id="services">${t('Choose a service','సేవను ఎంచుకోండి')}</h2>
 <div class="flex mode-box"><span class="mode-label" id="mode-label">${t('Practice mode','సాధన విధానం')}</span>
 <div class="modes" role="group" aria-labelledby="mode-label">${btn('mode:0',icon('book')+guide(),'','aria-pressed="'+!timed+'"')}${btn('mode:1',icon('timer')+sprint(),'','aria-pressed="'+timed+'"')}</div></div></div>
 <section class="release-note"><div class="across"><div><b>${t('Upcoming quota release schedule','రాబోయే కోటా విడుదల సమయాలు')}</b><p class="small muted">${t('Practise instantly without a queue, or join a scheduled rehearsal from 2 minutes before until 2 minutes after the listed IST time. Homam has a separate January quota.','క్యూ లేకుండా ఎప్పుడైనా సాధన చేయండి. నిర్ణీత భారత కాలమానానికి 2 నిమిషాల ముందు నుండి 2 నిమిషాల తర్వాత వరకు క్యూ సాధన చేయవచ్చు. హోమానికి జనవరి ప్రత్యేక కోటా ఉంటుంది.')}</p></div><a class="textbtn" href="${NOTICE_URL}" target="_blank" rel="noopener noreferrer">${t('March quota notice · 12 Dec','మార్చి కోటా ప్రకటన · డిసెం. 12')}</a></div></section>
 ${timed?`<div role="status" class="announce">${icon('timer')}${t('Once the booking form opens, you’ll have 90 seconds to reach the payment or registration result page. For darshan and rooms, the first slot you choose will fill up. Find a backup. This is a practice challenge only.','బుకింగ్ ఫారం తెరుచుకున్న తర్వాత 90 సెకన్లు. దర్శనం, వసతి సాధనలో మొదట ఎంచుకున్న సమయం నిండిపోతుంది. మరో సమయం ఎంచుకోండి. ఈ గడువు సాధన కోసం మాత్రమే.')}</div>`:''}
 <div class="services">${services().map(([name,copy],i)=>`<article class="service"><div class="card-copy"><div class="service-icon-wrap">${serviceIcon(i)}</div><h3>${name}</h3><p>${copy}</p>
 <div class="release-card"><div class="small muted">${RELEASES[i].homam?t('January 2027 quota release (IST)','జనవరి 2027 కోటా విడుదల (IST)'):t('March 2027 quota release (IST)','మార్చి 2027 కోటా విడుదల (IST)')}</div><b>${timestamp(Date.parse(RELEASES[i].actual))}</b>${RELEASES[i].close?`<p class="small muted">${t('Registration closes','నమోదు ముగింపు')} · ${timestamp(Date.parse(RELEASES[i].close))}</p>`:''}</div>
 ${btn('start:'+i,icon('play')+t('Practice now','ఇప్పుడే సాధన'),'action',`aria-label="${t('Practice now','ఇప్పుడే సాధన')} · ${name}"`)}
 ${rehearsalFor(i)!==null?`<button type="button" class="btn light rehearse" data-action="scheduled:${i}"><span>${t('Scheduled rehearsal','నిర్ణీత సమయ సాధన')}</span><small>${timestamp(rehearsalFor(i))}</small></button>`:`<p class="small muted no-rehearsal">${t('No upcoming rehearsal. Instant practice is available.','రాబోయే సాధన తేదీ లేదు. ఇప్పుడే సాధన చేయవచ్చు.')}</p>`}</div></article>`).join('')}</div>
 <div class="notice flex">${icon('info')}<span>${t('All dates and slots are simulated. For real bookings, visit the','ఇక్కడి తేదీలు, సమయాలు నమూనాలు మాత్రమే. నిజమైన బుకింగ్ కోసం ')} <a href="${portal}" target="_blank" rel="noopener noreferrer">${t('official TTD website','టీటీడీ అధికారిక వెబ్‌సైట్‌')}</a>${t('.','ను సందర్శించండి.')}</span></div>
 </section>`
}
function infoPage(){
 const tips=[
 [t('Before you start','మొదలుపెట్టే ముందు'),t('Open the official website and check the month, quota release time in IST and eligibility for your service. Have a second date in mind. In the simulator, Practice now opens booking immediately. The fictional queue is only for scheduled rehearsals.','అధికారిక వెబ్‌సైట్‌లో నెల, కోటా విడుదల సమయం, అర్హత వివరాలు చూసుకోండి. మరో తేదీనూ అనుకోండి. ఇక్కడ ఇప్పుడే సాధన ఎంచుకుంటే బుకింగ్ వెంటనే తెరుచుకుంటుంది. నిర్ణీత సమయ సాధనలో మాత్రమే నమూనా క్యూ ఉంటుంది.')],
 [t('Special Entry Darshan','ప్రత్యేక ప్రవేశ దర్శనం'),t('Choose the ₹300 special entry service. Select an available date and a slot for your whole group. Check the reporting time on the official confirmation before travelling.','₹300 ప్రత్యేక ప్రవేశ దర్శనం ఎంచుకోండి. మీ బృందం మొత్తానికి సరిపడే తేదీ, సమయం చూసుకోండి. ప్రయాణానికి ముందు అధికారిక రసీదులో రిపోర్టింగ్ సమయం చూడండి.')],
 [t('Direct seva or Electronic Dip?','నేరుగా బుకింగా, ఎలక్ట్రానిక్ డిప్పా?'),t('For direct sevas such as Kalyanotsavam, choose from the available dates. For an electronic dip such as Suprabhatam, you register first. A registration alone does not guarantee a ticket. Check the result and pay through TTD within the announced deadline only if selected.','కల్యాణోత్సవం వంటి సేవలకు అందుబాటులో ఉన్న తేదీని ఎంచుకోండి. సుప్రభాతం వంటి సేవలకు ముందుగా డిప్‌లో నమోదు చేసుకోవాలి. నమోదుతో టికెట్ ఖరారు కాదు. ఎంపికైతే టీటీడీ ప్రకటించిన గడువులోగా అధికారిక వెబ్‌సైట్‌లో చెల్లించండి.')],
 [t('Srinivasa Divyanugraha Visesha Homam','శ్రీనివాస దివ్యానుగ్రహ విశేష హోమం'),t('One ₹1,600 ticket for a couple includes Special Entry Darshan for both. Choose a date for the Homam at Alipiri, then check participant details and reporting instructions. TTD’s dashboard lists the January 2027 release for 25 December at 10 AM.','దంపతులకు ₹1,600 టికెట్‌లో ఇద్దరికీ ప్రత్యేక ప్రవేశ దర్శనం ఉంటుంది. అలిపిరి హోమం తేదీ, భక్తుల వివరాలు, హాజరు సూచనలు చూసుకోండి. టీటీడీ ప్రకారం జనవరి 2027 కోటా డిసెంబరు 25 ఉదయం 10 గంటలకు విడుదల అవుతుంది.')],
 [t('Accommodation','వసతి'),t('Check the town carefully. Tirupati is below the hills and Tirumala is on the hill. Allow enough travel time to reach the check-in point. A room reservation does not include darshan.','తిరుపతి కొండ కింద, తిరుమల కొండ పైన ఉంటాయి. సరైన ఊరు ఎంచుకోండి. గది తీసుకునే సమయానికి చేరుకునేలా ప్లాన్ చేసుకోండి. గది బుకింగ్‌లో దర్శనం ఉండదు.')],
 [t('Pilgrim details and payment','భక్తుల వివరాలు, చెల్లింపు'),t('On TTD’s site, check each name against the ID to be used, verify your choices and review the final amount. Keep the official confirmation and follow the reporting instructions. Never share an OTP with a booking agent.','టీటీడీ వెబ్‌సైట్‌లో ప్రతి పేరు గుర్తింపు పత్రంతో సరిపోల్చండి. తేదీ, సమయం, మొత్తం చూసుకోండి. అధికారిక రసీదు భద్రపరచి అందులోని సూచనలు పాటించండి. ఏజెంట్లకు ఓటీపీ చెప్పకండి.')]
 ];
 return `<section class="wrap inner"><div class="title-row across"><h1>${t('Booking guide','బుకింగ్ గైడ్')}</h1>${btn('nav:practice',startLabel())}</div><div class="panel stack"><p>${t('Use the simulator to learn the steps. TTD can change screens, rules and availability for each release.','దశలు తెలుసుకోవడానికి సాధన చేయండి. కోటాను బట్టి టీటీడీ తెరలు, నిబంధనలు, లభ్యత మారవచ్చు.')}</p>${tips.map(([a,b],i)=>`<details ${i===0?'open':''}><summary>${a}${icon('down')}</summary><p class="muted">${b}</p></details>`).join('')}
 <div class="flex wrapline">${official(t('Official TTD site','టీటీడీ వెబ్‌సైట్'),'inline textbtn')}<a class="inline textbtn" href="https://news.tirumala.org/" target="_blank" rel="noopener noreferrer">${t('TTD announcements','టీటీడీ ప్రకటనలు')} ${icon('external')}</a></div></div></section>`
}
function progress(){
 const data=historyData;
 return `<div class="wrap inner"><div class="title-row across"><h1>${t('My progress','నా పురోగతి')}</h1>${btn('nav:practice',startLabel())}</div>
 <section class="panel stack"><h2>${new Set(data.map(r=>r.kind)).size} / ${services().length} ${t('services practised','సేవలు పూర్తి')}</h2>
 <p class="muted">${localOk?t('Your last 40 completed practices stay in this browser. Only timed practices count towards your best time.','ఈ బ్రౌజర్‌లో చివరి 40 సాధనలు ఉంటాయి. సమయ పరిమితితో చేసిన సాధనలకు మాత్రమే ఉత్తమ సమయం చూపిస్తాం.'):t('Storage is unavailable. Your progress lasts until this page closes or refreshes.','రికార్డులు ఈ పేజీ రీఫ్రెష్ చేసే వరకు మాత్రమే ఉంటాయి.')}</p>
 ${services().map(([s],i)=>{const list=data.filter(r=>r.kind===i),best=list.filter(r=>r.timed).map(r=>r.seconds);return `<div class="record flex">${serviceIcon(i,"record-glyph")}<div><h3>${s}</h3><div class="muted small">${t('Completed','పూర్తి')} · ${list.length} &nbsp; ${t('Best time','ఉత్తమ సమయం')} · ${best.length?duration(Math.min(...best)):'—'}</div></div>${btn('start:'+i,t('Practise','సాధన'),'textbtn')}</div>`}).join('')}
 ${data.length?`<hr><div class="across"><b>${t('Recent sessions','ఇటీవలి సాధనలు')}</b>${btn('clear',t('Clear progress','రికార్డులు తొలగించండి'),'textbtn')}</div>${data.slice(0,5).map(r=>`<div class="across small"><span>${services()[r.kind][0]} · ${new Date(r.when).toLocaleDateString(te?'te-IN':'en-IN')}</span><b>${r.timed?sprint():guide()} · ${duration(r.seconds)}</b></div>`).join('')}`:''}</section></div>`
}

// Every scenario below is local. User-defined practice fields are transient; real IDs are not accepted.
const todayIST=new Date(Date.now()+19800000);
const names=[['Ravi Kumar','రవి కుమార్',34,'A17'],['Lakshmi Devi','లక్ష్మీ దేవి',32,'B24'],['Meena Rao','మీనా రావు',56,'C39'],['Suresh Rao','సురేష్ రావు',59,'D48'],['Padma Rani','పద్మా రాణి',28,'E55'],['Vijay Babu','విజయ్ బాబు',26,'F61']];
const st=()=>run.kind;
const isRoom=()=>st()===3, isDip=()=>st()===2, slotBased=()=>isRoom()||st()===0;
const isHomam=()=>st()===4;
const isPair=()=>isHomam()||st()===1&&run.choice===0;
function options(){
 return [
 [[t('Special Entry Darshan','ప్రత్యేక ప్రవేశ దర్శనం'),300]],
 [[t('Kalyanotsavam','కల్యాణోత్సవం'),1000],[t('Unjal Seva','ఊంజల్ సేవ'),200],[t('Arjitha Brahmotsavam','ఆర్జిత బ్రహ్మోత్సవం'),200]],
 [[t('Suprabhatam','సుప్రభాతం'),120],[t('Thomala Seva','తోమాల సేవ'),220],[t('Archana','అర్చన'),220]],
 [[t('Tirumala','తిరుమల'),500],[t('Tirupati','తిరుపతి'),500]],
 [[t('Srinivasa Divyanugraha Visesha Homam','శ్రీనివాస దివ్యానుగ్రహ విశేష హోమం'),1600]]
 ][st()]
}
const chosen=()=>options()[run.choice][0];
const cost=()=>isRoom()?[500,1000][run.room]:options()[run.choice][1]*(isPair()?1:run.count);
const times=()=>isRoom()?['12 AM – 6 AM','6 AM – 12 PM','12 PM – 6 PM','6 PM – 12 AM']:['7 AM','9 AM','11 AM','1 PM','3 PM','5 PM'];
const classes=()=>[t('Standard','సాధారణ గది'),t('Deluxe','డీలక్స్ గది')];
const seatWord=()=>isRoom()?t('Guests','అతిథులు'):t('Pilgrims','భక్తులు');
const countLimits=()=>isPair()?[2,2]:isRoom()?[2,6]:[1,st()===0?6:2];
const personCount=()=>isRoom()?2:run.count;
const fullDate=(d=1,m=run.month)=>isHomam()?new Date(2027,m,d,12):new Date(todayIST.getUTCFullYear(),todayIST.getUTCMonth()+m+3,d,12);
const maxMonth=()=>isHomam()?0:2;
const homamDetails=()=>t('Alipiri, Tirupati · Homam 9 AM–11 AM · includes Special Entry Darshan for both participants.','అలిపిరి, తిరుపతి · హోమం ఉదయం 9–11 గంటలు · ఇద్దరికీ ప్రత్యేక ప్రవేశ దర్శనం కలదు.');
const asDate=(d,what={day:'numeric',month:'short',year:'numeric'})=>d.toLocaleDateString(te?'te-IN':'en-IN',what);
const dateText=()=>run.days.map(d=>asDate(fullDate(d))).join(' · ');

const nextText=()=>t('Continue','కొనసాగించండి');
const sel=(action,values,current,desc)=>`<span class="select"><select aria-label="${desc}" data-field="${action}">${values.map((v,i)=>`<option value="${i}" ${current===i?'selected':''}>${v}</option>`).join('')}</select>${icon('down')}</span>`;
const disabled=when=>when?'disabled':'';
// Every browser uses the same synthetic demand for a service and release round.
// No connection to TTD and no actual visitor-count tracking.
function hash(seed,n){
 let x=(seed^Math.imul(n+1,0x9e3779b1))|0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return ((x^(x>>>15))>>>0)/4294967296
}
let curveCache=null;
function curve(q){
 const seed=(Math.floor(q.release/1000)^Math.imul(q.kind+1,17681))|0,key=q.release+':'+q.kind;
 if(curveCache?.key===key)return curveCache;
 const pre=[], arrivals=[], served=[], rates=[], backlog=[];
 let preTotal=0;
 for(let t=-120;t<0;t++){
  preTotal+=Math.floor(1+7*hash(seed,t+120)+12*Math.exp(t/28));
  pre.push(preTotal)
 }
 arrivals[0]=preTotal;served[0]=0;backlog[0]=preTotal;
 for(let i=0;i<900;i++){
  const burst= i<25?55+Math.floor(55*hash(seed,i+1000)):i<70?30+Math.floor(40*hash(seed,i+1000)):i<120?14+Math.floor(30*hash(seed,i+1000)):3+Math.floor(11*hash(seed,i+1000));
  // Processing throughput rises and drops in waves, independent of arrival intensity.
  const phase=i%48, rate=Math.max(7,Math.round((phase<10?13:phase<22?49:phase<34?23:64)*(0.7+0.6*hash(seed,1500+Math.floor(i/4)))));
  rates[i]=rate;arrivals[i+1]=arrivals[i]+burst;
  served[i+1]=Math.min(arrivals[i+1],served[i]+rate);
  backlog[i+1]=arrivals[i+1]-served[i+1]
 }
 curveCache={key,pre,arrivals,served,rates,backlog};return curveCache
}
function getRank(q){
 const c=curve(q),offset=(q.joined-q.release)/1000;
 if(offset<0){const x=Math.max(0,Math.min(119.9999,offset+120)),i=Math.floor(x),prev=i?c.pre[i-1]:0;return Math.floor(prev+(c.pre[i]-prev)*(x-i))+1}
 const x=Math.min(899.999,offset),i=Math.floor(x);return Math.floor(c.arrivals[i]+(c.arrivals[i+1]-c.arrivals[i])*(x-i))+1
}
function begin(kind,restored=null,scheduled=false){
 stopClock();screen='practice';
 const joined=Date.now(),release=scheduled?rehearsalFor(kind,joined):null;
 if(scheduled&&release===null){render(true);return}
 if(scheduled&&joined<release-PREOPEN){showRehearsal(kind,release);return}
 const queue=restored||(scheduled?{kind,release,joined,timed,mode:'scheduled'}:null);
 if(queue&&!restored)queue.rank=getRank(queue);
 run={kind,count:[1,2,1,2,2][kind],choice:0,room:0,month:0,days:[],general:{},photos:{},slot:-1,ids:[],step:0,agreed:false,pay:-1,outcome:-1,started:queue?null:joined,checkoutAt:null,fromQueue:!!queue,timed,expired:false,ended:false,alert:false,lost:null,profiles:[],queue};
 run.timed=queue?queue.timed:timed;timed=run.timed;saveQueue(queue);tickId=setInterval(clock,250);render(true);clock()
}
function showRehearsal(kind,release){
 modal.innerHTML=`<div class="stack"><h2 id="dialog-title">${t('Your next rehearsal','మీ తదుపరి సాధన')}</h2><b>${services()[kind][0]} · ${timestamp(release)}</b><p>${t('The waiting room accepts arrivals from two minutes before until two minutes after the listed rehearsal time. Return then, or practise now without waiting.','నిర్ణీత సమయానికి రెండు నిమిషాల ముందు నుండి రెండు నిమిషాల తర్వాత వరకు క్యూ తెరిచి ఉంటుంది. అప్పుడే తిరిగి రండి లేదా క్యూ లేకుండా ఇప్పుడే సాధన చేయండి.')}</p><div class="queue-dialog-actions flex wrapline">${btn('dismiss',t('Close','మూసివేయండి'),'btn light')}${btn('replay:'+kind,t('Practice now','ఇప్పుడే సాధన'))}</div></div>`;modal.showModal()
}
function queueStats(now=Date.now()){
 const q=run.queue,c=curve(q),offset=(now-q.release)/1000,preopen=offset<0;
 const index=Math.max(0,Math.min(899,Math.floor(offset))),fraction=Math.max(0,Math.min(1,offset-index));
 const admitted=preopen?0:Math.floor(c.served[index]+(c.served[index+1]-c.served[index])*fraction);
 const ahead=Math.max(0,q.rank-admitted-1),ready=!preopen&&admitted>=q.rank;
 const rate=c.rates[index],nextRate=c.rates[Math.min(899,index+1)];
 const estimated=ready?0:Math.max(1,Math.ceil((ahead+1)/Math.max(1,rate)+(preopen?-offset:0)));
 return {ahead,total:q.rank-1,left:estimated,ready,preopen,opens:Math.max(0,Math.ceil(-offset)),rate,nextRate,percent:ready?100:Math.max(0,Math.min(99,Math.floor((q.rank-ahead-1)/q.rank*100))),elapsed:Math.max(0,Math.floor((now-q.joined)/1000))}
}
function waitingRoom(){
 const q=queueStats();
 return `<section class="wrap exercise"><div class="across run-top"><span class="tag inline">${icon('shield')}${t('Practice only','సాధన మాత్రమే')}</span>${btn('exit',icon('close')+t('Leave queue','క్యూ నుండి బయటకు'),'textbtn')}</div>
 <div class="queue-shell"><aside class="queue-side"><img src="${serviceArt(st())}" alt=""><div><div class="queue-service-label">${serviceIcon(st(),"queue-glyph")}<span class="small">${t('Selected service','ఎంచుకున్న సేవ')}</span></div><h2>${services()[st()][0]}</h2><p>${t('Your turn will open automatically. Stay on this page.','మీ వంతు రాగానే బుకింగ్ తెర తెరుచుకుంటుంది. ఈ పేజీలో వేచి ఉండండి.')}</p></div></aside>
 <div class="panel queue-panel stack"><div class="across"><span class="queue-live"><i></i>${t('In virtual queue','వర్చువల్ క్యూలో ఉన్నారు')}</span><span class="small muted">FIFO · ${t('simulation','నమూనా')}</span></div>
 <h1>${t('Please wait for your turn','మీ వంతు కోసం వేచి ఉండండి')}</h1>
 <p class="muted">${t('The simulated queue admits pilgrims in arrival order. Watch your position move toward the front.','ఈ నమూనా క్యూలో వచ్చిన క్రమంలో భక్తులను అనుమతిస్తారు. మీ స్థానం ముందుకు కదులుతుంది.')}</p>
 <div class="queue-clock"><span id="queue-phase">${q.preopen?t('Release opens in','విడుదలకు మిగిలిన సమయం'):t('Estimated waiting time','అంచనా నిరీక్షణ సమయం')}</span><strong id="queue-time">${duration(q.preopen?q.opens:q.left)}</strong><div class="queue-bar"><progress id="queue-progress" aria-label="${t('Queue progress','క్యూ పురోగతి')}" max="100" value="${q.percent}"></progress><b id="queue-percent">${q.percent}%</b></div></div>
 <div class="queue-stats"><div><span>${t('Your position','మీ స్థానం')}</span><b id="queue-position">${(q.ahead+1).toLocaleString('en-IN')}</b></div><div><span>${t('People ahead','మీ ముందు ఉన్నవారు')}</span><b id="queue-ahead">${q.ahead.toLocaleString('en-IN')}</b></div><div><span>${t('Elapsed time','గడిచిన సమయం')}</span><b id="queue-elapsed">${duration(q.elapsed)}</b></div></div>
 <div class="queue-detail across"><div><span class="small muted">${t('Simulated release','నమూనా విడుదల')}</span><b>${timestamp(run.queue.release)}</b></div><div><span class="small muted">${t('Admitting / sec','సెకనుకు అనుమతులు')}</span><b id="queue-rate">${q.preopen?'—':q.rate}</b></div></div>
 <div class="callout">${icon('info')}<span>${t('Demand and processing rates are simulated, so the ETA can rise or fall. These are virtual pilgrims and example timings. No actual queue position or ticket is reserved.','రద్దీ, అనుమతుల వేగం నమూనాలు. అంచనా సమయం పెరగవచ్చు లేదా తగ్గవచ్చు. ఇవి కల్పిత భక్తులు, నమూనా సమయాలు. అసలు క్యూ స్థానం లేదా టికెట్ కేటాయించబడదు.')}</span></div>
 <p class="small muted">${run.timed?t('Your 90-second booking challenge starts after admission and ends before payment.','మీ వంతు వచ్చాక 90 సెకన్ల బుకింగ్ సాధన మొదలవుతుంది.'):t('Your booking stopwatch starts when the wait ends.','నిరీక్షణ ముగిసినప్పుడు సూచనలతో బుకింగ్ మొదలవుతుంది.')}</p></div></div></section>`
}
function stopClock(){clearInterval(tickId);tickId=null}
const elapsed=()=>Math.max(0,Math.floor(((run.checkoutAt??Date.now())-run.started)/1000));
const remaining=()=>Math.max(0,90-elapsed());
function clock(){
 if(!run||run.ended||run.expired)return;
 if(run.queue){
  const stats=queueStats();
  if(stats.ready){
   run.started=Date.now();
   run.queue=null;saveQueue(null);
   if(modal.open)modal.close();$('#updates').textContent=t('Your turn has arrived.','మీ వంతు వచ్చింది.');render(true);
  }else{
   const updates={'queue-time':duration(stats.preopen?stats.opens:stats.left),'queue-phase':stats.preopen?t('Release opens in','విడుదలకు మిగిలిన సమయం'):t('Estimated waiting time','అంచనా నిరీక్షణ సమయం'),'queue-rate':stats.preopen?'—':stats.rate.toLocaleString('en-IN'),'queue-position':(stats.ahead+1).toLocaleString('en-IN'),'queue-ahead':stats.ahead.toLocaleString('en-IN'),'queue-percent':stats.percent+'%','queue-elapsed':duration(stats.elapsed)};
   for(const [id,val] of Object.entries(updates)){const node=$('#'+id);if(node)node.textContent=val}
   if($('#queue-progress'))$('#queue-progress').value=stats.percent;
   return
  }
 }
 const elapsedEl=$('#booking-elapsed');if(elapsedEl)elapsedEl.textContent=duration(elapsed());
 if(!run.timed||run.checkoutAt!==null)return;
 const time=remaining(),clockEl=$('#time');
 if(clockEl){clockEl.textContent=duration(time);clockEl.parentElement.classList.toggle('urgent',time<=15)}
 if(!time){stopClock();run.expired=true;if(modal.open)modal.close();render(true)}
}
function finish(){
 if(!run||run.ended)return;
 if(run.timed&&run.checkoutAt===null&&!remaining()){clock();return}
 stopClock();run.ended=true;
 run.seconds=elapsed();
 historyData.unshift({kind:st(),when:Date.now(),timed:run.timed,seconds:run.seconds});
 historyData.length=Math.min(40,historyData.length);localOk=saveSetting('records',historyData);
 run.general={};run.profiles=[];run.ids=[];run.photos={};
 render(true)
}
function capacity(day){
 const d=fullDate(day).getDay();
 if(isDip())return !(run.choice===0||[2,3,4].includes(d))?'off':(day+run.month)%11===9?'unreleased':'open';
 const n=(day+3*run.month+run.choice*2+st())%11;
 return [2,6,0].includes(n)?'full':[4,7].includes(n)?'few':n===10?'off':n===9?'unreleased':'open'
}
function availabilityLabels(){return {open:t('Available','అందుబాటులో'),few:t('Filling fast','వేగంగా నిండుతున్నాయి'),full:t('Quota full','కోటా నిండింది'),unreleased:t('Not yet released','ఇంకా విడుదల కాలేదు'),off:t('Not available','అందుబాటులో లేదు')}}
function calendar(){
 const first=fullDate().getDay(),total=fullDate(0,run.month+1).getDate();
 const status=availabilityLabels();
 if(isDip())status.open=t('Eligible','ఎంచుకోవచ్చు');
 const weekdays=te?['ఆది','సోమ','మం','బుధ','గురు','శుక్ర','శని']:['Su','Mo','Tu','We','Th','Fr','Sa'];
 const days=Array.from({length:total},(_,i)=>{
  const d=i+1, state=capacity(d), on=run.days.includes(d), block=!['open','few'].includes(state)||(isDip()&&!on&&run.days.length===3);
  return btn('date:'+d,d,'day '+state,`aria-label="${asDate(fullDate(d))}, ${status[state]}" aria-pressed="${on}" ${disabled(block)}`)
 });
 return `<div class="cal"><div class="across month">${iconBtn('month:-1','prev',t('Previous month','మునుపటి నెల'),run.month===0)}<b>${asDate(fullDate(),{month:'long',year:'numeric'})}</b>${iconBtn('month:1','next',t('Next month','తర్వాతి నెల'),run.month===maxMonth())}</div>
 <div class="grid-days">${weekdays.map(d=>`<span>${d}</span>`).join('')}${'<span></span>'.repeat(first)}${days.join('')}</div>
 <div class="legend flex">${Object.entries(status).filter(([k])=>!isDip()||['open','unreleased','off'].includes(k)).map(([k,v])=>`<span><i class="${k}"></i>${v}</span>`).join('')}</div></div>`
}
function slotKey(n){return [run.choice,run.room,run.month,run.days[0],n].join('-')}
function slotStatus(i){
 if(!run.days.length||i<0||i>=times().length)return 'off';
 if(slotKey(i)===run.lost)return 'full';
 if(isRoom()?i===((run.days[0]+1)%4):i===(run.days[0]+2)%6||i===4&&run.count>2)return 'full';
 return (i+run.days[0])%4===0?'few':'open'
}
function slotOpen(i){return ['open','few'].includes(slotStatus(i))}
function slotSection(){
 if(!slotBased())return `<div class="datebox"><b>${isDip()?t('Preferred dates','ఎంచుకున్న తేదీలు'):t('Seva date','సేవ తేదీ')}</b><div>${dateText()||t('No date selected','తేదీ ఎంచుకోలేదు')}</div></div>`;
 const day=run.days[0];
 return `<div><b>${isRoom()?t('Check-in window','చేరుకునే సమయం'):t('Darshan time slot','దర్శన సమయం')}</b><p class="muted small">${day?dateText():t('Pick a date to see sample slots.','నమూనా సమయాల కోసం తేదీ ఎంచుకోండి.')}</p>
 ${run.alert?`<div class="warning" role="alert">${t('That slot just filled up. Choose another one.','ఆ సమయం ఇప్పుడే నిండిపోయింది. మరో సమయం ఎంచుకోండి.')}</div>`:''}
 <div class="slots ${isRoom()?'room':''}">${times().map((s,i)=>{const state=slotStatus(i),label=availabilityLabels()[state];return btn('slot:'+i,s, 'option slot-status '+state,`aria-label="${s}, ${label}" title="${label}" aria-pressed="${run.slot===i}" ${disabled(!slotOpen(i))}`)}).join('')}</div></div>`
}
function schedule(){
 const [min,max]=countLimits();
 const count=`<div class="across guests"><div><b>${seatWord()}</b><div class="muted small">${isPair()?t('One sample couple','ఒక జంట'):t('In this exercise','ఈ సాధనలో')+' · '+min+'–'+max}</div></div>
 <div class="flex stepsize">${min!==max?iconBtn('count:-1','minus',t('Remove one','ఒకరిని తగ్గించండి'),run.count<=min):''}<strong>${run.count}</strong>${min!==max?iconBtn('count:1','plus',t('Add one','ఒకరిని జోడించండి'),run.count>=max):''}</div></div>`;
 const category=isRoom()?t('Location','ప్రాంతం'):t('Seva','సేవ');
 const opt=st()&&!isHomam()?`<label><b>${category}</b>${sel('service',options().map(o=>o[0]),run.choice,category)}</label>`:'';
 const room=isRoom()?`<label><b>${t('Room type','గది రకం')}</b>${sel('room',classes().map((c,i)=>c+' · '+rupees([500,1000][i])),run.room,t('Room type','గది రకం'))}</label>`:'';
 const stay=isRoom()?'<div class="datebox"><b>'+t('Number of days','రోజుల సంఖ్య')+'</b><div>'+t('1 day (24 hours)','1 రోజు (24 గంటలు)')+'</div></div>':'';
 const heading=isDip()?t('Select up to 3 dates in one month','ఒక నెలలో 3 తేదీల వరకు ఎంచుకోండి'):isRoom()?t('Choose a check-in date','వచ్చే తేదీని ఎంచుకోండి'):t('Choose a date','తేదీని ఎంచుకోండి');
 return `<div class="schedule"><div><h3>${heading}</h3>${calendar()}</div><div class="stack choices">${opt}${room}${stay}${count}${isHomam()?'<div class="callout">'+homamDetails()+'</div>':''}${slotSection()}<div class="cost across"><span>${isDip()?t('Sample fee if selected','ఎంపికైతే నమూనా ధర'):t('Sample total','నమూనా మొత్తం')}</span><strong>${rupees(cost())}</strong></div></div></div>`
}

// User-defined practice details live only in the current run. No network or persistence.
const profileOptions=(i,field)=>field==='gender'?
 [t('Select','ఎంచుకోండి'),t('Male','పురుషుడు'),t('Female','స్త్రీ'),t('Other','ఇతరులు')]:
 [t('Select','ఎంచుకోండి'),t('Aadhaar Card (practice)','ఆధార్ కార్డు (సాధన)'),t('Passport (practice)','పాస్‌పోర్ట్ (సాధన)'),t('Other photo ID (practice)','ఇతర గుర్తింపు పత్రం (సాధన)')];
const profileFields=()=>[['name',t('Name as on ID','గుర్తింపు పత్రంలోని పేరు')],['age',t('Age','వయస్సు')],['gender',t('Gender','లింగం')],['type',t('Photo ID Proof','గుర్తింపు పత్రం రకం')]];
const generalFields=()=>{
 const out=[
 ['email',t('Email ID','ఈమెయిల్ ఐడీ'),'pilgrim@example.invalid'],
 ['country',t('Country','దేశం'),'India'],
 ['state',t('State / region','రాష్ట్రం / ప్రాంతం'),'Telangana'],
 ['city',t('City','నగరం'),'Hyderabad'],
 ['pin',t('PIN / postal code','పిన్ కోడ్'),'500001']
 ];
 if(isRoom())out.push(['phone',t('Mobile number (practice)','మొబైల్ నంబర్ (సాధన)'),'0000000000'],['address',t('Address','చిరునామా'),'Example Street 1']);
 if(isHomam())out.push(['gothram',t('Gothram','గోత్రం'),'Kashyapa']);
 return out
};
const escapeText=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const INDIAN_REGIONS=['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];
const outsideIndia='Outside India / Other region';
const regionOptions=()=>[t('Select state / union territory','రాష్ట్రం / కేంద్రపాలిత ప్రాంతం ఎంచుకోండి'),...INDIAN_REGIONS,outsideIndia];
const idRules=type=>type===1?{length:12,example:'012345678901',pattern:/^[01][0-9]{11}$/,numeric:true,hint:t('12 digits; start with 0 or 1 for practice.','12 అంకెలు; సాధన కోసం 0 లేదా 1 తో ప్రారంభించండి.')}:
 type===2?{length:8,example:'X0001234',pattern:/^[A-Z][0-9]{7}$/i,numeric:false,hint:t('8 characters: one letter and seven digits. Use an invented number.','8 అక్షరాలు: ఒక ఆంగ్ల అక్షరం, ఏడు అంకెలు. కల్పిత నంబరు ఇవ్వండి.')}:
 type===3?{length:25,example:'DEMO-12345',pattern:/^DEMO-[A-Z0-9]{1,20}$/i,numeric:false,hint:t('Use an invented code starting DEMO-.','DEMO-తో మొదలయ్యే కల్పిత కోడ్ ఇవ్వండి.')}:
 {length:0,example:'',pattern:/^$/,numeric:false,hint:t('Select an ID proof type first.','ముందుగా గుర్తింపు పత్రం రకం ఎంచుకోండి.')};
const fieldLimit=field=>({name:100,age:3,id:25,email:120,country:60,state:60,city:60,pin:12,phone:15,address:180,gothram:60}[field]||100);
const validField=(field,value,proofType=0)=>{
 const v=String(value??'').trim();
 if(!v||v.length>fieldLimit(field))return false;
 if(field==='email')return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
 if(field==='age')return /^\d{1,3}$/.test(v)&&Number(v)>=1&&Number(v)<=120;
 if(field==='pin')return /^india$/i.test(String(run.general.country||'').trim())?/^\d{6}$/.test(v):/^[A-Z0-9][A-Z0-9 -]{2,11}$/i.test(v);
 if(field==='phone')return /^\d{10,15}$/.test(v);
 if(field==='id')return !!proofType&&idRules(proofType).pattern.test(v);
 if(field==='state')return INDIAN_REGIONS.includes(v)||(v===outsideIndia&&!/^india$/i.test(String(run.general.country||'').trim()));
 if(field==='name'||field==='gothram'||field==='country'||field==='state'||field==='city')return /\p{L}/u.test(v);
 return true
};
const fieldError=(field,proofType=0)=>({
 email:t('Enter a valid practice email address.','సరైన నమూనా ఈమెయిల్ చిరునామా ఇవ్వండి.'),
 age:t('Enter an age from 1 to 120.','1 నుండి 120 వరకు వయస్సు నమోదు చేయండి.'),
 pin:t('Enter a valid postal code (6 digits for India).','సరైన పిన్ కోడ్ (భారత్‌లో 6 అంకెలు) ఇవ్వండి.'),
 phone:t('Enter 10–15 digits for a fictional phone number.','కల్పిత ఫోన్ నంబరుకు 10–15 అంకెలు ఇవ్వండి.'),
 id:idRules(proofType).hint
}[field]||t('Enter a practice value.','నమూనా విలువ ఇవ్వండి.'));
function readPractice(key){
 const [group,i,field]=key.split(':');
 return group==='general'?run.general[i]||'':field==='id'?run.ids[Number(i)]||'':run.profiles[Number(i)]?.[field]||''
}
function demoInput(key,label,placeholder,numeric=false){
 const field=key.split(':').at(-1),value=readPractice(key),valid=validField(field,value);
 if(field==='id'){
  const i=Number(key.split(':')[1]),type=run.profiles[i]?.type||0,rules=idRules(type),ok=validField('id',value,type);
  return '<label><span class="small">'+label+' *</span><input class="practice-input" data-demo="'+key+'" aria-label="'+escapeText(label)+'" value="'+escapeText(value)+'" maxlength="'+rules.length+'" autocomplete="off" autocorrect="off" spellcheck="false" '+(rules.numeric?'inputmode="numeric"':'autocapitalize="characters"')+' '+(!type?'disabled':'')+' data-matched="'+ok+'" placeholder="'+escapeText(rules.example)+'"><span class="field-result '+(ok?'success':'')+'">'+(ok?t('Valid','సరైనది'):'')+'</span><span class="small muted">'+rules.hint+'</span></label>'
 }
 if(field==='state')return '<label><span class="small">'+label+' *</span>'+sel('region',regionOptions(),Math.max(0,regionOptions().indexOf(value)),label)+'</label>';
 return `<label><span class="small">${label} *</span><input class="practice-input" data-demo="${key}" aria-label="${escapeText(label)}" value="${escapeText(value)}" maxlength="${fieldLimit(field)}" autocomplete="off" autocorrect="off" spellcheck="false" ${numeric?'inputmode="numeric"':field==='email'?'inputmode="email"':''} data-matched="${valid}" placeholder="${escapeText(placeholder)}"><span class="field-result ${valid?'success':''}">${valid?t('Valid','సరైనది'):''}</span></label>`
}
function generalForm(){
 return `<section class="form-section"><h3>${t('General details','సాధారణ వివరాలు')}</h3><div class="general-fields">${generalFields().map(([key,label,val])=>demoInput('general:'+key,label,val,key==='phone')).join('')}</div></section>`
}
function people(){
 return `<h2>${t('Pilgrim details','భక్తుల వివరాలు')}</h2>
 <div class="sample-note"><strong>${t('Practice only.','సాధన మాత్రమే.')}</strong> ${t('Enter your own fictional practice details. Examples are optional, not required. Do not enter real Aadhaar or passport numbers, payment details or photos. Data stays in this tab until the practice ends and is not submitted to TTD.','మీకు నచ్చిన కల్పిత వివరాలను నమోదు చేయండి. సూచించిన నమూనాలు తప్పనిసరి కావు. నిజమైన ఆధార్ లేదా పాస్‌పోర్ట్ నంబర్లు, చెల్లింపు వివరాలు లేదా ఫోటోలు ఇవ్వవద్దు. సమాచారం ఈ ట్యాబ్‌లో సాధన ముగిసే వరకు మాత్రమే ఉంటుంది.')}</div>
 ${generalForm()}
 ${isRoom()?'<p class="muted small">'+t('Enter details for two practice guests; occupant count is reviewed separately.','ఇద్దరు నమూనా అతిథుల వివరాలు నమోదు చేయండి; గది అతిథుల సంఖ్య విడిగా చూపిస్తాం.')+'</p>':''}
 ${Array.from({length:personCount()},(_,i)=>{
 return `<div class="idrow profile-row"><div class="flex"><div class="avatar">${icon('person')}</div><div><b>${t('Pilgrim','భక్తులు')} ${i+1}</b></div></div>
 <div class="profile-fields">
 ${demoInput('person:'+i+':name',t('Name as per ID proof','గుర్తింపు పత్రంలోని పేరు'),names[i][0])}
 ${demoInput('person:'+i+':age',t('Age','వయస్సు'),String(names[i][2]),true)}
 ${['gender','type'].map(field=>{
 const label=profileFields().find(([k])=>k===field)[1],selected=run.profiles[i]?.[field]||0;
 return `<label><span class="small">${label} *</span>${sel('profile:'+i+':'+field,profileOptions(i,field),selected,label+' · '+t('Pilgrim','భక్తులు')+' '+(i+1))}</label>`
 }).join('')}
 ${demoInput('person:'+i+':id',t('ID proof number (practice)','గుర్తింపు పత్రం నంబరు (సాధన)'),'')}
 ${isDip()?'<div class="photo-row"><div><b>'+t('Pilgrim photo (sample)','భక్తుల ఫోటో (నమూనా)')+'</b><p class="small muted">'+(run.photos[i]?t('Sample photo attached','నమూనా ఫోటో జోడించబడింది'):t('Attach the built-in fictional placeholder; no uploads.','కల్పిత నమూనా ఫోటో జోడించండి; అప్‌లోడ్ లేదు.'))+'</p></div>'+btn('photo:'+i,t(run.photos[i]?'Remove sample photo':'Attach sample photo',run.photos[i]?'నమూనా ఫోటో తొలగించండి':'నమూనా ఫోటో జోడించండి'),'btn light')+'</div>':''}
 </div></div>`
 }).join('')}`
}
function review(){
 const details=[[t('Service','సేవ'),chosen()],[isDip()?t('Preferred dates','ఎంచుకున్న తేదీలు'):t('Date','తేదీ'),dateText()]];
 if(isRoom())details.push([t('Room','గది'),classes()[run.room]+' · '+run.count+' '+t('occupants · 1 day (24 hours)','అతిథులు · 1 రోజు (24 గంటలు)')]);
 if(isHomam())details.push([t('Package','ప్యాకేజీ'),homamDetails()]);
 if(slotBased())details.push([isRoom()?t('Check-in','చేరుకునే సమయం'):t('Time slot','సమయం'),times()[run.slot]]);
 details.push([t('General details','సాధారణ వివరాలు'),generalFields().map(([key,label])=>label+': '+escapeText(run.general[key])).join('<br>')]);
 details.push([t('Pilgrim details','భక్తుల వివరాలు'),Array.from({length:personCount()},(_,i)=>[run.profiles[i]?.name,run.profiles[i]?.age,profileOptions(i,'gender')[run.profiles[i]?.gender],profileOptions(i,'type')[run.profiles[i]?.type],run.ids[i]].map(escapeText).join(' · ')).join('<br>')],[isDip()?t('Due on registration','నమోదు సమయంలో'):t('Simulated amount','నమూనా మొత్తం'),rupees(isDip()?0:cost())]);
 return `<h2>${isDip()?t('Check your dip registration','డిప్ నమోదు వివరాలు సరిచూడండి'):t('Review your selection','వివరాలు సరిచూడండి')}</h2><dl>${details.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <label class="consent flex"><input type="checkbox" id="agree" ${run.agreed?'checked':''}><span>${t('I checked the details and understand this is practice only.','వివరాలు సరిచూశాను. ఇది సాధన మాత్రమే అని అర్థమైంది.')}</span></label>`
}
function bookingResult(){
 return '<div class="booking-result"><div class="booking-result-icon">'+icon('check')+'</div><div><h2>'+t('Well done!','అభినందనలు!')+'</h2><p>'+t('Time taken from '+(run.fromQueue?'queue admission':'booking start')+' to '+(isDip()?'registration':'payment page'),run.fromQueue?'క్యూ ముగిసిన తర్వాత వివరాలు పూర్తి చేయడానికి పట్టిన సమయం':'బుకింగ్ ప్రారంభం నుండి పూర్తి చేయడానికి పట్టిన సమయం')+'</p><strong>'+duration(elapsed())+'</strong><p>'+t('All the best for your actual TTD booking! Govinda Govinda!','మీ అసలు టీటీడీ బుకింగ్ విజయవంతం కావాలని కోరుకుంటున్నాం! గోవిందా గోవిందా!')+'</p></div></div>'
}
function checkout(){
 const result=bookingResult(),dip=isDip();
 const outcome=dip?`<h2>${t('Practise a draw result','డిప్ ఫలితాన్ని సాధన చేయండి')}</h2>
 <p>${t('Registration is complete in this exercise. Pick either result to learn the next step.','నమూనా నమోదు పూర్తయింది. తదుపరి దశ తెలుసుకోవడానికి ఒక ఫలితం ఎంచుకోండి.')}</p>
 <div class="twocol">${[t('Selected','ఎంపికయ్యారు'),t('Not selected','ఎంపిక కాలేదు')].map((title,i)=>btn('outcome:'+i,title,'option',`aria-pressed="${run.outcome===i}"`)).join('')}</div>`:'';
 if(dip&&run.outcome===-1)return result+outcome;
 if(dip&&run.outcome===1)return result+outcome+`<p class="callout">${t('No payment is due. For a real draw, check the next registration window in TTD’s announcements.','చెల్లింపు అవసరం లేదు. తదుపరి నమోదు తేదీల కోసం టీటీడీ ప్రకటనలు చూడండి.')}</p>`;
 return result+outcome+(dip?`<p class="callout">${t('Sample allotment','నమూనా కేటాయింపు')} · ${chosen()} · ${asDate(fullDate(run.days[0]))}. ${t('If selected, pay within the deadline on the official portal.','ఎంపికైతే అధికారిక పోర్టల్‌లో గడువులోగా చెల్లించాలి.')}</p>`:'')+
 `<h2>${t('Simulate payment','చెల్లింపు సాధన')}</h2>
 <div class="cost across"><span>${t('Practice amount','నమూనా మొత్తం')}</span><strong>${rupees(cost())}</strong></div>
 <p class="muted">${t('Pick a method to rehearse the final step. No app will open and no money will move.','చివరి దశ కోసం ఒక పద్ధతి ఎంచుకోండి. ఏ యాప్ తెరుచుకోదు, డబ్బు చెల్లించనవసరం లేదు.')}</p>
 <div class="payopts">${['UPI',t('Card','కార్డు'),t('Net banking','నెట్ బ్యాంకింగ్')].map((v,i)=>btn('payment:'+i,'<i></i>'+v,'option',`aria-pressed="${run.pay===i}"`)).join('')}</div>`
}
function canAdvance(){
 if(run.step===0)return !!run.days.length&&(!slotBased()||run.slot!==-1);
 if(run.step===1)return generalFields().every(([key])=>validField(key,run.general[key]))&&Array.from({length:personCount()},(_,i)=>i).every(i=>validField('id',run.ids[i],run.profiles[i]?.type)&&validField('name',run.profiles[i]?.name)&&validField('age',run.profiles[i]?.age)&&[1,2,3].includes(run.profiles[i]?.gender)&&[1,2,3].includes(run.profiles[i]?.type)&&(!isDip()||!!run.photos[i]));
 if(run.step===2)return run.agreed;
 return isDip()?run.outcome===1||run.outcome===0&&run.pay!==-1:run.pay!==-1
}
function advanceLabel(){
 if(run.step===3&&isDip()&&run.outcome===-1)return t('Choose a result','ఫలితం ఎంచుకోండి');return run.step===3?(isDip()&&run.outcome===1?t('Finish practice','సాధన పూర్తి చేయండి'):t('Simulate payment','చెల్లింపు సాధన పూర్తి చేయండి')):run.step===2&&isDip()?t('Simulate registration','నమోదు సాధన'):nextText()
}

function advice(){
 return [[
 t('Choose an available or limited date, then pick a time. Keep a backup slot in mind for your group.','ఆకుపచ్చ లేదా పసుపు తేదీని, సమయాన్ని ఎంచుకోండి. మీ బృందం కోసం మరో సమయాన్నీ అనుకోండి.'),
 t('Check the seva and number of pilgrims. In this exercise Kalyanotsavam uses a single ticket for a couple.','సేవ, భక్తుల సంఖ్య తనిఖీ చేయండి. ఈ సాధనలో కల్యాణోత్సవానికి దంపతులిద్దరికీ ఒకే టికెట్ ఉంటుంది.'),
 t('Pick a seva and one or more possible dates. Registration only enters you into a draw.','సేవ, మీకు అనుకూలమైన తేదీలు ఎంచుకోండి. నమోదు చేస్తే డిప్‌లో పాల్గొంటారు.'),
 t('Check the town and arrival window. The sample rate is for one room and excludes deposits. A room does not include darshan.','ప్రాంతం, చేరుకునే సమయం చూసుకోండి. నమూనా ధర ఒక గదికి మాత్రమే. డిపాజిట్, దర్శనం ఇందులో ఉండవు.'),
 t('Select an available January date for one sample couple. The package includes Special Entry Darshan. Verify actual reporting and quota details with TTD.','ఒక నమూనా జంటకు జనవరిలో అందుబాటులో ఉన్న తేదీ ఎంచుకోండి. ప్రత్యేక ప్రవేశ దర్శనం ఇందులో ఉంటుంది. అసలు సమయం, కోటా వివరాలు టీటీడీతో నిర్ధారించండి.')
 ][st()],t('On the official portal, check the spelling of every name and the ID number against the document you will carry.','అధికారిక బుకింగ్‌లో ప్రతి పేరు, నంబరు మీ గుర్తింపు పత్రంతో సరిపోల్చండి.'),t('Check the date and all names before you continue. Use Back to correct your selection.','ప్రతి పేరు, తేదీ సరిగ్గా ఉన్నాయో చూడండి. మార్పుల కోసం వెనక్కి వెళ్లండి.'),t('Always check the official booking status before assuming a payment has secured a ticket or room.','చెల్లింపు తర్వాత టికెట్ లేదా గది ఖరారైందో లేదో అధికారిక వెబ్‌సైట్‌లో చూసుకోండి.')][run.step]
}
function completion(){
 const done=run.ended;
 const type=services()[st()][0];
 const takeaway=[t('Have a backup date and time ready for your entire group.','మీ బృందం కోసం మరో తేదీ, సమయం సిద్ధంగా ఉంచుకోండి.'),t('Verify the party size and reporting instructions for your chosen seva.','సేవకు అనుమతించే వారి సంఖ్య, హాజరు సూచనలు చూసుకోండి.'),t('Registration enters you in a draw. Pay only after selection and within TTD’s deadline.','నమోదు డిప్‌లో పాల్గొనడానికి మాత్రమే. ఎంపికైన తర్వాతే గడువులోగా చెల్లించాలి.'),t('Double-check the town and arrival window. Darshan is a separate booking.','ఊరు, చేరుకునే సమయం సరిచూడండి. దర్శనం విడిగా బుక్ చేసుకోవాలి.'),t('Check the Alipiri Homam reporting time and the included darshan instructions on the official confirmation.','అధికారిక రసీదులో అలిపిరి హోమం హాజరు సమయం, దర్శన సూచనలు చూసుకోండి.')][st()];
 return `<section class="wrap inner"><div class="panel finish stack"><div class="stamp">${icon(done?'check':'timer')}</div>
 <b class="muted">${type} · ${run.timed?sprint():guide()}</b>
 <h1>${done?t('Practice complete','సాధన పూర్తయింది'):t('Time’s up','సమయం ముగిసింది')}</h1>
 <p>${done?t('You reached the final booking step in ','సాధన సమయం ')+duration(run.seconds)+'. ':t('The 90-second challenge has ended. ','90 సెకన్ల సాధన ముగిసింది. ')}${t('No reservation or payment was made.','అసలు బుకింగ్, చెల్లింపు జరగలేదు.')}</p>
 <p class="callout">${icon('bulb')}${takeaway}</p>
 <div class="flex wrapline">${done?'':btn('untimed',t('Continue with guidance','సూచనలతో కొనసాగించండి'))}${btn('start:'+st(),icon('reload')+t('Try again','మళ్లీ సాధన చేయండి'),done?'btn':'btn light')}${btn('nav:practice',t('All services','అన్ని సేవలు'),'btn light')}</div>
 ${done?btn('nav:progress',t('View my progress','నా పురోగతి చూడండి'),'textbtn'):''}
 </div></section>`
}
function exercise(){
 if(run.ended||run.expired)return completion();
 if(run.queue)return waitingRoom();
 const steps=[isDip()?t('Preferences','తేదీలు'):t('Availability','లభ్యత'),seatWord(),t('Review','సమీక్ష'),isDip()?t('Draw result','ఫలితం'):t('Payment','చెల్లింపు')];
 const body=[schedule,people,review,checkout][run.step]();
 return `<section class="wrap exercise">
 <div class="across run-top"><div class="flex"><span class="tag inline">${icon('shield')}${t('Practice only','సాధన మాత్రమే')}</span><span class="small muted context">${t('Sample dates, prices and availability','నమూనా తేదీలు, ధరలు, లభ్యత')}</span></div>${btn('exit',icon('close')+t('Exit practice','నిష్క్రమించండి'),'textbtn')}</div>
 <div class="across run-head"><h1>${services()[st()][0]}</h1>
 <div class="run-timers"><div class="timer flex booking-timer">${icon('timer')}<span>${run.checkoutAt!==null?t('Time taken','పట్టిన సమయం'):t('Time elapsed','గడిచిన సమయం')} <b id="booking-elapsed">${duration(elapsed())}</b></span></div>
 ${run.timed&&run.checkoutAt===null?`<div class="timer flex"><span>${t('Time left','మిగిలిన సమయం')} <b id="time">${duration(remaining())}</b></span></div>`:''}</div></div>
 <ol class="stages">${steps.map((label,i)=>`<li class="${i<=run.step?'on':''}" ${i===run.step?'aria-current="step"':''}><span>${i<run.step?icon('check'):i+1}</span>${label}</li>`).join('')}</ol>
 <div class="panel panelrun stack ${run.step?'narrow':''}">
 ${!run.timed?`<div class="callout">${icon('bulb')}<span>${advice()}</span></div>`:''}
 ${body}<div class="across step-footer">
 ${btn(run.step?'back':'exit',run.step?t('Back','వెనక్కి'):t('Cancel','రద్దు'),'btn light')}
 ${btn('continue',advanceLabel(),'btn',disabled(!canAdvance())+' id="continue"')}</div></div>
 <p class="notice flex small">${icon('lock')}${t('Simulation only. No connection to TTD or any payment service.','ఇది సాధన మాత్రమే. టీటీడీ లేదా చెల్లింపు సేవలతో అనుసంధానం లేదు.')}</p></section>`
}
function render(top=false){
 const focus=document.activeElement?.dataset,active=focus?.field?'[data-field="'+focus.field+'"]':focus?.action?'[data-action="'+focus.action+'"]':null;
 header();root.innerHTML=run?exercise():screen==='guide'?infoPage():screen==='progress'?progress():home();
 if(top){root.focus({preventScroll:true});window.scrollTo(0,0)}
 else if(active)$(active)?.focus({preventScroll:true});
}
function navigate(where){
 stopClock();saveQueue(null);run=null;screen=where;render(true)
}
function popup(kind){
 let title,body,foot='';
 if(kind==='help'){
 title=t('How it works','ఎలా ఉపయోగించాలి');
 body=t('Choose a service and start with Guided mode. Practice now skips the queue; scheduled rehearsals use a simulated FIFO queue. Pick sample dates, enter fictional pilgrim details and check your choices. For an electronic dip, you can explore either result.','సూచనలతో సాధనను ఎంచుకోండి. ఇప్పుడే సాధనలో క్యూ ఉండదు; నిర్ణీత సమయ సాధనలో నమూనా క్యూ ఉంటుంది. తేదీలు, కల్పిత భక్తుల వివరాలు సరిచూడండి. డిప్‌లో రెండు ఫలితాలను చూడవచ్చు.')+'</p><p>'+t('Timed mode gives you 90 seconds once booking opens, without hints. For darshan and rooms, your first time slot will fill up. The time limit and availability are invented for practice.','సమయ పరిమితితో చేసే సాధనలో 90 సెకన్లు ఉంటాయి. దర్శనం, వసతి కోసం మొదటి సమయం నిండిపోతుంది. ఈ గడువు, లభ్యత సాధన కోసం మాత్రమే.')
 }else if(kind==='privacy'){
 title=t('Your privacy','మీ గోప్యత');
 body=t('The simulator accepts user-defined fictional practice details. Form entries stay in memory in this tab, are cleared on completion or exit, and are never sent to TTD or stored in browser storage. Never enter real personal details, IDs or payment credentials. No actual photos or OTPs are collected. The waiting room saves its sample position within this tab. It saves your language and up to 40 completed sessions in this browser, including the service, time, mode and duration.','మీకు నచ్చిన కల్పిత వివరాలు నమోదు చేయవచ్చు. వివరాలు ఈ ట్యాబ్‌లో మాత్రమే ఉంటాయి. పూర్తయినప్పుడు లేదా బయటకు వెళ్లినప్పుడు తొలగించబడతాయి. నిజమైన వ్యక్తిగత వివరాలు, గుర్తింపు పత్రాలు, చెల్లింపు వివరాలు, ఫోటోలు లేదా ఓటీపీలు ఇవ్వవద్దు. ఈ ట్యాబ్‌లో నమూనా క్యూ స్థానం నిల్వ ఉంటుంది. భాష, చివరి 40 సాధనల సేవలు, సమయాలు, విధానం ఈ బ్రౌజర్‌లో ఉంటాయి.')+'</p><p>'+t('Use My progress to clear your sessions. Official links open separate sites with their own privacy policies.','మీ రికార్డులను నా పురోగతి పేజీలో తొలగించవచ్చు. అధికారిక లింకులకు సొంత గోప్యత విధానాలు వర్తిస్తాయి.')
 }else if(kind==='clear'){
 title=t('Clear your progress?','మీ పురోగతి తొలగించాలా?');body=t('This removes all completed practices from this browser.','ఈ బ్రౌజర్‌లోని సాధన రికార్డులు తొలగిపోతాయి.');foot=btn('erase',t('Clear progress','తొలగించండి'))
 }else{
 title=t('Leave this practice?','సాధన వదిలివేయాలా?');body=t('You will lose the choices in this unfinished session.','ప్రస్తుత సాధనలో ఎంచుకున్న వివరాలు పోతాయి.');foot=btn('leave',t('Leave practice','నిష్క్రమించండి'))
 }
 modal.innerHTML=`<div class="stack"><div class="across"><h2 id="dialog-title">${title}</h2>${iconBtn('dismiss','close',t('Close','మూసివేయండి'))}</div><p>${body}</p><div class="flex wrapline">${btn('dismiss',foot?t('Cancel','రద్దు'):t('Got it','సరే'),'btn light')}${foot}</div></div>`;modal.showModal()
}
function resetDate(){run.days=[];run.slot=-1;run.alert=false;run.agreed=false}
function menusOff(){
 $('#lang-options').hidden=true;$('.language').setAttribute('aria-expanded','false');
 $('.mobile-link').hidden=true;$('.nav-toggle').setAttribute('aria-expanded','false')
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')menusOff()});
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]'),[act,arg]=el?.dataset.action.split(':')||[],n=Number(arg);
 if(act==='lang'||act==='menu'){
  const target=$(act==='lang'?'#lang-options':'.mobile-link'),show=target.hidden;menusOff();
  target.hidden=!show;el.setAttribute('aria-expanded',String(show));return
 }
 menusOff();
 if(!act||el.disabled)return;
 if(act==='dismiss'){modal.close();return}
 if(act==='language'){te=!!n;saveSetting('te',te);render();return}
 if(act==='help'||act==='privacy'||act==='clear'){popup(act);return}
 if(act==='erase'){modal.close();historyData=[];localOk=saveSetting('records',[]);render();return}
 if(act==='nav'||act==='exit'){
  const dest=arg||'practice';
  if(run&&!run.ended&&!run.expired){pending=dest;popup('exit')}else navigate(dest);
  return
 }
 if(act==='leave'){modal.close();navigate(pending||'practice');return}
 if(act==='mode'){timed=!!n;render();return}
 if(act==='scheduled'){begin(n,null,true);return}
 if(act==='replay'){if(modal.open)modal.close();begin(n);return}
 if(act==='start'){begin(n);return}
 if(!run||run.ended||run.queue)return;
 if(act==='untimed'){run.timed=false;run.expired=false;timed=false;stopClock();tickId=setInterval(clock,250);render(true);return}
 if(run.expired)return;
 if(run.timed&&run.checkoutAt===null&&!remaining()){clock();return}
 switch(act){
  case 'month':run.month=Math.max(0,Math.min(maxMonth(),run.month+n));resetDate();break;
  case 'date':
   if(!['open','few'].includes(capacity(n)))return;
   if(isDip()){
    if(run.days.includes(n))run.days=run.days.filter(d=>d!==n);
    else if(run.days.length<3)run.days.push(n);
    run.days.sort((a,b)=>a-b)
   }else{if(run.days[0]!==n)resetDate();run.days=[n]}
   $('#updates').textContent=dateText();break;
  case 'slot':
   if(!slotOpen(n))return;
   if(run.timed&&!run.lost){run.alert=true;run.lost=slotKey(n);run.slot=-1}
   else{run.slot=n;run.alert=false}
   break;
  case 'count':{
   const [min,max]=countLimits();run.count=Math.min(max,Math.max(min,run.count+n));
   run.ids=run.ids.slice(0,personCount());run.profiles=run.profiles.slice(0,personCount());for(const key of Object.keys(run.photos))if(Number(key)>=personCount())delete run.photos[key];if(!slotOpen(run.slot))run.slot=-1;break
  }
  case 'photo':if(run.step===1&&isDip()&&n>=0&&n<personCount())run.photos[n]=!run.photos[n];break;
  case 'payment':run.pay=n;break;
  case 'outcome':run.outcome=n;run.pay=-1;break;
  case 'back':if(run.step===3){run.checkoutAt=null;stopClock();tickId=setInterval(clock,250)}run.step=Math.max(0,run.step-1);run.agreed=false;run.pay=-1;run.outcome=-1;render(true);return;
  case 'continue':
   if(!canAdvance())return;
   if(run.step===3){finish();return}
   run.step++;if(run.step===3){run.checkoutAt=Date.now();stopClock()}render(true);return;
  default:return
 }
 render()
});


function validateDemo(el,blur=false){
 if(!run||run.step!==1||!el.dataset.demo)return;
 const key=el.dataset.demo,[group,i,field]=key.split(':'),type=group==='general'?i:field;
 const proofType=type==='id'?run.profiles[Number(i)]?.type||0:0;
 let value=el.value.trim();
 if(type==='id'){
  const rules=idRules(proofType);
  if(proofType===1)value=value.replace(/[^0-9]/g,'');
  else if(proofType===2)value=value.toUpperCase().replace(/[^A-Z0-9]/g,'');
  value=value.slice(0,rules.length);if(el.value!==value)el.value=value
 }
 const valid=validField(type,value,proofType);
 // Reject accidental real ID numbers; only custom demo codes are retained.
 const safeValue=type==='id'&&!valid?'':value;
 if(group==='general')run.general[i]=safeValue;
 else if(field==='id')run.ids[Number(i)]=safeValue;
 else {run.profiles[Number(i)]??={};run.profiles[Number(i)][field]=safeValue}
 if(type==='id'&&blur&&!valid)el.value='';
 el.dataset.matched=String(valid);
 el.setAttribute('aria-invalid',String(!valid&&(blur||value.length>0)));
 const result=el.nextElementSibling;
 if(result){result.textContent=valid?t('Valid','సరైనది'):blur?fieldError(type,proofType):'';result.classList.toggle('success',valid)}
 const next=$('#continue');if(next)next.disabled=!canAdvance();
}
document.addEventListener('input',e=>{if(e.target.dataset?.demo)validateDemo(e.target)});
document.addEventListener('focusout',e=>{if(e.target.dataset?.demo)validateDemo(e.target,true)});
document.addEventListener('change',e=>{
 const el=e.target;if(!run)return;
 if(el.id==='agree'){run.agreed=el.checked;$('#continue').disabled=!canAdvance();return}
 const [field,idx,subfield]=el.dataset.field?.split(':')||[];
 if(field==='service'){run.choice=Number(el.value);resetDate();run.ids=[];run.profiles=[];run.photos={};run.count=countLimits()[0]}
 else if(field==='room'){run.room=Number(el.value);run.slot=-1;run.alert=false}
 else if(field==='region'){run.general.state=regionOptions()[Number(el.value)]||'';if(Number(el.value)===0)run.general.state='';$('#continue').disabled=!canAdvance();return}
 else if(field==='profile'){const i=Number(idx);run.profiles[i]??={};const old=run.profiles[i][subfield];run.profiles[i][subfield]=Number(el.value);if(subfield==='type'&&old!==Number(el.value)){run.ids[i]='';render();return}$('#continue').disabled=!canAdvance();return}
 else return;
 render()
});
const savedQueue=restoreQueue();
if(savedQueue)begin(savedQueue.kind,savedQueue);else{saveQueue(null);render()}
