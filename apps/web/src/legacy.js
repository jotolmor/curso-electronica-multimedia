// Código de la página original, sin cambios. Los pasos 3 a 5 de la fase 1 lo reparten en módulos.
/* global THREE */
(function(){
var $=function(id){return document.getElementById(id)};
var ids=[].map.call(document.querySelectorAll('section.mod'),function(s){return s.id});
var links=document.querySelectorAll('nav a');
var done={};try{done=JSON.parse(localStorage.getItem('curso-elec')||'{}')}catch(e){}
function save(){try{localStorage.setItem('curso-elec',JSON.stringify(done))}catch(e){}}
function fmt(x,u){if(!isFinite(x))return '—';var a=Math.abs(x),p=[[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p']];
 if(a===0)return '0 '+u;for(var i=0;i<p.length;i++)if(a>=p[i][0])return (x/p[i][0]).toLocaleString('es-ES',{maximumFractionDigits:2})+' '+p[i][1]+u;return x.toExponential(2)+' '+u}
function num(id){return parseFloat($(id).value)}
function on(list,fn){list.forEach(function(id){$(id).addEventListener('input',fn);$(id).addEventListener('change',fn)});fn()}

/* Cuestionarios */
var QZ={
seguridad:[["¿A qué tensión se carga el condensador principal de una fuente conmutada con red de 230 V?",["230 V","Unos 325 V","12 V"],1,"Se carga al valor de pico: 230 × √2."],
 ["¿Por qué no debes conectar la masa del osciloscopio a la zona primaria?",["Porque la masa está unida a tierra y provoca un cortocircuito","Porque la lectura sale invertida","Porque la sonda es demasiado lenta"],0,"Usa transformador de aislamiento o sonda diferencial."],
 ["¿Cómo se descarga correctamente un condensador de alta tensión?",["Con un destornillador","Con una resistencia de potencia y comprobando con el multímetro","Esperando diez segundos"],1,"El destornillador daña el condensador y las pistas."]],
fundamentos:[["Una resistencia de 1 kΩ con 5 V aplicados. ¿Qué corriente circula?",["5 A","5 mA","0,2 mA"],1,"I = V / R = 5 / 1000."],
 ["Dos resistencias de 10 kΩ en paralelo equivalen a",["20 kΩ","10 kΩ","5 kΩ"],2,"Dos iguales en paralelo dan la mitad."],
 ["¿Qué potencia disipa una resistencia de 100 Ω con 10 V?",["1 W","0,1 W","10 W"],0,"P = V² / R = 100 / 100."]],
pasivos:[["Un condensador marcado 104 vale",["104 pF","100 nF","10 µF"],1,"10 seguido de cuatro ceros en pF."],
 ["Divisor con Vin = 12 V, R1 = 10 kΩ y R2 = 5 kΩ. ¿Vout?",["4 V","6 V","8 V"],0,"12 × 5 / 15."],
 ["¿Cuánto tarda aproximadamente un condensador en cargarse por completo?",["1τ","5τ","0,5τ"],1,"A 5τ supera el 99 %."]],
instrumentos:[["¿Cómo se mide la corriente?",["En paralelo","En serie, abriendo el circuito","Sin alimentación"],1,"El amperímetro debe ser atravesado por la corriente."],
 ["En modo diodo, un diodo de silicio sano en directa marca",["0,5 a 0,7 V","0 V","3 V"],0,"Cerca de 0 V en ambos sentidos indica corto."],
 ["Un ciclo ocupa 4 divisiones a 250 µs/div. ¿Frecuencia?",["4 kHz","1 kHz","250 Hz"],1,"Periodo de 1 ms."]],
soldadura:[["¿Dónde se aplica el estaño?",["En la punta del soldador","En la unión caliente de patilla y anillo","En la patilla antes de calentar"],1,"La unión debe fundir el estaño."],
 ["Una soldadura granulada y mate suele ser",["Correcta","Una soldadura fría","Exceso de flux"],1,"Rehazla con flux."],
 ["¿Qué facilita desoldar en placas sin plomo?",["Añadir estaño nuevo con plomo","Bajar la temperatura","Soplar"],0,"Baja el punto de fusión de la mezcla."]],
semiconductores:[["LED de 2 V a 20 mA con 5 V. ¿Resistencia?",["150 Ω","250 Ω","100 Ω"],0,"(5 − 2) / 0,02."],
 ["Un MOSFET que marca casi 0 V entre drenador y fuente en ambos sentidos está",["Correcto","En cortocircuito","Abierto"],1,"Es su modo de fallo habitual."],
 ["¿Qué diodo se usa en la salida de una fuente conmutada?",["Schottky o rápido","Zener","LED"],0,"Por su conmutación rápida y baja caída."]],
analogica:[["Inversor con Rf = 100 kΩ y Rin = 10 kΩ. ¿Ganancia?",["−10","11","−0,1"],0,"−Rf / Rin."],
 ["No inversor con los mismos valores. ¿Ganancia?",["10","11","1"],1,"1 + Rf / Rin."],
 ["En el 555 astable, aumentar C hace que la frecuencia",["Suba","Baje","No cambie"],1,"f es inversamente proporcional a C."]],
digital:[["Una puerta NAND con A = 1 y B = 1 da",["1","0","Indeterminado"],1,"Es la negación de AND."],
 ["El decimal 10 en binario es",["1010","1100","0110"],0,"8 + 2."],
 ["¿Qué bus necesita resistencias a positivo en sus líneas?",["SPI","I²C","UART"],1,"SDA y SCL son de colector abierto."]],
fuentes:[["¿Qué componente transmite la realimentación del secundario al primario con aislamiento?",["El optoacoplador","El fusible","El puente rectificador"],0,"Junto con el TL431."],
 ["La referencia interna del TL431 es de",["1,25 V","2,5 V","5 V"],1,""],
 ["Un regulador lineal con 12 V de entrada, 5 V de salida y 1 A disipa",["5 W","7 W","12 W"],1,"(12 − 5) × 1."]],
micro:[["ADC de 10 bits con referencia de 5 V. Resolución aproximada",["4,9 mV","49 mV","0,49 mV"],0,"5 / 1024."],
 ["Para mover un motor desde una patilla GPIO necesitas",["Conectarlo directamente","Un transistor o controlador","Un condensador"],1,"La patilla solo entrega unos miliamperios."],
 ["Primera comprobación en un microcontrolador que no arranca",["Alimentación en sus patillas","Reprogramarlo","Cambiar el cristal"],0,"Después reset, reloj y buses."]],
diagnostico:[["¿Qué se hace antes de aplicar tensión a un equipo averiado?",["Inspección visual y medidas sin alimentación","Cambiar todos los condensadores","Subir la tensión poco a poco sin límite"],0,""],
 ["Para localizar un corto en un raíl de 3,3 V inyectas",["12 V sin límite","3,3 V o menos con corriente limitada","230 V"],1,"Nunca superes la tensión nominal del raíl."],
 ["El fallo se encuentra",["Entre el último punto correcto y el primero incorrecto","Siempre en el fusible","En el componente más caro"],0,""]],
averias:[["Fuente que parpadea y tarda en arrancar en frío. Sospecha de",["Electrolíticos con ESR alta","El cable","El transformador"],0,""],
 ["Televisor con sonido y pantalla negra. Prueba rápida",["Linterna sobre la pantalla","Cambiar la placa principal","Medir el altavoz"],0,"Si se ve imagen tenue, falla la retroiluminación."],
 ["Tras reparar una fuente, el primer arranque se hace",["Directo a red","Con bombilla en serie","Sin carga y sin fusible"],1,"Limita la corriente si queda un corto."]],
avanzado:[["En una hoja de datos, los valores máximos absolutos son",["El punto de trabajo recomendado","Límites que no deben alcanzarse","Valores típicos"],1,""],
 ["En una placa desconocida, cada bobina suele indicar",["Un convertidor conmutado y su raíl","Un filtro de audio","Una antena"],0,""],
 ["Antes de regrabar una memoria flash debes",["Guardar una copia de la lectura original","Borrarla","Desoldar el procesador"],0,""]]};
Object.keys(QZ).forEach(function(id){var sec=$(id);if(!sec)return;var box=document.createElement('div');box.className='quiz';box.innerHTML='<h3>Cuestionario</h3>';
 QZ[id].forEach(function(q){var d=document.createElement('div');d.className='q';var p=document.createElement('p');p.textContent=q[0];d.appendChild(p);var ex=document.createElement('div');ex.className='ex';
  q[1].forEach(function(o,i){var b=document.createElement('button');b.type='button';b.textContent=o;b.onclick=function(){[].forEach.call(d.querySelectorAll('button'),function(x){x.className=''});
   b.className=i===q[2]?'good':'bad';ex.textContent=i===q[2]?('Correcto. '+q[3]):'No es correcto. Inténtalo de nuevo.'};d.appendChild(b)});d.appendChild(ex);box.appendChild(d)});sec.appendChild(box)});

/* Pie de lección: completar y avanzar */
ids.forEach(function(id,i){if(id==='inicio')return;var f=document.createElement('div');f.className='foot';var b=document.createElement('button');b.type='button';
 function lab(){b.textContent=done[id]?'Lección completada ✓':'Marcar como completada';b.className=done[id]?'ghost':''}
 b.onclick=function(){done[id]=!done[id];save();lab();prog()};lab();f.appendChild(b);
 if(ids[i+1]){var a=document.createElement('a');a.href='#'+ids[i+1];a.textContent='Siguiente lección →';f.appendChild(a)}$(id).appendChild(f)});
function prog(){var n=0;[].forEach.call(links,function(a){var id=a.getAttribute('href').slice(1);var d=!!done[id];if(d)n++;a.classList.toggle('done',d)});
 $('pbar').style.width=(n/18*100)+'%';$('ptxt').textContent=n+' de 18 lecciones completadas'}
function route(){var h=location.hash.slice(1);if(ids.indexOf(h)<0)h='inicio';ids.forEach(function(id){$(id).classList.toggle('show',id===h)});
 [].forEach.call(links,function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+h)});window.scrollTo(0,0)}
document.body.classList.add('js');window.addEventListener('hashchange',route);route();prog();

/* Ohm */
on(['oV','oR'],function(){var v=num('oV'),r=num('oR');$('oOut').innerHTML='I = <span>'+fmt(v/r,'A')+'</span> &nbsp; P = <span>'+fmt(v*v/r,'W')+'</span>'});

/* Código de colores */
var COL=[['Negro','#111'],['Marrón','#7b4a1e'],['Rojo','#d32f2f'],['Naranja','#f57c00'],['Amarillo','#fbc02d'],['Verde','#2e7d32'],['Azul','#1565c0'],['Violeta','#7b1fa2'],['Gris','#888'],['Blanco','#f5f5f5']];
var TOL={5:'#c9a227',10:'#b0b0b0',1:'#7b4a1e'};
['c1','c2','c3'].forEach(function(id,k){COL.forEach(function(c,i){if(id==='c3'&&i>6)return;var o=document.createElement('option');o.value=i;o.textContent=c[0]+(id==='c3'?' ×10^'+i:' '+i);$(id).appendChild(o)});$(id).value=[4,7,2][k]});
on(['c1','c2','c3','c4'],function(){var a=+$('c1').value,b=+$('c2').value,m=+$('c3').value,t=$('c4').value;var r=(a*10+b)*Math.pow(10,m);
 $('resBands').innerHTML=[COL[a][1],COL[b][1],COL[m][1],TOL[t]].map(function(c){return '<i class="band" style="background:'+c+'"></i>'}).join('');
 $('cOut').innerHTML='Valor: <span>'+fmt(r,'Ω')+' ±'+t+' %</span>'});

/* Divisor */
on(['dV','dR1','dR2'],function(){var v=num('dV'),a=num('dR1'),b=num('dR2');$('dOut').innerHTML='Vout = <span>'+fmt(v*b/(a+b),'V')+'</span> &nbsp; Corriente del divisor = <span>'+fmt(v/(a+b),'A')+'</span>'});

/* RC */
function css(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}
on(['rcR','rcC'],function(){var r=num('rcR'),c=num('rcC')*1e-6,tau=r*c;$('rcOut').innerHTML='τ = <span>'+fmt(tau,'s')+'</span> &nbsp; fc = <span>'+fmt(1/(2*Math.PI*tau),'Hz')+'</span>';
 var cv=$('rcCv'),x=cv.getContext('2d'),W=cv.width,H=cv.height,L=40,B=H-28,T=14,R=W-12;x.clearRect(0,0,W,H);x.font='12px monospace';x.fillStyle=css('--mute');x.strokeStyle=css('--line');x.lineWidth=1;
 for(var i=0;i<=5;i++){var px=L+(R-L)*i/5;x.beginPath();x.moveTo(px,T);x.lineTo(px,B);x.stroke();x.fillText(i+'τ',px-8,H-8)}
 [0,63,100].forEach(function(p){var py=B-(B-T)*p/100;x.beginPath();x.moveTo(L,py);x.lineTo(R,py);x.stroke();x.fillText(p+'%',4,py+4)});
 x.strokeStyle=css('--accent');x.lineWidth=2.5;x.beginPath();for(var k=0;k<=200;k++){var t=5*k/200,y=1-Math.exp(-t);var X=L+(R-L)*k/200,Y=B-(B-T)*y;k?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke()});

/* Osciloscopio */
on(['scW','scF','scA','scV','scT'],function(){var w=$('scW').value,f=num('scF'),A=num('scA'),vd=+$('scV').value,td=+$('scT').value;var cv=$('scCv'),x=cv.getContext('2d'),W=cv.width,H=cv.height;
 x.clearRect(0,0,W,H);x.strokeStyle=css('--line');x.lineWidth=1;for(var i=0;i<=10;i++){x.beginPath();x.moveTo(W*i/10,0);x.lineTo(W*i/10,H);x.stroke()}for(var j=0;j<=8;j++){x.beginPath();x.moveTo(0,H*j/8);x.lineTo(W,H*j/8);x.stroke()}
 x.strokeStyle=css('--mute');x.beginPath();x.moveTo(0,H/2);x.lineTo(W,H/2);x.stroke();
 x.strokeStyle=css('--accent');x.lineWidth=2.5;x.beginPath();for(var p=0;p<=W;p++){var t=p/W*10*td,ph=(t*f)%1,v=w==='sin'?Math.sin(2*Math.PI*ph):w==='sq'?(ph<.5?1:-1):(ph<.5?4*ph-1:3-4*ph);
  var y=H/2-(v*A/vd)*(H/8);y=Math.max(1,Math.min(H-1,y));p?x.lineTo(p,y):x.moveTo(p,y)}x.stroke();
 $('scOut').innerHTML='Periodo = <span>'+fmt(1/f,'s')+'</span> &nbsp; Pico a pico = <span>'+fmt(2*A,'V')+'</span> &nbsp; Un ciclo ocupa <span>'+(1/f/td).toLocaleString('es-ES',{maximumFractionDigits:2})+' div</span>'});

/* LED */
var E12=[10,12,15,18,22,27,33,39,47,56,68,82];
on(['lV','lF','lI'],function(){var v=num('lV'),vf=num('lF'),i=num('lI')/1000,r=(v-vf)/i;if(!(r>0)){$('lOut').textContent='La alimentación debe superar la caída del LED.';return}
 var d=Math.pow(10,Math.floor(Math.log10(r))-1),best=null;[d,d*10].forEach(function(m){E12.forEach(function(e){var c=e*m;if(c>=r&&(best===null||c<best))best=c})});
 $('lOut').innerHTML='R calculada = <span>'+fmt(r,'Ω')+'</span> &nbsp; Valor comercial superior = <span>'+fmt(best,'Ω')+'</span> &nbsp; Potencia = <span>'+fmt((v-vf)*(v-vf)/best,'W')+'</span>'});

/* Operacional */
on(['aM','aF','aI','aV'],function(){var g=$('aM').value==='inv'?-num('aF')/num('aI'):1+num('aF')/num('aI');$('aOut').innerHTML='Ganancia = <span>'+g.toLocaleString('es-ES',{maximumFractionDigits:2})+'</span> &nbsp; Vout = <span>'+fmt(g*num('aV'),'V')+'</span>'});

/* 555 */
var tmr=null;
on(['tR1','tR2','tC'],function(){var a=num('tR1'),b=num('tR2'),c=num('tC')*1e-6,f=1.44/((a+2*b)*c),d=(a+b)/(a+2*b);
 $('tOut').innerHTML='f = <span>'+fmt(f,'Hz')+'</span> &nbsp; Ciclo de trabajo = <span>'+(d*100).toFixed(1)+' %</span>'+(f>15?' &nbsp; (demasiado rápido para verlo parpadear)':'');
 clearTimeout(tmr);var led=$('tLed');if(!isFinite(f)||f>15){led.classList.add('on');return}
 var T=1000/f;(function tick(s){led.classList.toggle('on',s);tmr=setTimeout(function(){tick(!s)},s?T*d:T*(1-d))})(true)});

/* Puertas */
var gA=0,gB=0;function gate(){var t=$('gT').value,o={AND:gA&gB,OR:gA|gB,NAND:+!(gA&gB),NOR:+!(gA|gB),XOR:gA^gB,NOT:+!gA}[t];
 $('gA').textContent='A = '+gA;$('gB').textContent='B = '+gB;$('gB').style.visibility=t==='NOT'?'hidden':'visible';$('gOut').innerHTML='Salida = <span>'+o+'</span>'}
$('gA').onclick=function(){gA^=1;gate()};$('gB').onclick=function(){gB^=1;gate()};$('gT').onchange=gate;gate();

/* Bases */
on(['nD'],function(){var n=Math.max(0,Math.min(65535,Math.floor(num('nD'))||0));$('nOut').innerHTML='Binario = <span>'+n.toString(2)+'</span> &nbsp; Hex = <span>0x'+n.toString(16).toUpperCase()+'</span>'});

/* Asistente de diagnóstico */
var DG={s:{t:'Con el multímetro, ¿llega la tensión correcta a la entrada del equipo (enchufe, cable o adaptador)?',y:'fus',n:'e1'},
e1:{t:'Resultado: el fallo está fuera del equipo. Sustituye el cable o el adaptador y vuelve a probar.'},
fus:{t:'Con el equipo desenchufado y el condensador principal descargado: ¿el fusible tiene continuidad?',y:'hv',n:'sh'},
sh:{t:'En modo diodo, ¿encuentras un cortocircuito en el puente rectificador o entre drenador y fuente del MOSFET primario?',y:'e2',n:'e3'},
e2:{t:'Resultado: sustituye el componente en corto y revisa la resistencia de sensado, el zener de puerta y el controlador PWM. Arranca con bombilla en serie.'},
e3:{t:'Resultado: revisa también el varistor y el condensador principal. Si todo mide bien, repón el fusible con uno del mismo valor y tipo y arranca con bombilla en serie.'},
hv:{t:'Con las precauciones de la lección 01: ¿hay entre 310 y 325 V en continua en el condensador principal?',y:'out',n:'e4'},
e4:{t:'Resultado: la tensión no llega al condensador. Revisa la NTC de arranque, el puente rectificador, las bobinas del filtro de entrada y las pistas agrietadas.'},
out:{t:'¿Hay tensión en las salidas del secundario?',y:'stb',n:'vcc'},
vcc:{t:'¿El controlador PWM recibe su tensión de alimentación (10 a 20 V según modelo)?',y:'e5',n:'e6'},
e5:{t:'Resultado: el controlador está alimentado y no conmuta, o se protege. Revisa diodos del secundario en corto, optoacoplador, TL431 y el propio controlador.'},
e6:{t:'Resultado: revisa las resistencias de arranque (suelen abrirse) y el pequeño electrolítico de alimentación del controlador, que es un fallo muy frecuente.'},
stb:{t:'¿Las salidas tienen su valor nominal y se mantienen estables con carga?',y:'e8',n:'e7'},
e7:{t:'Resultado: electrolíticos del secundario con ESR alta. Sustitúyelos por modelos de baja ESR y 105 °C y revisa el lazo de realimentación.'},
e8:{t:'Resultado: la fuente funciona. La avería está en la placa principal: comprueba reguladores y convertidores, cortos en los raíles, el circuito de encendido y el firmware.'}};
var cur='s';function dg(){var n=DG[cur];$('dgQ').textContent=n.t;var end=!n.y;$('dgY').style.display=$('dgN').style.display=end?'none':''}
$('dgY').onclick=function(){cur=DG[cur].y;dg()};$('dgN').onclick=function(){cur=DG[cur].n;dg()};$('dgR').onclick=function(){cur='s';dg()};dg();

function vis(id){return $(id).classList.contains('show')}
function dec(x,n){return x.toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n})}

/* 2D: flujo de corriente */
var cf={burn:false,closed:true,off:0};
function cfI(){var v=num('cfV'),r=num('cfR');return (cf.closed&&!cf.burn&&v>2)?(v-2)/r:0}
function cfUp(){var v=num('cfV');$('cfVt').textContent=dec(v,1)+' V';var I=cfI();if(I>0.03){cf.burn=true;I=0}
 $('cfS').textContent=cf.closed?'Abrir interruptor':'Cerrar interruptor';
 $('cfOut').innerHTML=cf.burn?'<span style="color:var(--warn)">LED destruido por exceso de corriente. Baja la tensión o sube la resistencia y repón el LED.</span>':
 'I = <span>'+fmt(I,'A')+'</span> &nbsp; '+(I>0?'LED encendido':(cf.closed?(v>2?'':'Tensión insuficiente para el LED (necesita 2 V)'):'Circuito abierto'))}
['cfV','cfR'].forEach(function(id){$(id).addEventListener('input',cfUp)});
$('cfS').onclick=function(){cf.closed=!cf.closed;cfUp()};$('cfX').onclick=function(){cf.burn=false;cfUp()};cfUp();
function cfDraw(){var cv=$('cfCv'),x=cv.getContext('2d'),I=cfI(),ink=css('--ink'),bg=css('--bg'),L=80,T=50,R=560,B=210;
 x.clearRect(0,0,640,260);x.lineWidth=2.5;x.strokeStyle=ink;x.strokeRect(L,T,R-L,B-T);x.font='13px monospace';
 x.fillStyle=bg;x.fillRect(L-12,112,24,36);x.beginPath();x.moveTo(L-20,120);x.lineTo(L+20,120);x.moveTo(L-10,140);x.lineTo(L+10,140);x.stroke();
 x.fillStyle=ink;x.fillText('+',L-38,124);x.fillText(dec(num('cfV'),1)+' V',8,160);
 x.fillStyle=bg;x.fillRect(180,T-14,60,28);x.fillStyle=ink;x.beginPath();x.arc(180,T,4,0,7);x.arc(240,T,4,0,7);x.fill();
 x.beginPath();x.moveTo(180,T);cf.closed?x.lineTo(240,T):x.lineTo(232,T-26);x.stroke();x.fillText('Interruptor',168,T-26);
 x.fillStyle=css('--panel');x.fillRect(340,T-12,100,24);x.strokeRect(340,T-12,100,24);x.fillStyle=ink;x.fillText(fmt(num('cfR'),'Ω'),362,T+5);
 x.save();x.beginPath();x.arc(R,130,17,0,7);if(cf.burn){x.fillStyle='#3a3a3a'}else if(I>0){x.shadowColor='#e53935';x.shadowBlur=10+I*1500;x.fillStyle='rgba(229,57,53,'+Math.min(1,0.35+I/0.03*0.65)+')'}else{x.fillStyle=css('--line')}
 x.fill();x.restore();x.beginPath();x.arc(R,130,17,0,7);x.stroke();x.fillStyle=ink;x.fillText(cf.burn?'LED roto':'LED',R+24,134);
 if(I>0){cf.off=(cf.off+Math.min(I*1000*0.07,3.5))%1280;x.fillStyle=css('--copper');for(var k=0;k<32;k++){var d=(cf.off+k*40)%1280,px,py;
  if(d<480){px=L+d;py=T}else if(d<640){px=R;py=T+d-480}else if(d<1120){px=R-(d-640);py=B}else{px=L;py=B-(d-1120)}
  if((py===T&&px>336&&px<444)||(px===R&&Math.abs(py-130)<20)||(px===L&&Math.abs(py-130)<22))continue;x.beginPath();x.arc(px,py,4,0,7);x.fill()}}}

/* 2D: rectificador */
on(['rfT','rfC','rfL','rfF'],function(){var type=$('rfT').value,C=Math.max(0,num('rfC')||0)*1e-6,RL=num('rfL'),fl=$('rfF').value;if(fl==='d'&&type==='full')type='lame';if(fl==='c')C*=0.03;
 var Vp=12*Math.SQRT2,N=1500,Tt=0.06,dt=Tt/N,out=[],vin=[],prev=0;
 for(var i=0;i<=N;i++){var t=i*dt,v=Vp*Math.sin(2*Math.PI*50*t),r=type==='full'?Math.max(Math.abs(v)-1.4,0):type==='lame'?Math.max(v>0?v-1.4:0,0):Math.max(v-0.7,0);
  var o=C>0?Math.max(r,prev*Math.exp(-dt/(RL*C))):r;prev=o;vin.push(v);out.push(o)}
 var seg=out.slice(500),mx=Math.max.apply(null,seg),mn=Math.min.apply(null,seg),avg=seg.reduce(function(a,b){return a+b},0)/seg.length;
 var cv=$('rfCv'),x=cv.getContext('2d'),W=640,H=260,Y=function(v){return H/2-v*(H/2-12)/20};x.clearRect(0,0,W,H);x.strokeStyle=css('--line');x.lineWidth=1;x.font='12px monospace';x.fillStyle=css('--mute');
 [-20,-10,0,10,20].forEach(function(v){x.beginPath();x.moveTo(0,Y(v));x.lineTo(W,Y(v));x.stroke();x.fillText(v+' V',4,Y(v)-3)});
 x.strokeStyle=css('--mute');x.lineWidth=1;x.beginPath();vin.forEach(function(v,i){i?x.lineTo(i/N*W,Y(v)):x.moveTo(0,Y(v))});x.stroke();
 x.strokeStyle=css('--accent');x.lineWidth=2.5;x.beginPath();out.forEach(function(v,i){i?x.lineTo(i/N*W,Y(v)):x.moveTo(0,Y(v))});x.stroke();
 $('rfOut').innerHTML='Tensión media = <span>'+dec(avg,1)+' V</span> &nbsp; Rizado = <span>'+dec(mx-mn,2)+' Vpp</span> &nbsp; Corriente en la carga = <span>'+fmt(avg/RL,'A')+'</span>'});

/* 2D: transistor */
on(['trV','trB','trC'],function(){var v=num('trV'),ib=Math.max(0,(v-0.7)/num('trB')),sat=(5-0.2)/num('trC'),ic=Math.min(ib*100,sat),reg=ib===0?'Corte':(ib*100>=sat?'Saturación':'Zona activa');
 $('trVt').textContent=dec(v,1)+' V';var cv=$('trCv'),x=cv.getContext('2d');x.clearRect(0,0,640,90);x.fillStyle=css('--line');x.fillRect(10,30,620,30);x.fillStyle=reg==='Zona activa'?css('--copper'):css('--accent');x.fillRect(10,30,620*ic/sat,30);
 x.fillStyle=css('--mute');x.font='12px monospace';x.fillText('0',10,22);x.fillText('Ic de saturación: '+fmt(sat,'A'),440,22);x.fillText('Corriente de colector',10,80);
 $('trOut').innerHTML='Ib = <span>'+fmt(ib,'A')+'</span> &nbsp; Ic = <span>'+fmt(ic,'A')+'</span> &nbsp; Vce = <span>'+dec(5-ic*num('trC'),2)+' V</span> &nbsp; Estado: <span>'+reg+'</span>'});

/* Ayudas comunes 3D: selección, etiqueta emergente y designadores */
function tipShow(e,title,sub){var t=$('tip');t.textContent='';var b=document.createElement('b');b.textContent=title;t.appendChild(b);if(sub)t.appendChild(document.createTextNode(sub));t.style.display='block';
 t.style.left=Math.max(4,Math.min(e.clientX+14,window.innerWidth-290))+'px';t.style.top=(e.clientY+18)+'px'}
function tipHide(){$('tip').style.display='none'}
function pick(e,el,cam,sc,ray){var r=el.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);var hit=ray.intersectObjects(sc.children,true);
 for(var i=0;i<hit.length;i++){var o=hit[i].object,v=true,q=o;while(q){if(!q.visible)v=false;q=q.parent}if(!v)continue;while(o&&!(o.userData&&o.userData.key))o=o.parent;if(o)return o.userData}return null}
function hover(el,cam,sc,ray){el.addEventListener('pointermove',function(e){if(e.buttons){tipHide();return}var u=pick(e,el,cam,sc,ray);if(u){tipShow(e,(u.ref?u.ref+' · ':'')+u.name,u.pr||'');el.style.cursor='pointer'}else{tipHide();el.style.cursor='grab'}});
 el.addEventListener('pointerleave',tipHide);el.addEventListener('pointerdown',tipHide)}
function cu3(par,pts,w,y,m){for(var i=1;i<pts.length;i++){var a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<0.01)continue;var o=new THREE.Mesh(new THREE.BoxGeometry(l+w,0.012,w),m);o.position.set((a[0]+b[0])/2,y,(a[1]+b[1])/2);o.rotation.y=-Math.atan2(dz,dx);par.add(o)}}
/* Corriente en 3D: esferas que recorren las pistas de cobre, despacio y en el sentido de la corriente */
function netFlow(sc,nets,y){var KH={a:0xff9800,h:0xff5252,s:0x69d27a,g:0x42a5f5,r:0xdfe6ea},mats={};
 var items=nets.map(function(n){var pts=n[0],len=[0];for(var i=1;i<pts.length;i++)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));var L=len[len.length-1],cnt=Math.max(1,Math.round(L/1.2)),b=[];
  var m=mats[n[2]]||(mats[n[2]]=new THREE.MeshStandardMaterial({color:KH[n[2]],emissive:KH[n[2]],emissiveIntensity:0.8}));for(var j=0;j<cnt;j++){var o=new THREE.Mesh(new THREE.SphereGeometry(0.085,10,8),m);o.visible=false;sc.add(o);b.push(o)}return {n:n,pts:pts,len:len,L:L,b:b}});
 return function(tt,cd){items.forEach(function(it){var on=it.L>0&&!!cd(it.n[5]);it.b.forEach(function(sp,j){sp.visible=on;if(!on)return;var d=(tt*0.45+j*it.L/it.b.length)%it.L,i=1;while(i<it.len.length-1&&it.len[i]<d)i++;
   var a=it.pts[i-1],b=it.pts[i],f=(d-it.len[i-1])/((it.len[i]-it.len[i-1])||1);sp.position.set(a[0]+(b[0]-a[0])*f,y,a[1]+(b[1]-a[1])*f)})})}}
function numLabel(n,par,y){var c=document.createElement('canvas');c.width=64;c.height=64;var g=c.getContext('2d');g.fillStyle='#ffd54f';g.beginPath();g.arc(32,32,30,0,7);g.fill();g.font='bold '+(n>9?32:38)+'px monospace';g.fillStyle='#111';g.textAlign='center';g.fillText(String(n),32,n>9?43:45);
 var s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));s.scale.set(0.42,0.42,1);s.position.set(0,y,0);par.add(s);return s}
function stepList(ol,items,pick){items.forEach(function(u){var li=document.createElement('li'),b=document.createElement('b');li.setAttribute('data-s',u.key);li.tabIndex=0;b.textContent=u.ref+' · '+u.name+'. ';li.appendChild(b);li.appendChild(document.createTextNode(u.info));
  li.onclick=function(){pick(u)};li.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(u)}};ol.appendChild(li)})}
/* Multímetro dibujado en la vista 2D: pantalla, modos, selección de punta y cables hasta los puntos de medida */
function wrapText(x,t,X,Y,W,lh,max){var w=String(t).split(' '),l='',n=0;for(var i=0;i<w.length;i++){var tt=l?l+' '+w[i]:w[i];if(x.measureText(tt).width>W&&l){x.fillText(l,X,Y+n*lh);n++;l=w[i];if(n>=max)return}else l=tt}if(l&&n<max)x.fillText(l,X,Y+n*lh)}
function rrect(x,X,Y,W,H,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()}
function meter2d(x,CW,CH,o){var Y=CH,X=12,W=336,H=114,z=[];x.setLineDash([]);x.globalAlpha=1;x.fillStyle='#16242a';x.fillRect(0,Y,CW,130);
 rrect(x,X,Y+8,W,H,10);x.fillStyle='#f2b705';x.fill();rrect(x,X+6,Y+14,W-12,H-12,7);x.fillStyle='#23272b';x.fill();
 x.fillStyle='#b9c7a3';x.fillRect(X+14,Y+22,196,56);x.fillStyle='#1a1a1a';x.textAlign='left';x.font='bold 12px monospace';x.fillText({dc:'V DC',ac:'V AC',ohm:'CONTINUIDAD',dio:'DIODO'}[o.mode],X+20,Y+36);
 x.textAlign='right';if(o.beep)x.fillText('))) PITIDO',X+204,Y+36);x.font='bold '+(o.disp.length>7?26:34)+'px monospace';x.fillText(o.disp,X+204,Y+70);
 [['dc','V continua'],['ac','V alterna'],['ohm','Continuidad'],['dio','Diodo']].forEach(function(m,i){var bx=X+218,by=Y+20+i*22,on=o.mode===m[0];x.fillStyle=on?'#4fc4b4':'#3a4248';x.fillRect(bx,by,104,19);x.fillStyle=on?'#06231f':'#fff';x.font='bold 12px sans-serif';x.textAlign='center';x.fillText(m[1],bx+52,by+14);z.push([bx,by,104,19,'m',m[0]])});
 [['r','Punta roja','#d50000'],['b','Punta negra','#000']].forEach(function(q,i){var bx=X+14+i*100,by=Y+86,on=o.act===q[0];x.fillStyle=q[2];x.fillRect(bx,by,96,22);x.strokeStyle=on?'#ffd54f':'#888';x.lineWidth=on?3:1;x.strokeRect(bx,by,96,22);x.fillStyle='#fff';x.font='bold 12px sans-serif';x.textAlign='center';x.fillText(q[1],bx+48,by+15);z.push([bx,by,96,22,'p',q[0]])});
 x.textAlign='left';x.fillStyle=o.warn?'#ff8a80':'#fff';x.font='14px sans-serif';wrapText(x,o.text,X+W+64,Y+30,CW-(X+W+78),19,5);
 function lead(j,t,col){if(!t)t=[j[0]+30,j[1]];function pth(){x.beginPath();x.moveTo(j[0],j[1]);x.bezierCurveTo(j[0]+60,j[1],t[0],t[1]+110,t[0],t[1])}x.lineCap='round';pth();x.strokeStyle='rgba(255,255,255,0.8)';x.lineWidth=6;x.stroke();pth();x.strokeStyle=col;x.lineWidth=3.5;x.stroke();
  x.fillStyle=col;x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(t[0],t[1],6,0,7);x.fill();x.stroke();x.fillStyle=col;x.beginPath();x.arc(j[0],j[1],7,0,7);x.fill();x.stroke()}
 lead([X+W,Y+86],o.black,'#111');lead([X+W,Y+40],o.red,'#ff1744');return z}
function zoneAt(z,px,py){for(var i=0;i<z.length;i++)if(px>=z[i][0]&&px<=z[i][0]+z[i][2]&&py>=z[i][1]&&py<=z[i][1]+z[i][3])return z[i];return null}
/* Puntos de conexión (pastillas de soldadura) como puntos de medida */
/* Modo diodo y pitido de continuidad o cortocircuito */
var AC=null,MUTE=false;
function beep(){if(MUTE)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();var o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.value=2400;g.gain.value=0.05;o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+0.5)}catch(e){}}
function dconv(r,mode){if(!r||r[2]===1||(mode!=='ohm'&&mode!=='dio'))return r;var d=r[0],v=parseFloat(d),ohm=/Ω/.test(d),hi=/kΩ|MΩ/.test(d),volt=/ V$/.test(d)&&!ohm,bp=false;if(isNaN(v))return r;
 if(mode==='dio'){if(ohm){if(!hi&&v<30){r=['0.00 V',r[1]+' En modo diodo marca 0 V y pita: hay continuidad entre las puntas.',r[2]];bp=true}else r=['OL',r[1]+' En modo diodo una resistencia alta se ve como circuito abierto.',r[2]]}
  else if(volt){if(v<0.1){r=[d,r[1]+' Pitido: la unión está en cortocircuito.',r[2]];bp=true}else r=[d,r[1]+' Sin pitido: caída de tensión normal de una unión.',r[2]]}}
 else if((ohm&&!hi&&v<30)||(volt&&v<0.1)){r=[d,r[1]+' Pitido de continuidad.',r[2]];bp=true}
 r[3]=bp;return r}
/* Ficha de avería (causas, efectos, confirmación, reparación) y parte de reparación */
function causesOf(t){t=t.toLowerCase();
 if(/condensador|agotad|sec[oa]\b/.test(t))return 'Envejecimiento por calor: el electrolito se evapora con los años, sobre todo junto a disipadores y transformadores. Muchas horas de uso y poca ventilación lo aceleran.';
 if(/fusible/.test(t))return 'Un fusible casi nunca se funde solo. Lo habitual es un cortocircuito aguas abajo (MOSFET, puente rectificador o condensador) o un pico de red. Solo a veces es fatiga del propio fusible.';
 if(/espiras/.test(t))return 'Sobrecalentamiento prolongado que degrada el barniz aislante del hilo, o una sobrecarga mantenida en la salida.';
 if(/corto/.test(t))return 'Sobretensión (picos de red, tormentas), sobrecalentamiento o una sobrecorriente provocada por el fallo de otro componente. Los semiconductores de potencia suelen fallar en cortocircuito.';
 if(/abiert|carboniz|quemad|sin vcc/.test(t))return 'Una sobrecorriente que funde el componente por dentro, una soldadura fría o agrietada por los ciclos de calor, o un golpe. En resistencias, exceso de potencia disipada, a menudo por el corto de un componente vecino.';
 if(/borne|conector|red|alimentaci/.test(t))return 'Contacto flojo que se recalienta, soldadura agrietada en el conector, cable dañado o fallo en el equipo que entrega esa tensión.';
 if(/protecci/.test(t))return 'Deriva de los componentes que miden la tensión (resistencias que cambian de valor, referencia dañada) o un transistor con fugas.';
 return 'Fallo interno del componente, con frecuencia arrastrado por la avería de otro al que gobierna, por una sobretensión en su alimentación o por calor.'}
function fxCard(el,title,secs,ok){el.textContent='';var h=document.createElement('b');h.textContent=title;el.appendChild(h);
 secs.forEach(function(q){if(!q[1]||(q[1].join&&!q[1].length))return;var d=document.createElement('div'),b=document.createElement('b');d.style.marginTop='8px';b.textContent=q[0]+' ';d.appendChild(b);
  if(q[1].join){var ul=document.createElement('ul');ul.style.margin='4px 0 0';q[1].forEach(function(t){var li=document.createElement('li');li.textContent=t;ul.appendChild(li)});d.appendChild(ul)}else d.appendChild(document.createTextNode(q[1]));el.appendChild(d)});
 el.style.borderLeftColor=ok?'var(--ok)':'';el.style.background=ok?'var(--bg)':''}
function fDiff(a,b,nm,rev){var L=[];for(var k in a){if(k==='_st'||a[k]===b[k]||a[k]==='----'||b[k]==='----')continue;L.push(nm(k)+': '+(rev?b[k]+' → '+a[k]:a[k]+' → '+b[k]).replace(/\./g,','))}if(L.length>12){var n=L.length-11;L=L.slice(0,11);L.push('… y '+n+' puntos más.')}return L}
function fShow(el,d){var aff=fDiff(d.base,d.flt,d.nm);if(d.base._st&&d.base._st!==d.flt._st)aff.push('Estado general: '+d.flt._st);
 var cf=[];if(d.inF)cf.push('En placa y sin tensión, en continuidad o diodo: '+d.inF.split('|').pop()+(d.inN?' (lectura normal: '+d.inN.split('|')[0].replace('.',',')+').':''));if(d.outF)cf.push('Extraído de la placa: '+d.outF.split('|').pop());
 if(!cf.length)cf.push('No se detecta con el multímetro sin tensión: se confirma por las tensiones de la lista anterior y descartando los componentes de su entorno.');d.oth.forEach(function(o){cf.push('Comprueba también '+o[0]+': '+o[1].split('|').pop())});
 fxCard(el,'Avería activa: '+d.title,[['Qué ocurre.',d.x],['Causas probables.',causesOf(d.title)],['A qué afecta (lecturas con la placa alimentada, normal → con avería):',aff.length?aff:['Las tensiones no cambian: la avería solo se nota en el funcionamiento descrito.']],['Cómo confirmarla:',cf],['Cómo se repara.',d.fix]])}
function fFixed(el,d){var rec=fDiff(d.base,d.flt,d.nm,true);
 fxCard(el,'Reparación realizada: '+d.ref,[['Avería que había.',d.title+'. '+d.x],['Qué se ha reparado.','Se ha sustituido '+d.ref+' por uno nuevo de las mismas características ('+d.pr+')'+(d.oth.length?', y también '+d.oth.map(function(o){return o[0]}).join(' y ')+', dañados por la misma avería':'')+'. Se han repasado las soldaduras de la zona.'],
  ['Por qué falló.',causesOf(d.title)],['Qué recupera la placa (con avería → reparada):',rec.length?rec:['El funcionamiento descrito vuelve a ser normal.']],
  ['Comprobación final.','Alimenta la placa y verifica con el multímetro las lecturas de la lista. Si la avería se repite, busca la causa de fondo en los componentes de su entorno antes de volver a sustituir la pieza.']],true)}
/* Desplazamiento de las placas 3D en las cuatro direcciones: flechas del teclado y botones */
function pan3(cam,ctl,sx,sy){var d=cam.position.distanceTo(ctl?ctl.target:new THREE.Vector3())*0.12,r=new THREE.Vector3().setFromMatrixColumn(cam.matrix,0);r.y=0;r.normalize();var f=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),r),v=r.multiplyScalar(-sx*d).add(f.multiplyScalar(-sy*d));cam.position.add(v);if(ctl)ctl.target.add(v)}
var DIR={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1],l:[-1,0],r:[1,0],u:[0,1],d:[0,-1]};
function keys3(el,cam,ctl){el.tabIndex=0;el.setAttribute('aria-label','Placa en 3D. Usa las flechas del teclado para moverla.');el.addEventListener('keydown',function(e){var q=DIR[e.key];if(!q||e.key.length<2)return;e.preventDefault();pan3(cam,ctl,q[0],q[1])})}
function btns3(list,cam,ctl){[].forEach.call(list,function(b){b.onclick=function(){var q=DIR[b.getAttribute('data-p3')];pan3(cam,ctl,q[0],q[1])}})}
function padsOf(nets){var L=[];nets.forEach(function(n,i){var pts=n[0],q;if(n[3].indexOf('s')>=0)L.push({x:pts[0][0],z:pts[0][1],node:n[6]||'x',net:i});if(n[3].indexOf('e')>=0){q=pts[pts.length-1];L.push({x:q[0],z:q[1],node:n[6]||'x',net:i})}});return L}
function padRead(o){var m=o.mode,R=o.R,B=o.B,s,q;
 function nv(T){if(T.k)return o.volt(T.k,m);var n=T.pad.node;return n==='g'?'0.0 V|0 V: este punto es masa.':n==='x'?'----|En este punto hay impulsos de conmutación: se observan con osciloscopio, no con el multímetro.':o.volt(n,m)}
 if(m==='ohm'){if(o.live)return ['ERR','Nunca midas continuidad ni diodos con la placa alimentada: la lectura es falsa y puedes dañar el multímetro.',1];if(o.block)return ['ERR',o.block,1];
  if(!B)return ['----','Coloca también la punta negra en otro punto para medir la continuidad de una pista o un componente entre sus dos soldaduras.',0];
  if(R.pad&&B.pad&&R.pad===B.pad)return ['0.0 Ω','Las dos puntas están en el mismo punto.',0];
  var a=o.comps(R),b=o.comps(B),sh=null;a.forEach(function(k){if(!sh&&b.indexOf(k)>=0)sh=k});
  if(sh){q=o.tab(sh).split('|');return [q[0],o.ref(sh)+', medido entre sus puntos de soldadura: '+(q[1]||q[0].replace('.',',')),0]}
  if(R.pad&&B.pad&&((R.pad.node===B.pad.node&&R.pad.node!=='x')||R.pad.net===B.pad.net))return ['0.0 Ω','Continuidad y pitido: los dos puntos están unidos por la misma pista.',0];
  return ['OL','Sin continuidad directa entre estos dos puntos.',0]}
 if(!B)s=nv(R);else if(o.zone(R)!==o.zone(B))s='FLOT|Primario y secundario están aislados: no hay referencia común y la lectura flota. Lleva la punta negra a un punto de la misma zona.';
 else{var x=parseFloat(nv(R)),y=parseFloat(nv(B)),d=Math.abs(x-y);s=isNaN(x)||isNaN(y)?'----|Medida sin sentido entre estos dos puntos.':(d>=100?Math.round(d):d.toFixed(2))+' V|Diferencia de tensión entre los dos puntos.'}
 q=s.split('|');var hw=o.hot(R)||(B&&o.hot(B));return [q[0],(q[1]||q[0].replace('.',','))+(hw?' Zona primaria con tensión peligrosa: una sola mano y sin tocar la placa.':''),hw?2:0]}
function refLabel(t,par,y){var c=document.createElement('canvas');c.width=160;c.height=56;var g=c.getContext('2d');g.fillStyle='rgba(16,24,28,0.82)';g.fillRect(0,0,160,56);g.font='bold 30px monospace';g.fillStyle='#fff';g.textAlign='center';g.fillText(String(t).slice(0,8),80,39);
 var s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));s.scale.set(1,0.35,1);s.position.set(0,y,0);par.add(s);return s}

/* 3D: placa */
var T3=null;(function(){var box=$('b3d'),msg=$('b3dMsg');
 function say(t,c){msg.textContent=t;msg.className='msg'+(c?' '+c:'')}
 if(!window.THREE){say('No se pudo cargar el motor 3D en este navegador.','ko');return}
 var rd;try{rd=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){say('Este navegador no admite gráficos 3D (WebGL).','ko');return}
 rd.setPixelRatio(Math.min(window.devicePixelRatio||1,2));box.appendChild(rd.domElement);
 var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,5/3,0.1,100);cam.position.set(0,9,11);
 var ctl=THREE.OrbitControls?new THREE.OrbitControls(cam,rd.domElement):null;if(ctl){ctl.target.set(0,0.5,0);ctl.maxPolarAngle=1.5;ctl.minDistance=4;ctl.maxDistance=22;ctl.enablePan=true;ctl.screenSpacePanning=true}else cam.lookAt(0,0.5,0);
 sc.add(new THREE.AmbientLight(0xffffff,0.75));var dl=new THREE.DirectionalLight(0xffffff,0.8);dl.position.set(5,10,6);sc.add(dl);
 function M(c,o){var p={color:c,roughness:0.6,metalness:0.1};for(var k in o)p[k]=o[k];return new THREE.MeshStandardMaterial(p)}
 function mesh(g,m,x,y,z,par){var o=new THREE.Mesh(g,m);o.position.set(x||0,y||0,z||0);(par||sc).add(o);return o}
 var P={},dmg={};
 function part(key,name,info,x,y,z){var g=new THREE.Group();g.position.set(x,y,z);g.userData={key:key,name:name,info:info};sc.add(g);P[key]=g;dmg[key]=[];return g}
 function hid(o,key){o.visible=false;dmg[key].push(o);return o}
 mesh(new THREE.BoxGeometry(10.4,0.2,6.4),M(0x14613f),0,0,0);
 var cu=M(0xc98a4b,{metalness:0.6,roughness:0.35});[[-3,-1.5,2.2],[-0.6,-1.5,1.4],[1.6,-1.5,1.2],[2.6,-0.2,0.12,1],[3.3,1,1],[-1,2.2,6.2]].forEach(function(t){mesh(new THREE.BoxGeometry(t[3]?0.12:t[2],0.02,t[3]?2.4:0.12),cu,t[0],0.11,t[1])});
 var g=part('bor','Bornes de entrada','Aquí llega la alterna de 12 V del transformador.',-4.3,0.1,1.2);mesh(new THREE.BoxGeometry(1.2,0.9,1),M(0x1f5fbf),0,0.45,0,g);
 g=part('fus','Fusible','Protege contra sobrecorriente. Si está fundido, busca el cortocircuito que lo provocó antes de reponerlo.',-3.6,0.1,-1.5);
 var fg=mesh(new THREE.CylinderGeometry(0.24,0.24,1.3,20),M(0xddeeff,{transparent:true,opacity:0.45}),0,0.4,0,g);fg.rotation.z=Math.PI/2;
 [-0.75,0.75].forEach(function(x){var c=mesh(new THREE.CylinderGeometry(0.27,0.27,0.3,20),M(0xbfc5c9,{metalness:0.8,roughness:0.3}),x,0.4,0,g);c.rotation.z=Math.PI/2});
 var fw=mesh(new THREE.CylinderGeometry(0.02,0.02,1.3,6),M(0x999999),0,0.4,0,g);fw.rotation.z=Math.PI/2;
 g=part('pte','Puente rectificador','Cuatro diodos que convierten la alterna en continua pulsante.',-1.6,0.1,-1.5);mesh(new THREE.BoxGeometry(1.3,0.8,1.3),M(0x1c1c1c),0,0.4,0,g);
 hid(mesh(new THREE.CylinderGeometry(0.4,0.4,0.02,20),M(0x9a9a92),0.1,0.81,0.1,g),'pte');hid(mesh(new THREE.BoxGeometry(1.1,0.03,0.04),M(0x000000),0,0.82,0.05,g),'pte');
 g=part('cap','Condensador electrolítico de filtro','Alisa la tensión rectificada. Con los años se seca: tapa abombada, ESR alta y rizado excesivo.',0.6,0.1,-1.3);
 mesh(new THREE.CylinderGeometry(0.8,0.8,2,28),M(0x1b2f6b),0,1,0,g);mesh(new THREE.CylinderGeometry(0.74,0.74,0.04,28),M(0xc9ced2,{metalness:0.7,roughness:0.3}),0,2.01,0,g);
 var bl=hid(mesh(new THREE.SphereGeometry(0.74,24,12,0,Math.PI*2,0,Math.PI/2),M(0xc9ced2,{metalness:0.7,roughness:0.3}),0,2.0,0,g),'cap');bl.scale.y=0.4;
 hid(mesh(new THREE.CylinderGeometry(1.15,1.15,0.02,24),M(0x5a3a1a),0.2,0.02,0.15,g),'cap');
 g=part('reg','Regulador 7805','Entrega 5 V estables. Necesita al menos 7 V de entrada y disipa en calor la tensión sobrante.',2.7,0.1,-1.5);
 mesh(new THREE.BoxGeometry(1,1,0.45),M(0x1c1c1c),0,0.8,0,g);mesh(new THREE.BoxGeometry(1,1.8,0.08),M(0xbfc5c9,{metalness:0.8,roughness:0.3}),0,1.2,-0.26,g);
 [-0.3,0,0.3].forEach(function(x){mesh(new THREE.BoxGeometry(0.08,0.35,0.05),M(0xbfc5c9,{metalness:0.8}),x,0.17,0,g)});
 hid(mesh(new THREE.SphereGeometry(0.2,12,8),M(0x6b6b66),0.15,0.9,0.22,g),'reg');hid(mesh(new THREE.CylinderGeometry(0.9,0.9,0.02,20),M(0x0c2a1c),0,0.02,0.5,g),'reg');
 g=part('res','Resistencia de 330 Ω','Limita la corriente del LED a unos 9 mA.',2.6,0.1,1);
 var rm=M(0xd9c39a),rb=mesh(new THREE.CylinderGeometry(0.2,0.2,1.1,16),rm,0,0.35,0,g);rb.rotation.z=Math.PI/2;
 var bands=[[0xf57c00,-0.3],[0xf57c00,-0.1],[0x7b4a1e,0.1],[0xc9a227,0.35]].map(function(b){var m=M(b[0]),c=mesh(new THREE.CylinderGeometry(0.205,0.205,0.09,16),m,b[1],0.35,0,g);c.rotation.z=Math.PI/2;return [m,b[0]]});
 hid(mesh(new THREE.CylinderGeometry(0.85,0.85,0.02,20),M(0x0c2a1c),0,0.02,0,g),'res');
 g=part('led','LED indicador','Se enciende cuando hay 5 V en la salida.',4.2,0.1,1);
 var lm=M(0xb71c1c,{emissive:0xff1a1a,emissiveIntensity:0,transparent:true,opacity:0.9});mesh(new THREE.CylinderGeometry(0.28,0.28,0.5,20),lm,0,0.4,0,g);mesh(new THREE.SphereGeometry(0.28,20,12),lm,0,0.65,0,g);
 var EX={cap:'Correcto. La tapa abombada y la fuga en la base delatan un electrolítico agotado. Sustitúyelo por uno de igual capacidad, tensión igual o superior y 105 °C.',
  res:'Correcto. La resistencia está carbonizada y la placa tostada. Antes de cambiarla, averigua por qué circuló tanta corriente.',
  fus:'Correcto. El vidrio ennegrecido indica una fusión violenta: hay un cortocircuito aguas abajo que debes localizar.',
  reg:'Correcto. El encapsulado tiene un cráter. Revisa si hubo un corto en la salida o una sobretensión en la entrada.',
  pte:'Correcto. El puente está agrietado y con marcas de calor. Comprueba también el fusible y el condensador de filtro.'};
 var fault=null,pw=false,keys=Object.keys(EX);
 function apply(){for(var k in dmg)dmg[k].forEach(function(o){o.visible=k===fault});
  rm.color.setHex(fault==='res'?0x2a2420:0xd9c39a);bands.forEach(function(b){b[0].color.setHex(fault==='res'?0x2a2420:b[1])});
  fg.material.color.setHex(fault==='fus'?0x1a1a1a:0xddeeff);fg.material.opacity=fault==='fus'?0.92:0.45;fw.visible=fault!=='fus';
  lm.emissiveIntensity=(pw&&!fault)?1.4:0;$('b3dP').textContent=pw?'Cortar alimentación':'Alimentar placa'}
 $('b3dP').onclick=function(){pw=!pw;apply();if(fault&&pw)say('La placa está alimentada y el LED no enciende. Busca el componente dañado.')};
 $('b3dN').onclick=function(){var f;do{f=keys[Math.floor(Math.random()*keys.length)]}while(f===fault&&keys.length>1);fault=f;apply();say('Ejercicio: un componente tiene daño visible. Gira la placa, acércate y púlsalo.')};
 $('b3dF').onclick=function(){fault=null;apply();say('Vista libre: pulsa un componente para ver su función.')};apply();
 var ray=new THREE.Raycaster(),dn=null,el=rd.domElement;
 el.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY]});
 el.addEventListener('pointerup',function(e){if(!dn||Math.abs(e.clientX-dn[0])+Math.abs(e.clientY-dn[1])>8)return;var r=el.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);var hit=ray.intersectObjects(sc.children,true);
  for(var i=0;i<hit.length;i++){var o=hit[i].object;if(!o.visible)continue;while(o&&!(o.userData&&o.userData.key))o=o.parent;if(!o)continue;var u=o.userData;
   if(fault){u.key===fault?say(EX[fault],'ok'):say(u.name+': no presenta daños. Sigue buscando abombamientos, zonas ennegrecidas o grietas.','ko')}else say(u.ref+' · '+u.name+'. '+u.info+' Propiedades: '+u.pr+'.');return}});
 var R3={bor:['CN1','Regleta de 2 polos, 12 V de alterna',1.3],fus:['F1','F1A 250 V, rápido, 5×20 mm',1],pte:['BD1','Puente de 1,5 A y 100 V',1.3],cap:['C1','2200 µF, 25 V, 85 °C',2.7],reg:['U1','7805: 5 V y 1 A, TO-220, entrada de 7 a 25 V',2.6],res:['R1','330 Ω, 0,25 W, 5 %',0.95],led:['LED1','LED rojo de 5 mm, 2 V y 20 mA',1.3]};
 for(var k3 in R3){P[k3].userData.ref=R3[k3][0];P[k3].userData.pr=R3[k3][1];refLabel(R3[k3][0],P[k3],R3[k3][2])}
 hover(el,cam,sc,ray);keys3(el,cam,ctl);
 var lw=0;T3=function(){var w=box.clientWidth;if(!w)return;if(w!==lw){lw=w;rd.setSize(w,Math.round(w*0.6),false);el.style.width=w+'px';el.style.height=Math.round(w*0.6)+'px'}if(ctl)ctl.update();rd.render(sc,cam)};
})();

/* Taller de averías */
var SC=[{n:'Fuente lineal de 5 V',w:760,h:104,
 b:[[10,'Trafo','12 V~'],[120,'Fusible',''],[230,'Puente','rectific.'],[340,'Condens.','filtro'],[450,'Regulador','7805'],[560,'R 330 Ω',''],[670,'LED','']].map(function(a){return [a[0],40,a[1],a[2]]}),
 wr:'M90 62H120M200 62H230M310 62H340M420 62H450M530 62H560M640 62H670',
 tp:[['Secundario del transformador',105,62,'12,1 V~'],['Después del fusible',215,62,'12,1 V~'],['Condensador de filtro',435,62,'15,6 V con 0,4 Vpp de rizado'],['Salida del regulador',545,62,'5,00 V'],['Ánodo del LED',655,62,'1,9 V']],
 off:[['Continuidad del fusible','0,2 Ω'],['Puente en modo diodo','0,6 V en los cuatro diodos'],['ESR del condensador de filtro','0,08 Ω'],['Resistencia de la salida a masa','Más de 10 kΩ'],['Valor de la resistencia del LED','328 Ω'],['Temperatura del regulador en marcha','Templado']],
 f:[{n:'Fusible fundido',s:'El LED no enciende.',t:{1:'0,0 V',2:'0,0 V',3:'0,0 V',4:'0,0 V'},o:{0:'Circuito abierto',5:'Frío'},e:'Hay tensión antes del fusible y no después. Recuerda buscar la causa antes de reponerlo.'},
  {n:'Un diodo del puente abierto',s:'El LED enciende, pero el equipo conectado zumba.',t:{2:'14,2 V con 1,9 Vpp de rizado a 50 Hz'},o:{1:'Tres diodos a 0,6 V y uno abierto en ambos sentidos'},e:'El rizado a 50 Hz en lugar de 100 Hz delata una rectificación de media onda.'},
  {n:'Condensador de filtro seco',s:'El LED parpadea de forma apenas visible y el equipo se reinicia.',t:{2:'9,8 V de media con 14 Vpp de rizado',3:'5 V con caídas hasta 3 V cada 10 ms',4:'1,9 V con caídas'},o:{2:'12 Ω'},e:'Sin capacidad útil, la tensión cae entre semiciclos por debajo de lo que necesita el regulador.'},
  {n:'Regulador 7805 averiado',s:'El LED no enciende.',t:{2:'16,9 V casi sin rizado',3:'0,0 V',4:'0,0 V'},o:{5:'Frío'},e:'Entrada correcta, salida nula y sin calentamiento: el regulador está abierto.'},
  {n:'Cortocircuito en la salida de 5 V',s:'El LED no enciende y huele a caliente.',t:{2:'13,9 V con 2,6 Vpp de rizado',3:'0,3 V',4:'0,3 V'},o:{3:'0,4 Ω',5:'Muy caliente, entra en protección térmica'},e:'La salida está hundida y la resistencia a masa es casi nula. El regulador se protege limitando corriente.'},
  {n:'Resistencia del LED abierta',s:'El LED no enciende, pero el equipo conectado funciona.',t:{4:'0,0 V'},o:{4:'Circuito abierto'},e:'Hay 5 V correctos antes de la resistencia y nada después.'}]},
{n:'LED controlado por transistor',w:600,h:164,
 b:[[10,30,'+5 V',''],[130,30,'R 150 Ω',''],[250,30,'LED',''],[370,30,'Transistor','NPN'],[490,30,'GND',''],[130,110,'Salida de','control'],[250,110,'Rb 4,7 kΩ','']],
 wr:'M90 52H130M210 52H250M330 52H370M450 52H490M210 132H250M330 132H410V74',
 tp:[['Alimentación',110,52,'5,00 V'],['Salida de control (orden de encender)',230,132,'5,00 V'],['Base del transistor',380,132,'0,68 V'],['Colector',350,52,'0,10 V'],['Unión de resistencia y LED',230,52,'2,1 V']],
 off:[['Valor de Rb','4,7 kΩ'],['Uniones del transistor en modo diodo','B-E 0,65 V, B-C 0,64 V, C-E abierto'],['LED en modo diodo','1,8 V y luce débilmente']],
 f:[{n:'Rb abierta',s:'El LED no enciende nunca.',t:{2:'0,00 V',3:'3,3 V (sin corriente)',4:'5,0 V'},o:{0:'Circuito abierto'},e:'La orden llega a Rb y no a la base.'},
  {n:'Transistor abierto',s:'El LED no enciende nunca.',t:{2:'5,00 V',3:'3,3 V (sin corriente)',4:'5,0 V'},o:{1:'B-E abierto en ambos sentidos'},e:'Una base a 5 V es imposible con la unión sana: debería quedarse en unos 0,7 V.'},
  {n:'Transistor en corto entre colector y emisor',s:'El LED está siempre encendido, también con la orden de apagar.',t:{1:'0,00 V (orden de apagar)',2:'0,00 V',3:'0,02 V',4:'2,0 V'},o:{1:'C-E 0,00 V en ambos sentidos'},e:'Sin tensión en la base el colector debería estar alto. Está a masa: el transistor conduce solo.'},
  {n:'LED abierto',s:'El LED no enciende nunca.',t:{3:'0,00 V',4:'5,0 V'},o:{2:'Abierto en ambos sentidos'},e:'El transistor conduce (colector a 0 V) pero no circula corriente por el LED.'},
  {n:'Salida de control dañada',s:'El LED no enciende nunca.',t:{1:'0,4 V aunque la orden es encender',2:'0,40 V',3:'3,3 V (sin corriente)',4:'5,0 V'},o:{},e:'La etapa del transistor está sana. El fallo está antes: la salida no entrega tensión.'}]},
{n:'Fuente conmutada de 12 V',w:760,h:204,
 b:[[10,40,'Fusible','filtro EMI'],[120,40,'Puente',''],[230,40,'Condens.','principal'],[340,40,'MOSFET',''],[450,40,'Trafo',''],[560,40,'Diodo +','filtro'],[670,40,'Salida','12 V'],[340,130,'Control','PWM'],[560,130,'TL431 +','optoacop.']],
 wr:'M90 62H120M200 62H230M310 62H340M420 62H450M530 62H560M640 62H670M380 130V84M655 62V152H640M560 152H420M270 84V152H340',
 tp:[['Entrada de red',22,26,'230 V~'],['Condensador principal',325,62,'322 V'],['Alimentación del control PWM',300,152,'14,8 V'],['Puerta del MOSFET',380,108,'Impulsos de 12 V a 65 kHz'],['Salida',655,62,'12,1 V con 40 mVpp de rizado'],['Referencia del TL431',600,186,'2,50 V']],
 off:[['Continuidad del fusible','0,1 Ω'],['MOSFET entre drenador y fuente','0,52 V en un sentido y abierto en el otro'],['Diodo del secundario','0,25 V en directa y abierto en inversa'],['Resistencias de arranque','Las dos miden 330 kΩ'],['ESR del condensador del control PWM','1,2 Ω'],['ESR de los condensadores de salida','0,03 Ω']],
 f:[{n:'MOSFET en corto y fusible fundido',s:'Totalmente muerta.',t:{1:'0 V',2:'0,0 V',3:'Sin impulsos',4:'0,0 V',5:'0,00 V'},o:{0:'Circuito abierto',1:'0,00 V en ambos sentidos'},e:'El MOSFET en corto fundió el fusible. Revisa también resistencia de sensado y controlador.'},
  {n:'Resistencia de arranque abierta',s:'Totalmente muerta.',t:{2:'0,0 V',3:'Sin impulsos',4:'0,0 V',5:'0,00 V'},o:{3:'Una mide 330 kΩ y la otra está abierta'},e:'Hay 322 V en el condensador pero el controlador nunca recibe su alimentación inicial.'},
  {n:'Condensador del control PWM seco',s:'Chasquido periódico y el piloto parpadea.',t:{2:'Oscila entre 8 y 15 V',3:'Ráfagas breves de impulsos',4:'Sube a 3 V y cae',5:'Pulsos irregulares'},o:{4:'45 Ω'},e:'El controlador arranca, su alimentación se hunde y reinicia el ciclo. Es un fallo muy frecuente.'},
  {n:'Diodo del secundario en corto',s:'Chasquido periódico y el piloto no enciende.',t:{2:'Oscila entre 8 y 15 V',3:'Ráfagas breves de impulsos',4:'0,1 V',5:'0,00 V'},o:{2:'0,00 V en ambos sentidos'},e:'El controlador detecta sobrecorriente en cada intento y se protege.'},
  {n:'Condensadores de salida con ESR alta',s:'El equipo se reinicia al exigirle potencia.',t:{4:'11,4 V con 1,6 Vpp de rizado'},o:{5:'2,8 Ω'},e:'Todo conmuta bien, pero la salida ya no filtra.'},
  {n:'Optoacoplador abierto',s:'Arranca y se apaga a los pocos segundos.',t:{2:'Sube a 22 V y se corta',4:'Sube a 16 V y se corta',5:'3,3 V'},o:{},e:'Sin realimentación la salida sube sin control hasta que actúa la protección de sobretensión.'}]}];
var tl={s:0,f:null,n:0,ok:0,tot:0,done:false};
function tlLog(t){var li=document.createElement('li');li.textContent=t;$('tlLog').appendChild(li);$('tlLog').scrollTop=1e5;tl.n++}
function tlNew(){var s=SC[tl.s];tl.f=s.f[Math.floor(Math.random()*s.f.length)];tl.n=0;tl.done=false;$('tlLog').innerHTML='';$('tlRes').textContent='';$('tlRes').className='msg';$('tlSym').textContent='Síntoma: '+tl.f.s;
 var h='<path class="w" d="'+s.wr+'"/>';s.b.forEach(function(b){h+='<rect class="b" x="'+b[0]+'" y="'+b[1]+'" width="80" height="44"/><text x="'+(b[0]+6)+'" y="'+(b[1]+(b[3]?19:27))+'">'+b[2]+'</text>'+(b[3]?'<text x="'+(b[0]+6)+'" y="'+(b[1]+36)+'">'+b[3]+'</text>':'')});
 s.tp.forEach(function(p,i){h+='<g class="tp" data-i="'+i+'" tabindex="0" role="button" aria-label="Punto de prueba '+(i+1)+': '+p[0]+'"><circle cx="'+p[1]+'" cy="'+p[2]+'" r="12"/><text x="'+p[1]+'" y="'+(p[2]+5)+'">'+(i+1)+'</text></g>'});
 var sv=$('tlSvg');sv.setAttribute('viewBox','0 0 '+s.w+' '+s.h);sv.setAttribute('width',s.w);sv.innerHTML=h;
 $('tlU').innerHTML='';s.off.forEach(function(o,i){var b=document.createElement('button');b.type='button';b.textContent=o[0];b.onclick=function(){tlLog('Sin alimentación · '+o[0]+': '+(i in tl.f.o?tl.f.o[i]:o[1]))};$('tlU').appendChild(b)});
 var d=$('tlD');d.innerHTML='<option value="">Elige una avería</option>';s.f.map(function(f){return f.n}).sort().forEach(function(n){var o=document.createElement('option');o.textContent=n;d.appendChild(o)})}
function tlTp(e){var g=e.target.closest?e.target.closest('.tp'):null;if(!g)return;if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();var i=+g.getAttribute('data-i'),p=SC[tl.s].tp[i];tlLog('Punto '+(i+1)+' · '+p[0]+': '+(i in tl.f.t?tl.f.t[i]:p[3]))}
$('tlSvg').addEventListener('click',tlTp);$('tlSvg').addEventListener('keydown',tlTp);
SC.forEach(function(s,i){var o=document.createElement('option');o.value=i;o.textContent=s.n;$('tlS').appendChild(o)});
$('tlS').onchange=function(){tl.s=+this.value;tlNew()};$('tlN').onclick=tlNew;
$('tlC').onclick=function(){var v=$('tlD').value,r=$('tlRes');if(!v){r.textContent='Elige primero un diagnóstico.';r.className='msg ko';return}if(tl.done)return;
 if(!tl.done)tl.tot++;if(v===tl.f.n){tl.ok++;tl.done=true;r.className='msg ok';r.textContent='Correcto con '+tl.n+' medidas. '+tl.f.e+' Pulsa «Nueva avería» para seguir.'}
 else{r.className='msg ko';r.textContent='No es esa avería. Revisa tus lecturas, compáralas con los valores normales y sigue midiendo.'}
 $('tlScore').innerHTML='Aciertos: <span>'+tl.ok+'</span> de <span>'+tl.tot+'</span> diagnósticos'};
tlNew();

/* 3D: fuente conmutada con multímetro (lección de seguridad) */
var T4=null;(function(){var box=$('s3d');function fail(t){$('sRead').textContent=t;$('sRead').className='msg ko'}
 if(!window.THREE){fail('No se pudo cargar el motor 3D en este navegador.');return}
 var rd;try{rd=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){fail('Este navegador no admite gráficos 3D (WebGL).');return}
 rd.setPixelRatio(Math.min(window.devicePixelRatio||1,2));box.appendChild(rd.domElement);var el=rd.domElement;
 var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,5/3,0.1,100);cam.position.set(0,12.5,14);
 var ctl=THREE.OrbitControls?new THREE.OrbitControls(cam,el):null;if(ctl){ctl.target.set(0,0,1.4);ctl.maxPolarAngle=1.5;ctl.minDistance=4;ctl.maxDistance=28;ctl.enablePan=true;ctl.screenSpacePanning=true}else cam.lookAt(0,0,1.4);
 sc.add(new THREE.AmbientLight(0xffffff,0.8));var dl=new THREE.DirectionalLight(0xffffff,0.8);dl.position.set(4,12,8);sc.add(dl);
 function M(c,o){var p={color:c,roughness:0.6,metalness:0.1};for(var k in o)p[k]=o[k];return new THREE.MeshStandardMaterial(p)}
 function mesh(g,m,x,y,z,par){var o=new THREE.Mesh(g,m);o.position.set(x||0,y||0,z||0);(par||sc).add(o);return o}
 function cyl(r,h,m,x,y,z,par,flat){var o=mesh(new THREE.CylinderGeometry(r,r,h,24),m,x,y,z,par);if(flat)o.rotation.z=Math.PI/2;return o}
 function bx(w,h,d,m,x,y,z,par){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,par)}
 function label(t,col,x,z,w){var c=document.createElement('canvas');c.width=512;c.height=64;var g=c.getContext('2d');g.font='bold 34px sans-serif';g.fillStyle=col;g.textAlign='center';g.fillText(t,256,44);
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));s.scale.set(w,w/8,1);s.position.set(x,0.5,z);sc.add(s)}
 bx(14.6,0.2,7,M(0x14613f),0,0,0);bx(8.2,0.02,7,M(0xc62828,{transparent:true,opacity:0.28}),-3.2,0.11,0);bx(0.5,0.022,7,M(0xf2f2f2,{transparent:true,opacity:0.85}),1.15,0.11,0);
 label('PRIMARIO · hasta 325 V','#ff6b5e',-3.4,3.95,6);label('SECUNDARIO · aislado','#3fbfae',4.6,3.95,5);
 var metal=M(0xbfc5c9,{metalness:0.8,roughness:0.3}),blk=M(0x1c1c1c),P={},dmg={f1:[],f3:[],f4:[]};
 function part(k,name,info,bad,x,z,h){var g=new THREE.Group();g.position.set(x,0.1,z);g.userData={key:k,name:name,info:info,bad:bad,h:h};sc.add(g);P[k]=g;return g}
 function hid(o,f){o.visible=false;dmg[f].push(o);return o}
 var g=part('ent','Entrada de red','Aquí llegan los 230 V de alterna del enchufe.','Bornes flojos o recalentados.',-6.4,1.6,0.9);bx(1.1,0.9,1.3,M(0x1f5fbf),0,0.45,0,g);
 g=part('fus','Fusible','Corta la entrada si la corriente es excesiva. Es una protección contra incendio, no protege a los semiconductores.','Fundido como consecuencia de un cortocircuito aguas abajo.',-6.2,-1.7,0.7);
 var fg=cyl(0.24,1.3,M(0xddeeff,{transparent:true,opacity:0.45}),0,0.4,0,g,1);[-0.75,0.75].forEach(function(x){cyl(0.27,0.3,metal,x,0.4,0,g,1)});
 g=part('emi','Filtro EMI','Bobina de modo común y condensador X2. Impide que el ruido de conmutación salga a la red.','Condensador X2 agrietado o bobina con soldaduras rotas.',-4.5,-1.8,1);
 var tor=mesh(new THREE.TorusGeometry(0.55,0.22,12,28),M(0x8a5a2b),0,0.3,0,g);tor.rotation.x=Math.PI/2;
 g=part('pte','Puente rectificador','Convierte la alterna en continua pulsante que carga el condensador principal.','Uno o varios diodos en corto: funde el fusible al instante.',-3,-1.8,0.8);bx(1.3,0.8,1,blk,0,0.4,0,g);
 g=part('cap','Condensador principal','Almacena la energía rectificada a unos 322 V. Es el componente más peligroso de la placa: conserva la carga con el equipo desenchufado.','Pérdida de capacidad o tapa abombada: zumbido y reinicios.',-1.6,1.1,2.5);
 cyl(0.95,2.4,M(0x1b2f6b),0,1.2,0,g);cyl(0.88,0.04,metal,0,2.41,0,g);var capGlow=M(0xff5722,{transparent:true,opacity:0});cyl(1.02,2.3,capGlow,0,1.2,0,g);
 g=part('rar','Resistencias de arranque','Llevan una pequeña corriente desde los 322 V al control PWM para que pueda dar el primer impulso.','Se abren con los años: la fuente queda muerta con el condensador cargado.',-3.2,0.4,0.4);
 [-0.35,0.35].forEach(function(z){cyl(0.13,0.9,M(0x4a90c2),0,0.2,z,g,1)});
 g=part('pwm','Control PWM','Integrado que decide cuánto tiempo conduce el MOSFET en cada ciclo, según la realimentación.','Dañado tras un corto del MOSFET, o sin alimentación por su condensador seco.',-4.2,2.2,0.4);bx(0.9,0.3,0.7,blk,0,0.15,0,g);
 g=part('mos','MOSFET de conmutación','Interruptor que conecta y desconecta el transformador decenas de miles de veces por segundo.','Cortocircuito entre drenador y fuente: funde el fusible.',-0.3,-2.2,1.9);
 bx(1,1,0.4,blk,0,0.8,0,g);bx(1.6,1.9,0.12,metal,0,1.0,-0.3,g);[-0.5,0,0.5].forEach(function(x){bx(0.08,1.9,0.5,metal,x,1.0,-0.6,g)});
 hid(cyl(1.1,0.02,M(0x0c1a12),0,0.02,0.4,g),'f1');
 g=part('tra','Transformador','Transfiere la energía al secundario, adapta la tensión y aísla al usuario de la red.','Rara vez falla. Espiras en corto provocan calentamiento y protección.',1.15,-0.8,2.1);
 bx(2.2,1.9,2,M(0xd8b400),0,0.95,0,g);bx(2.5,0.4,1.2,M(0x3a3a3a),0,1.9,0,g);
 g=part('opt','Optoacoplador','Envía la señal de realimentación del secundario al primario mediante luz, sin contacto eléctrico.','LED interno agotado o abierto: la salida sube sin control.',1.15,2.3,0.5);bx(0.9,0.35,0.6,M(0xe8e8e8),0,0.18,0,g);
 g=part('dio','Diodo rectificador del secundario','Diodo Schottky o rápido que rectifica los impulsos del transformador.','En cortocircuito: la fuente intenta arrancar y se protege con un chasquido periódico.',3.4,-2.2,1.5);
 bx(1,1,0.4,blk,0,0.8,0,g);bx(1,1.6,0.08,metal,0,1.0,-0.25,g);hid(cyl(0.9,0.02,M(0x0c1a12),0,0.02,0.3,g),'f3');
 g=part('ocap','Condensadores de salida','Filtran el rizado de alta frecuencia. Trabajan calientes y son la avería más común.','ESR alta y tapa abombada: rizado, reinicios y arranque difícil en frío.',4.8,0,1.8);
 [-0.55,0.55].forEach(function(z){cyl(0.5,1.7,M(0x20242a),0,0.85,z,g);cyl(0.46,0.04,metal,0,1.71,z,g);var b=hid(mesh(new THREE.SphereGeometry(0.46,20,10,0,Math.PI*2,0,Math.PI/2),metal,0,1.7,z,g),'f4');b.scale.y=0.45});
 g=part('tl','Referencia TL431','Compara la salida con 2,50 V y gobierna el LED del optoacoplador.','Poco frecuente. Si falla, la salida queda mal regulada.',3.3,2.3,0.7);cyl(0.22,0.6,blk,0,0.3,0,g);
 g=part('out','Salida de 12 V','Bornes de salida hacia el equipo alimentado.','Si la carga está en corto, la fuente se protege.',6.5,0.6,0.9);bx(1.1,0.9,1.3,M(0x2e7d32),0,0.45,0,g);
 g=part('led','LED indicador','Se enciende cuando hay tensión correcta en la salida.','Apagado no significa que la placa esté sin tensión: mira siempre el primario.',6.2,2.5,0.8);
 var lm=M(0x1b5e20,{emissive:0x33ff66,emissiveIntensity:0});cyl(0.2,0.4,lm,0,0.3,0,g);mesh(new THREE.SphereGeometry(0.2,16,10),lm,0,0.5,0,g);

 var R4={ent:['CN1','Regleta de 2 polos, 250 V~ y 10 A'],fus:['F1','T2A 250 V, retardado, 5×20 mm'],emi:['L1','Bobina de modo común de 2×10 mH y condensador X2 de 100 nF'],pte:['BD1','Puente de 2 A y 600 V'],cap:['C1','100 µF, 400 V, 105 °C'],rar:['R1-R2','2 × 330 kΩ, 0,5 W'],pwm:['U1','Controlador PWM en modo corriente, SO-8, 65 kHz'],mos:['Q1','MOSFET de canal N, 650 V y 7 A, Rds(on) 1,2 Ω, TO-220'],tra:['T1','Flyback con núcleo de ferrita EE25, aislamiento de 3 kV'],opt:['U2','PC817, aislamiento de 5 kV'],dio:['D1','Schottky de 10 A y 100 V, TO-220'],ocap:['C2-C3','2 × 1000 µF, 25 V, baja ESR, 105 °C'],tl:['U3','TL431, referencia de 2,50 V, TO-92'],out:['CN2','Regleta de 2 polos, 12 V y 3 A'],led:['LED1','LED verde de 3 mm con resistencia de 1 kΩ']},lbs=[];
 for(var k4 in R4){P[k4].userData.ref=R4[k4][0];P[k4].userData.pr=R4[k4][1];lbs.push(refLabel(R4[k4][0],P[k4],P[k4].userData.h+0.45))}

 /* Multímetro */
 var mt=new THREE.Group();mt.position.set(-4.8,0,5.9);sc.add(mt);bx(2.1,0.5,3.3,M(0xf2b705),0,0.25,0,mt);bx(1.8,0.52,3,M(0x23272b),0,0.26,0,mt);
 var scv=document.createElement('canvas');scv.width=256;scv.height=112;var stx=new THREE.CanvasTexture(scv);
 var scr=mesh(new THREE.PlaneGeometry(1.5,0.66),new THREE.MeshBasicMaterial({map:stx}),0,0.53,-0.95,mt);scr.rotation.x=-Math.PI/2;
 var dial=cyl(0.45,0.14,M(0x3a3f45),0,0.58,0.25,mt);bx(0.08,0.05,0.4,M(0xffffff),0,0.09,-0.2,dial);
 cyl(0.1,0.1,M(0xc62828),0.45,0.55,1.2,mt);cyl(0.1,0.1,blk,-0.45,0.55,1.2,mt);
 function probe(c){var p=new THREE.Group();cyl(0.1,1.4,M(c),0,1.2,0,p);cyl(0.025,0.5,metal,0,0.25,0,p);p.rotation.x=0.35;sc.add(p);return p}
 var pr=probe(0xc62828),pb=probe(0x111111),wr=mesh(new THREE.BufferGeometry(),M(0xc62828)),wb=mesh(new THREE.BufferGeometry(),M(0x111111));
 function wire(w,jx,p){var a=new THREE.Vector3(mt.position.x+jx,0.6,mt.position.z+1.2),b=new THREE.Vector3(p.position.x,p.position.y+1.75,p.position.z+0.68);
  var c=new THREE.QuadraticBezierCurve3(a,new THREE.Vector3((a.x+b.x)/2,Math.max(a.y,b.y)+1.6,(a.z+b.z)/2+1),b);w.geometry.dispose();w.geometry=new THREE.TubeGeometry(c,24,0.045,6)}
 function place(){for(var q in P)P[q].position.y=q===st.ext?1.8:0.1;var k=st.sel,b=st.blk,g;
  function on(p,c,dx){var u=P[c];p.position.set(u.position.x+dx,u.position.y+u.userData.h,u.position.z)}
  if(st.rp!=null)pr.position.set(PADS[st.rp].x,0.14,PADS[st.rp].z);else if(k)on(pr,k,-0.16);else pr.position.set(-3,0.1,5.6);
  if(st.bp!=null)pb.position.set(PADS[st.bp].x,0.14,PADS[st.bp].z);else if(b)on(pb,b,0.16);else if(k&&k===st.ext)on(pb,k,0.16);else if(k||st.rp!=null){g=GAUTO(zn(tg(st.rp,k)));pb.position.set(g[0],0.1,g[1])}else pb.position.set(-2.4,0.1,5.6);
  wire(wr,0.45,pr);wire(wb,-0.45,pb)}

 /* Recorrido de la energía */
 function pt(k){return new THREE.Vector3(P[k].position.x,0.45,P[k].position.z)}
 function path(keys,col,n,r){var pts=keys.map(pt),len=[0];for(var i=1;i<pts.length;i++)len.push(len[i-1]+pts[i].distanceTo(pts[i-1]));var m=M(col,{emissive:col,emissiveIntensity:0.7}),b=[];
  for(var j=0;j<n;j++)b.push(mesh(new THREE.SphereGeometry(r,10,8),m));return {pts:pts,len:len,b:b}}
 function run(p,on,t,sp){var L=p.len[p.len.length-1];p.b.forEach(function(s,j){s.visible=on;if(!on)return;var d=((t*sp+j/p.b.length)%1)*L,i=1;while(i<p.len.length-1&&p.len[i]<d)i++;
  s.position.lerpVectors(p.pts[i-1],p.pts[i],(d-p.len[i-1])/(p.len[i]-p.len[i-1]))})}
 var pA=path(['ent','fus','emi','pte','cap'],0xff9800,8,0.11),pB=path(['cap','mos','tra'],0xff5722,5,0.13),pC=path(['tra','dio','ocap','out'],0x4caf50,7,0.12),pD=path(['out','tl','opt','pwm','mos'],0x42a5f5,8,0.08);

 /* Estado y lecturas */
 var st={plug:false,v:0,f:'',mode:'dc',sel:null,blk:null,rp:null,bp:null,act:'r',ext:null,dis:false,last:'',hold:0};
 var PRI={ent:1,fus:1,emi:1,pte:1,cap:1,mos:1,rar:1,pwm:1};
 var OFF={ent:'----|Sin lectura útil en este punto.',fus:'0.1 Ω|0,1 Ω y pitido: fusible correcto.',pte:'0.55 V|0,55 V en cada diodo del puente: correcto.',cap:'OL|La lectura sube hasta circuito abierto mientras el multímetro carga el condensador: correcto.',mos:'0.52 V|0,52 V en un sentido y abierto en el otro: correcto.',rar:'330 kΩ|330 kΩ: correctas.',pwm:'----|Sin lectura útil: es un integrado.',dio:'0.25 V|0,25 V en directa y abierto en inversa: correcto.',ocap:'OL|Sube hasta circuito abierto: correcto.',out:'1.2 kΩ|Más de 1 kΩ entre salida y masa: correcto.',tl:'----|Sin lectura útil en este punto.',opt:'1.1 V|1,1 V en el LED interno: correcto.'};
 var FO={f1:{fus:'OL|Circuito abierto: fusible fundido.',mos:'0.00 V|0,00 V en ambos sentidos: MOSFET en cortocircuito.'},f2:{rar:'OL|Circuito abierto: una resistencia de arranque está cortada.'},f3:{dio:'0.00 V|0,00 V en ambos sentidos: diodo en cortocircuito.',out:'0.3 Ω|0,3 Ω entre salida y masa: hay un corto.'},f4:{ocap:'2.8 Ω|ESR de 2,8 Ω: condensadores agotados.'},f5:{opt:'OL|Abierto en el LED interno del optoacoplador.'}};
 var DC={pwm:'14.8 V',dio:'12.1 V',ocap:'12.1 V',out:'12.1 V',tl:'2.50 V',opt:'1.1 V'},rz='11.4 V|11,4 V con 1,6 Vpp de rizado: filtrado deficiente.',ov='16 V|Sube a 16 V y se corta: no hay regulación.';
 var FD={f3:{pwm:'8-15 V|Oscila entre 8 y 15 V: el control arranca y se protege.',dio:'0.1 V',ocap:'0.1 V',out:'0.1 V',tl:'0.0 V',opt:'0.0 V'},f4:{dio:rz,ocap:rz,out:rz},
  f5:{pwm:'22 V|Sube a 22 V y la protección corta.',dio:ov,ocap:ov,out:ov,tl:'3.3 V|3,3 V: por encima de la referencia de 2,50 V.',opt:'0.0 V|0 V: el LED interno no conduce.'}};
 var FX={'':'Funcionamiento normal. La red se rectifica, el condensador principal se carga a 322 V, el MOSFET conmuta sobre el transformador y el secundario entrega 12 V regulados por el TL431 y el optoacoplador.',
  f1:'El MOSFET quedó en cortocircuito y el fusible se fundió. Hay 230 V hasta el fusible y nada después. En modo diodo el MOSFET marca 0 V en ambos sentidos.',
  f2:'El control PWM nunca recibe su alimentación inicial. El condensador principal está a 322 V pero nada conmuta. Al desenchufar, la carga permanece mucho tiempo.',
  f3:'El diodo del secundario está en corto. El control arranca, detecta sobrecorriente y se detiene, en ráfagas. La salida no supera 0,1 V.',
  f4:'Los condensadores de salida han perdido sus propiedades. La fuente conmuta bien pero la salida tiene mucho rizado y cae con carga.',
  f5:'Sin realimentación el control entrega toda la potencia, la salida sube a 16 V y actúa la protección de sobretensión, en ciclos.'};
 OFF.rar='210 kΩ|En placa marca 210 kΩ en lugar de 330 kΩ: otros componentes en paralelo falsean la lectura. Extráelas para medirlas bien.';
 OFF.dio='0.12 V|En placa marca 0,12 V: el devanado del transformador queda en paralelo. Extráelo para una medida fiable.';
 OFF.emi='0.3 Ω|0,3 Ω: devanados con continuidad, correcto.';OFF.tra='0.4 Ω|0,4 Ω en el primario: continuidad correcta.';OFF.led='1.8 V|1,8 V y luce débilmente: correcto.';
 FO.f2.rar='1.9 MΩ|En placa marca 1,9 MΩ en lugar de los 210 kΩ habituales: sospechosa. Extráela para confirmar.';
 FO.f3.dio='0.00 V|0,00 V en placa. Puede ser el diodo o algo en paralelo: extráelo para confirmar.';
 var OUT={fus:'0.1 Ω|0,1 Ω: fusible correcto.',pte:'0.55 V|0,55 V en cada uno de los cuatro diodos: correcto.',cap:'98 µF|98 µF de 100 µF nominales y ESR de 0,2 Ω: correcto.',mos:'0.52 V|Diodo interno a 0,52 V y puerta aislada: correcto.',rar:'330 kΩ|330 kΩ exactos: correctas.',dio:'0.25 V|0,25 V en directa y abierto en inversa: correcto.',ocap:'990 µF|990 µF de 1000 µF y ESR de 0,03 Ω: correctos.',opt:'1.1 V|LED interno a 1,1 V y transistor abierto en reposo: correcto.',emi:'0.3 Ω|0,3 Ω por devanado y aislamiento entre ambos: correcto.',tra:'0.4 Ω|Primario 0,4 Ω, secundario 0,1 Ω y aislamiento abierto entre ellos: correcto.',led:'1.8 V|1,8 V y luce: correcto.'};
 var FOUT={f1:{fus:'OL|Circuito abierto: fusible fundido.',mos:'0.00 V|0,00 V entre los tres terminales: MOSFET destruido.'},f2:{rar:'OL|Circuito abierto: avería confirmada.'},f3:{dio:'0.00 V|0,00 V en ambos sentidos: diodo en corto, confirmado.'},f4:{ocap:'610 µF|610 µF de 1000 µF y ESR de 2,8 Ω: agotados.'},f5:{opt:'OL|LED interno abierto: avería confirmada.'}};
 var FT={f1:{blown:1,conv:'no'},f2:{conv:'no'},f3:{conv:'hic'},f5:{conv:'ovp',nofb:1},f6:{dead:'ent',conv:'no'},f7:{blown:1,conv:'no'},f8:{dead:'emi',conv:'no'},f9:{blown:1,conv:'no'},f11:{conv:'no'},f12:{conv:'hic'},f14:{conv:'hic'},f15:{noled:1}};
 var FC={f1:'mos',f2:'rar',f3:'dio',f4:'ocap',f5:'opt',f6:'ent',f7:'fus',f8:'emi',f9:'pte',f10:'cap',f11:'pwm',f12:'tra',f13:'tl',f14:'out',f15:'led'};
 function F(){return FT[st.f]||{}}
 function acS(n){var f=F(),a=st.plug&&f.dead!=='ent';if(n===0)return a;a=a&&!f.blown;if(n===1)return a;return a&&f.dead!=='emi'}
 var hic='8-15 V|Oscila entre 8 y 15 V: el control arranca y se protege.',lo='5.2 V|5,2 V: la fuente regula muy por debajo de 12 V.',r100='11.8 V|11,8 V con rizado de 100 Hz: el condensador principal ya no filtra.';
 FD.f10={dio:r100,ocap:r100,out:r100};FD.f12={pwm:hic,dio:'0.3 V',ocap:'0.3 V',out:'0.3 V',tl:'0.0 V',opt:'0.0 V'};
 FD.f13={dio:lo,ocap:lo,out:lo,tl:'0.9 V|0,9 V en lugar de 2,50 V: el TL431 conduce siempre.',opt:'1.2 V|1,2 V: el LED del optoacoplador está siempre encendido.'};
 FD.f14={pwm:hic,dio:'0.1 V',ocap:'0.1 V',out:'0.0 V|0 V: la salida está en cortocircuito.',tl:'0.0 V',opt:'0.0 V'};
 FO.f6={ent:'OL|Sin continuidad entre el borne y su pista: borne quemado o soldadura rota.'};FO.f7={fus:'OL|Circuito abierto: fusible fundido.'};FO.f8={emi:'OL|Devanado abierto.'};
 FO.f9={fus:'OL|Circuito abierto: fusible fundido.',pte:'0.00 V|0,00 V en dos de los diodos: puente en cortocircuito.'};FO.f10={cap:'OL|En modo óhmico parece correcto. Extráelo para medir su capacidad.'};
 FO.f11={pwm:'----|No se comprueba con el multímetro. Se diagnostica por descarte: alimentación presente y sin impulsos de puerta.'};
 FO.f12={tra:'0.4 Ω|0,4 Ω: la continuidad no revela espiras en corto. Extráelo para medir su inductancia.'};FO.f13={tl:'0.02 V|0,02 V entre cátodo y ánodo: en cortocircuito.'};
 FO.f14={out:'0.2 Ω|0,2 Ω entre los bornes de salida: cortocircuito en el borne o en la carga.'};FO.f15={led:'OL|Abierto en ambos sentidos: LED averiado.'};
 FOUT.f6={ent:'OL|Borne quemado: sin continuidad entre tornillo y patilla.'};FOUT.f7=FO.f7;FOUT.f8=FO.f8;FOUT.f9={fus:'OL|Circuito abierto: fusible fundido.',pte:'0.00 V|0,00 V en dos diodos: puente en corto, confirmado.'};
 FOUT.f10={cap:'22 µF|22 µF de 100 µF nominales y ESR de 4 Ω: seco, confirmado.'};FOUT.f12={tra:'0.1 Ω|Inductancia del primario muy por debajo de la nominal: espiras en corto, confirmado.'};
 FOUT.f13={tl:'0.02 V|0,02 V entre cátodo y ánodo fuera de placa: confirmado.'};FOUT.f14={out:'0.2 Ω|Puente de estaño entre los dos polos del borne.'};FOUT.f15=FO.f15;
 FX.f6='El borne de entrada está quemado. Hay 230 V en el cable, pero no llegan a la placa: ninguna pista tiene tensión.';
 FX.f7='El fusible se ha abierto por envejecimiento, sin cortocircuito detrás. Es el único caso en que basta con reponerlo, y solo después de comprobar que el puente y el MOSFET miden bien.';
 FX.f8='Un devanado de la bobina del filtro está abierto, a menudo por una soldadura agrietada. La alterna llega hasta el fusible y se detiene en L1.';
 FX.f9='El puente rectificador está en corto y ha fundido el fusible. No lo repongas sin cambiar antes el puente.';
 FX.f10='El condensador principal ha perdido capacidad. La alta tensión tiene mucho rizado de 100 Hz, que aparece también en la salida como zumbido.';
 FX.f11='El control PWM tiene alimentación pero no genera impulsos. Nada conmuta y el condensador principal queda cargado al desenchufar.';
 FX.f12='El transformador tiene espiras en corto. El MOSFET ve una sobrecorriente en cada intento y el control se protege en ráfagas.';
 FX.f13='El TL431 está en corto y mantiene encendido el optoacoplador. El control cree que la salida está alta y la reduce a unos 5 V.';
 FX.f14='Hay un cortocircuito en la salida. La fuente intenta arrancar, detecta sobrecorriente y se detiene, en ráfagas. Desconecta la carga para saber si el corto está en la placa.';
 FX.f15='El LED indicador está abierto. La fuente funciona y entrega 12 V, pero parece muerta: nunca te fíes del piloto para decidir si hay tensión.';
 function conv(){return st.plug&&st.v>100&&F().conv!=='no'}
 function fEval(f){var sv=[st.plug,st.v,st.f],o={},k;st.plug=true;st.f=f;st.v=acS(2)?322:0;for(k in P){var a=gnd(k,'ac').split('|')[0];o[k]=parseFloat(a)>0?a:gnd(k,'dc').split('|')[0]}st.plug=sv[0];st.v=sv[1];st.f=sv[2];return o}
 function fData(f){var k=FC[f],u=P[k].userData,oth=[],q,sel=$('sF'),t=sel.options[sel.selectedIndex]?sel.options[sel.selectedIndex].text:u.ref;for(q in (FO[f]||{}))if(q!==k)oth.push([P[q].userData.ref+' '+P[q].userData.name,FO[f][q]]);
  return {title:t,x:FX[f],ref:u.ref+' '+u.name,pr:u.pr,base:fEval(''),flt:fEval(f),nm:function(z){return P[z].userData.ref+' '+P[z].userData.name},inF:(FO[f]||{})[k],inN:OFF[k],outF:(FOUT[f]||{})[k],oth:oth,
   fix:'Con la fuente desenchufada y el condensador principal descargado, desuelda '+u.ref+', comprueba que el recambio tiene las mismas características ('+u.pr+') y suéldalo respetando su orientación.'+(oth.length?' Sustituye también '+oth.map(function(o){return o[0]}).join(' y ')+'.':'')+' Primer arranque con bombilla en serie. Cuando lo tengas localizado y medido, pulsa «Reparar la avería».'}}
 function fxRender(){var el=$('sFx');if(st.f)fShow(el,fData(st.f));else if(st.fixed)fFixed(el,st.fixed);else{el.textContent=FX[''];el.style.borderLeftColor='';el.style.background=''}}
 function gnd(k,m){var V=Math.round(st.v);if(k==='tra')return '----|El transformador se comprueba sin tensión, en modo de continuidad.';if(k==='led')k='out';
  if(m==='ac'){var lv=k==='ent'?st.plug:k==='fus'?acS(1):k==='emi'?acS(2):false;return lv?'230 V~':'0.0 V~|0 V en alterna.'+(PRI[k]&&k!=='ent'&&k!=='fus'&&k!=='emi'&&st.v>5?' Cuidado: en este punto la tensión es continua. Cambia a V continua.':'')}
  if(k==='ent'||k==='fus'||k==='emi')return '0.0 V|0 V en continua.'+(st.plug?' Cuidado: aquí la tensión es alterna. Cambia a V alterna.':'');
  if(k==='pwm'&&st.f==='f11'&&st.v>100)return '16 V|16 V de alimentación presentes, pero el integrado no genera impulsos.';
  if(PRI[k]&&k!=='pwm'){if(st.f==='f10'&&st.plug&&V>100)return '290 V|Media de 290 V con 60 Vpp de rizado a 100 Hz: el condensador principal ha perdido capacidad.';return V+' V'}
  if(!conv())return '0.0 V';return (FD[st.f]||{})[k]||DC[k]}
 function across(k,m){var V=Math.round(st.v);if(m==='ac')return (k==='fus'&&acS(0)&&F().blown)?'230 V~|230 V sobre el fusible: está abierto y toda la tensión de red cae en él.':'0.0 V~|0 V en alterna sobre este componente.';
  if(k==='cap')return V+' V|'+V+' V entre los terminales del condensador.';if(k==='mos')return V+' V|'+V+' V de valor medio entre drenador y fuente.';
  if(k==='rar'){var d=Math.max(0,V-(conv()?15:0));return d+' V|'+d+' V de caída en las resistencias de arranque.'}
  if(k==='ocap'||k==='out'||k==='led')return gnd(k,'dc');if(k==='dio')return conv()?'0.4 V|0,4 V de caída media: el diodo conduce.':'0.0 V';
  if(k==='fus')return '0.0 V|0 V de caída en continua. Prueba en V alterna.';return '----|Sobre este componente la medida de tensión aporta poco. Mide respecto a masa.'}
 function read(k){var s,m=st.mode,V=Math.round(st.v),b=st.blk,same=!b||b===k,x='';
  if(m==='ohm'){if(st.plug)return ['ERR','Nunca midas continuidad ni diodos con el equipo enchufado: puedes destruir el multímetro y recibir una descarga.',1];
   if(k===st.ext){s=same?((FOUT[st.f]||{})[k]||OUT[k]||'----|Este componente necesita un circuito de prueba específico.'):'OL|Coloca las dos puntas sobre el componente extraído para medirlo.';x=' Medido fuera de placa.'}
   else{if(PRI[k]&&st.v>5)return ['ERR','El condensador principal sigue cargado a '+V+' V. Descárgalo antes de medir en el primario.',1];
    s=same?((FO[st.f]||{})[k]||OFF[k]):'----|Para comprobar un componente coloca las dos puntas sobre él, o deja la negra en automático.';if(same)x=' Medido en placa.'}}
  else if(k===st.ext)s='0.0 V|El componente está fuera de la placa: no tiene tensión.';
  else if(!b)s=gnd(k,m);else if(b===k)s=across(k,m);
  else if(b===st.ext)s='----|La punta negra está en un componente extraído: no hay circuito.';
  else if(!!PRI[k]!==!!PRI[b])s='FLOT|Primario y secundario están aislados: no hay referencia común y la lectura flota. Lleva la punta negra a la masa de la misma zona.';
  else{var a=parseFloat(gnd(k,m)),c=parseFloat(gnd(b,m));if(isNaN(a)||isNaN(c))s='----|Medida sin sentido entre estos dos puntos.';else{var df=Math.abs(a-c);s=(df>=100?Math.round(df):df.toFixed(1))+' V|Diferencia de tensión entre los dos puntos.'}}
  var p=s.split('|'),w=m!=='ohm'&&k!==st.ext&&PRI[k]&&k!=='pwm'&&((k==='ent'||k==='fus'||k==='emi')?st.plug:st.v>50);
  return [p[0],(p[1]||p[0].replace('.',','))+x+(w?' Zona primaria con tensión peligrosa: una sola mano y sin tocar la placa.':''),w?2:0]}
 function screen(t,bpd){var x=scv.getContext('2d');x.fillStyle='#b9c7a3';x.fillRect(0,0,256,112);x.fillStyle='#1a1a1a';x.font='bold 18px monospace';x.textAlign='left';x.fillText({dc:'V DC',ac:'V AC',ohm:'CONTINUIDAD',dio:'DIODO'}[st.mode],10,24);
  x.font='bold '+(t.length>7?44:56)+'px monospace';x.textAlign='right';x.fillText(t,246,92);if(bpd){x.font='bold 18px monospace';x.fillText(')))',246,24)}stx.needsUpdate=true}
 function ui(){$('sP').textContent=st.plug?'Desenchufar':'Enchufar a la red';fxRender();
  for(var f in dmg)dmg[f].forEach(function(o){o.visible=f===st.f});fg.material.color.setHex(F().blown?0x1a1a1a:0xddeeff);fg.material.opacity=F().blown?0.92:0.45;
  dial.rotation.y={dc:0.7,ac:0,ohm:-0.7,dio:-1.3}[st.mode];[].forEach.call($('seguridad').querySelectorAll('.modes button'),function(b){b.classList.toggle('on',b.getAttribute('data-m')===st.mode)});
  [].forEach.call($('seguridad').querySelectorAll('#seguridad .sim > .prb button[data-p]'),function(b){b.classList.toggle('on',b.getAttribute('data-p')===st.act)});
  [].forEach.call($('sSteps').children,function(li){li.classList.toggle('on',li.getAttribute('data-s')===st.sel)});
  $('sG').className=st.blk?'ghost':'';$('sX').textContent=st.ext?'Volver a montar '+P[st.ext].userData.ref:'Extraer componente seleccionado';$('sSnd').textContent=MUTE?'Pitido: silenciado':'Pitido: activado';st.last='';try{var lb=liveRead();if(lb&&lb[0][3])beep()}catch(e){}}
 function note(t){$('sRead').textContent=t;$('sRead').className='msg ko';st.hold=performance.now()+3500;st.last=''}
 $('sP').onclick=function(){if(!st.plug&&st.ext){note('Vuelve a montar el componente extraído antes de enchufar.');return}st.plug=!st.plug;st.dis=false;ui()};
 $('sD').onclick=function(){if(st.plug){note('Desenchufa primero: no se descarga un condensador con la red conectada.');return}st.dis=true};
 [].forEach.call($('seguridad').querySelectorAll('#seguridad .sim > .prb button[data-p]'),function(b){b.onclick=function(){st.act=b.getAttribute('data-p');ui()}});
 $('sG').onclick=function(){st.blk=null;st.bp=null;place();ui()};btns3($('seguridad').querySelectorAll('button[data-p3]'),cam,ctl);$('sSnd').onclick=function(){MUTE=!MUTE;ui()};$('sMv').onclick=function(){if(!ctl)return;var pan=ctl.mouseButtons.LEFT===THREE.MOUSE.ROTATE;ctl.mouseButtons.LEFT=pan?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;ctl.touches.ONE=pan?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;this.textContent=pan?'Arrastre en 3D: mover':'Arrastre en 3D: girar'};
 $('sL').onclick=function(){var v=!lbs[0].visible;lbs.forEach(function(l){l.visible=v});this.textContent=v?'Ocultar etiquetas':'Mostrar etiquetas'};
 $('sX').onclick=function(){if(st.ext){st.ext=null;place();ui();return}if(!st.sel){note('Selecciona primero un componente con la punta roja.');return}
  if(st.plug||st.v>5){note('Nunca desueldes con tensión: desenchufa y descarga el condensador principal antes de extraer un componente.');return}st.ext=st.sel;if(st.blk&&st.blk!==st.sel)st.blk=null;place();ui()};
 $('sF').onchange=function(){st.f=this.value;st.fixed=null;ui()};
 $('sFix').onclick=function(){if(!st.f){note('No hay ninguna avería activa que reparar.');return}if(st.plug||st.v>5){note('Desenchufa y descarga el condensador principal antes de reparar: nunca se suelda con tensión.');return}st.fixed=fData(st.f);st.f='';$('sF').value='';if(st.ext){st.ext=null;place()}ui()};
 [].forEach.call($('seguridad').querySelectorAll('.modes button'),function(b){b.onclick=function(){st.mode=b.getAttribute('data-m');ui()}});
 var ray=new THREE.Raycaster(),dn=null;el.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY]});
 el.addEventListener('pointerup',function(e){if(!dn||Math.abs(e.clientX-dn[0])+Math.abs(e.clientY-dn[1])>8)return;var u=pick(e,el,cam,sc,ray);if(u)choose(u)});
 function choose(u){$('sInfo').innerHTML='<b>'+u.ref+' · '+u.name+'.</b> '+u.info+' <b>Propiedades:</b> '+u.pr+'. <b>Avería típica:</b> '+u.bad;
  if(st.act==='b'){st.blk=u.key;st.bp=null;if(!st.sel&&st.rp==null)st.sel=u.key}else{st.sel=u.key;st.rp=null}st.hold=0;place();ui()}

 /* Vista 2D: pistas de cobre y sentido de la corriente */
 var c2=$('s2d'),x2=c2.getContext('2d'),mir=false,CW=876,CH=420;
 function mx(x){return ((mir?-x:x)+7.3)/14.6*CW}function mz(z){return (z+3.5)/7*CH}
 var CD={pl:function(){return acS(0)},a1:function(){return acS(1)},a2:function(){return acS(2)},hv:function(){return st.v>5},hvf:function(){return st.v>100},vc:function(){return st.v>100&&st.f!=='f2'},
  sw:function(){return !!st.sw},fb:function(){return !!st.sw&&!F().nofb},no:function(){return false}};
 var KC={a:'#ff9800',h:'#ff5252',s:'#69d27a',g:'#42a5f5',r:'#dfe6ea'};
 /* [puntos en sentido de la corriente, anchura, color, pastillas (s inicio, e fin), condición de tensión, condición de corriente] */
 var NET=[
  [[[-6.6,1.3],[-6.95,0.9],[-6.95,-1.7]],8,'a','se','pl','a2'],[[[-5.45,-1.7],[-5.2,-2.2],[-4.9,-2.2]],8,'a','se','a1','a2'],[[[-4.1,-2.2],[-3.4,-2.2]],8,'a','se','a2','a2'],
  [[[-3.4,-1.5],[-3.7,-1.3],[-4.1,-1.3]],8,'r','se','no','a2'],[[[-4.9,-1.3],[-5.3,-1.3],[-5.7,-0.9],[-5.7,1.4],[-6.2,1.9]],8,'r','se','no','a2'],
  [[[-2.6,-2.2],[-2.0,-2.8],[0.55,-2.8],[0.55,-1.6]],9,'h','se','hv','sw'],[[[-1.6,-2.8],[-1.6,0.7]],9,'h','e','hv','sw'],
  [[[0.55,-1.0],[0.0,-1.3],[0.0,-1.9]],9,'h','se','hv','sw'],[[[-0.3,-1.9],[-0.3,1.5],[-1.6,1.5]],9,'r','se','no','sw'],
  [[[-1.6,1.5],[-2.3,1.5],[-2.3,-1.0],[-2.6,-1.5]],9,'r','e','no','a2'],
  [[[-1.6,0.4],[-2.0,0.4]],4,'h','e','hv','hvf'],[[[-2.6,0.4],[-2.85,0.4]],4,'h','se','hv','hvf'],[[[-3.55,0.4],[-4.5,1.3],[-4.5,1.95]],4,'g','se','vc','vc'],
  [[[-3.9,1.95],[-3.5,1.5],[-2.3,1.5]],4,'r','s','no','vc'],
  [[[-3.9,2.5],[-3.5,2.8],[-0.75,2.8],[-0.75,1.85]],4,'g','se','sw','sw'],[[[-0.75,1.15],[-0.75,-1.6],[-0.6,-1.9]],4,'g','se','sw','sw'],
  [[[0.8,2.3],[0.4,3.2],[-4.9,3.2],[-4.9,2.75],[-4.5,2.5]],4,'g','se','fb','fb'],
  [[[1.75,-1.3],[2.6,-2.2],[3.1,-2.2]],9,'s','se','sw','sw'],[[[3.7,-2.2],[4.5,-1.6],[4.5,0.55]],9,'s','se','sw','sw'],[[[4.5,-1.6],[5.6,-1.6],[6.3,-0.9],[6.3,0.2]],9,'s','e','sw','sw'],
  [[[6.3,1.0],[5.6,1.2],[2.4,1.2],[2.4,0.35],[1.75,-0.3]],9,'r','se','no','sw'],[[[5.1,-0.55],[5.1,1.2]],9,'r','s','no','sw'],
  [[[6.3,0.2],[6.9,0.5],[6.9,2.5],[6.5,2.5]],4,'s','e','sw','sw'],[[[5.9,2.5],[5.6,2.0],[5.6,1.2]],4,'r','s','no','sw'],
  [[[6.5,2.5],[6.2,3.1],[3.6,3.1],[3.6,2.3]],4,'s','e','sw','sw'],[[[3.3,2.3],[3.3,2.75],[1.9,2.75],[1.5,2.5]],4,'g','se','fb','fb'],[[[3.0,2.3],[3.0,1.2]],4,'r','s','no','sw']];
 var cuM4=M(0xc98a4b,{metalness:0.6,roughness:0.35});NET.forEach(function(n){cu3(sc,n[0],n[1]/9*0.2,0.127,cuM4)});var nf4=netFlow(sc,NET,0.22);
 var JP=[[[-2.0,0.4],[-2.6,0.4],'J1'],[[-0.75,1.85],[-0.75,1.15],'J2']],XP=[[4.5,-0.55],[5.1,0.55],[1.5,2.1],[0.8,2.6],[-1.6,1.5]];
 var SZ={ent:[1.1,1.3],fus:[1.9,0.6],emi:[1.5,1.5],pte:[1.3,1.1],cap:[1.9,1.9],rar:[0.9,1.0],pwm:[1.0,0.9],mos:[1.0,0.5],tra:[2.2,2.0],opt:[1.0,0.7],dio:[1.0,0.5],ocap:[1.1,2.2],tl:[0.9,0.5],out:[1.1,1.3],led:[0.9,0.5]};
 var SEQ=['ent','fus','emi','pte','cap','rar','pwm','mos','tra','dio','ocap','out','led','tl','opt'];
 SEQ.forEach(function(k,i){lbs.push(numLabel(i+1,P[k],P[k].userData.h+0.92))});stepList($('sSteps'),SEQ.map(function(k){return P[k].userData}),choose);
 function poly(n){x2.beginPath();n[0].forEach(function(q,i){i?x2.lineTo(mx(q[0]),mz(q[1])):x2.moveTo(mx(q[0]),mz(q[1]))})}
 function pad(q,r){x2.fillStyle='#d9a066';x2.beginPath();x2.arc(mx(q[0]),mz(q[1]),r,0,7);x2.fill();x2.fillStyle='#0b2e1f';x2.beginPath();x2.arc(mx(q[0]),mz(q[1]),r*0.38,0,7);x2.fill()}
 function draw2(tt){x2.setLineDash([]);x2.fillStyle=mir?'#0f4f33':'#156a45';x2.fillRect(0,0,CW,CH);x2.save();x2.beginPath();x2.rect(0,0,CW,CH);x2.clip();x2.translate(CW/2+V2.ox,CH/2+V2.oy);x2.scale(V2.z,V2.z);x2.translate(-CW/2,-CH/2);var xa=mx(-7.3),xb=mx(0.95);
  x2.fillStyle='rgba(198,40,40,0.16)';x2.fillRect(Math.min(xa,xb),0,Math.abs(xb-xa),CH);var ia=mx(0.95),ib=mx(1.35);x2.fillStyle='rgba(255,255,255,0.14)';x2.fillRect(Math.min(ia,ib),0,Math.abs(ib-ia),CH);
  x2.fillStyle='#07261a';x2.fillRect(Math.min(mx(1.05),mx(1.25)),mz(1.75),Math.abs(mx(1.25)-mx(1.05)),mz(3.3)-mz(1.75));
  x2.lineCap='round';x2.lineJoin='round';
  NET.forEach(function(n){poly(n);x2.strokeStyle=mir?'#c98a4b':'rgba(201,138,75,0.45)';x2.lineWidth=n[1]+3;x2.stroke()});
  NET.forEach(function(n){if(!CD[n[4]]())return;poly(n);x2.strokeStyle=KC[n[2]];x2.globalAlpha=0.55;x2.lineWidth=Math.max(2,n[1]-4);x2.stroke();x2.globalAlpha=1});
  NET.forEach(function(n){if(!CD[n[5]]())return;poly(n);x2.strokeStyle=KC[n[2]];x2.lineWidth=Math.max(2.5,n[1]-5);x2.setLineDash([9,13]);x2.lineDashOffset=-tt*20;x2.stroke();x2.setLineDash([]);
   x2.fillStyle='#fff';for(var i=1;i<n[0].length;i++){var a=n[0][i-1],b=n[0][i],ax=mx(a[0]),ay=mz(a[1]),bx2=mx(b[0]),by=mz(b[1]),d=Math.hypot(bx2-ax,by-ay);if(d<46)continue;
    var an=Math.atan2(by-ay,bx2-ax),cx=(ax+bx2)/2,cy=(ay+by)/2;x2.save();x2.translate(cx,cy);x2.rotate(an);x2.beginPath();x2.moveTo(8,0);x2.lineTo(-5,-6);x2.lineTo(-5,6);x2.closePath();x2.fill();x2.restore()}});
  NET.forEach(function(n){var r=n[1]>5?7:5;if(n[3].indexOf('s')>=0)pad(n[0][0],r);if(n[3].indexOf('e')>=0)pad(n[0][n[0].length-1],r)});XP.forEach(function(q){pad(q,6)});
  x2.font='bold 12px monospace';x2.textAlign='center';
  JP.forEach(function(j){pad(j[0],5);pad(j[1],5);x2.strokeStyle=mir?'rgba(255,255,255,0.5)':'#e8e8e8';x2.lineWidth=mir?1.5:3;x2.setLineDash(mir?[4,4]:[]);x2.beginPath();x2.moveTo(mx(j[0][0]),mz(j[0][1]));x2.lineTo(mx(j[1][0]),mz(j[1][1]));x2.stroke();x2.setLineDash([]);
   x2.fillStyle='#fff';x2.fillText(j[2],(mx(j[0][0])+mx(j[1][0]))/2+(j[2]==='J2'?18:0),(mz(j[0][1])+mz(j[1][1]))/2-(j[2]==='J1'?9:0))});
  for(var k in SZ){var u=P[k],w=SZ[k][0]/14.6*CW,h=SZ[k][1]/7*CH,cx=mx(u.position.x),cy=mz(u.position.z);x2.strokeStyle=mir?'rgba(255,255,255,0.35)':'rgba(255,255,255,0.9)';x2.lineWidth=1.5;x2.setLineDash(mir?[5,4]:[]);
   if(k==='cap'){x2.beginPath();x2.arc(cx,cy,w/2,0,7);x2.stroke()}else x2.strokeRect(cx-w/2,cy-h/2,w,h);x2.setLineDash([]);
   x2.fillStyle='#fff';x2.fillText(u.userData.ref,cx,cy-h/2-5);
   if(FC[st.f]===k){x2.strokeStyle='rgba(255,60,60,'+(0.55+0.45*Math.sin(tt*6))+')';x2.lineWidth=4;x2.beginPath();x2.arc(cx,cy,Math.max(w,h)/2+9,0,7);x2.stroke()}
   var q=SEQ.indexOf(k);if(q>=0){x2.fillStyle='#ffd54f';x2.beginPath();x2.arc(cx-w/2,cy+h/2,9,0,7);x2.fill();x2.fillStyle='#111';x2.fillText(q+1,cx-w/2,cy+h/2+4)}
   if(k===st.sel||k===st.blk){var both=k===st.sel&&(k===st.blk);if(k===st.sel){x2.fillStyle='#ff1744';x2.beginPath();x2.arc(cx-(both?7:0),cy,6,0,7);x2.fill()}if(k===st.blk){x2.fillStyle='#000';x2.strokeStyle='#fff';x2.lineWidth=1.5;x2.beginPath();x2.arc(cx+(both?7:0),cy,6,0,7);x2.fill();x2.stroke()}}}
  x2.font='bold 13px sans-serif';x2.fillStyle='#ffb3ab';x2.fillText('PRIMARIO · hasta 325 V',mx(-4.4),CH-8);x2.fillStyle='#9fe3d8';x2.fillText('SECUNDARIO · aislado',mx(4.6),CH-8);
  x2.fillStyle='#fff';x2.textAlign=mir?'right':'left';x2.fillText(mir?'CARA DE COBRE (en espejo)':'CARA DE COMPONENTES',mir?CW-10:10,16)
  var pq=probeXY();x2.restore();var rp=vt(pq[0]),bp=vt(pq[1]);
  Z2=meter2d(x2,CW,CH,{mode:st.mode,act:st.act,disp:st.rd?st.rd[0]:'----',text:st.rd?st.rd[1]:'Pulsa un componente del trazado para medirlo. El modo y la punta se eligen en el propio multímetro.',warn:st.rd?st.rd[2]===1:0,beep:st.rd?st.rd[3]:0,red:rp,black:bp})}
 var NETN=['ent','fus','emi','g','g','cap','cap','mos','g','g','cap','cap','pwm','g','x','x','x','x','dio','out','g','g','out','g','out','opt','g'];NET.forEach(function(n,i){n[6]=NETN[i]});
 var ST=st,NETS=NET,SPLIT=0.95,CL=[],CLM={};for(var kk in SZ){CL.push({k:kk,x:P[kk].position.x,z:P[kk].position.z,w:SZ[kk][0],d:SZ[kk][1]});CLM[kk]=CL[CL.length-1]}
 function VOLT(k,m){return gnd(k,m)}function ZK(k){return PRI[k]?'p':'s'}function REF(k){return P[k].userData.ref}function NAME(k){return P[k].userData.name}
 function TAB(k){return (k===st.ext?((FOUT[st.f]||{})[k]||OUT[k]):((FO[st.f]||{})[k]||OFF[k]))||'----|Sin lectura útil en este punto.'}
 function HOT(n){return !!PRI[n]&&n!=='pwm'&&((n==='ent'||n==='fus'||n==='emi')?st.plug:st.v>50)}function LIVE(){return st.plug}
 function BLOCK(R,B){return ((R&&zn(R)==='p')||(B&&zn(B)==='p'))&&st.v>5?'El condensador principal sigue cargado a '+Math.round(st.v)+' V. Descárgalo antes de medir en el primario.':null}
 function GAUTO(z){return z==='p'?[-0.5,1.9]:[6.5,1.2]}function INFO(t){$('sInfo').textContent=t}
 var V2={z:1,ox:0,oy:0,mv:false,dn:null};
 function vclamp(){var m=(V2.z-0.25)/2;V2.ox=Math.max(-CW*m,Math.min(CW*m,V2.ox));V2.oy=Math.max(-CH*m,Math.min(CH*m,V2.oy));c2.style.touchAction=V2.z>1?'none':'';c2.style.cursor=V2.z>1?'grab':'pointer'}
 function vt(q){return q?[(q[0]-CW/2)*V2.z+CW/2+V2.ox,(q[1]-CH/2)*V2.z+CH/2+V2.oy]:q}
 function vi(px,py){return [(px-CW/2-V2.ox)/V2.z+CW/2,(py-CH/2-V2.oy)/V2.z+CH/2]}
 function vzoom(f,px,py){var z=Math.max(1,Math.min(6,V2.z*f)),k=z/V2.z;if(px===undefined){px=CW/2;py=CH/2}V2.ox=px-CW/2-(px-CW/2-V2.ox)*k;V2.oy=py-CH/2-(py-CH/2-V2.oy)*k;V2.z=z;vclamp()}
 function vpos(e){var r=c2.getBoundingClientRect();return [(e.clientX-r.left)/r.width*CW,(e.clientY-r.top)/r.height*(CH+130)]}
 c2.addEventListener('wheel',function(e){var q=vpos(e);if(q[1]>CH)return;e.preventDefault();vzoom(e.deltaY<0?1.2:1/1.2,q[0],q[1])},{passive:false});
 c2.addEventListener('pointerdown',function(e){var q=vpos(e);V2.mv=false;V2.dn=q[1]<=CH?[q[0],q[1],V2.ox,V2.oy]:null});
 c2.addEventListener('pointermove',function(e){if(!V2.dn||!e.buttons)return;var q=vpos(e),dx=q[0]-V2.dn[0],dy=q[1]-V2.dn[1];if(Math.abs(dx)+Math.abs(dy)>6)V2.mv=true;if(V2.mv){V2.ox=V2.dn[2]+dx;V2.oy=V2.dn[3]+dy;vclamp()}});
 c2.addEventListener('pointerup',function(){V2.dn=null});
 c2.tabIndex=0;c2.addEventListener('keydown',function(e){var q=e.key.length>1?DIR[e.key]:null;if(q){e.preventDefault();V2.ox+=q[0]*CW*0.08;V2.oy-=q[1]*CH*0.08;vclamp()}else if(e.key==='+'||e.key==='-'){e.preventDefault();vzoom(e.key==='+'?1.2:1/1.2)}});
 [].forEach.call(c2.closest('.sim').querySelectorAll('button[data-z]'),function(b){b.onclick=function(){var a=b.getAttribute('data-z');if(a==='fit'){V2.z=1;V2.ox=0;V2.oy=0;vclamp()}else if(DIR[a]){V2.ox+=DIR[a][0]*CW*0.12;V2.oy-=DIR[a][1]*CH*0.12;vclamp()}else vzoom(a==='in'?1.4:1/1.4)}});
 var PADS=padsOf(NETS);
 function tg(pi,k){return pi!=null?{pad:PADS[pi]}:k?{k:k}:null}
 function compsAt(T){if(T.k)return [T.k];var r=[];CL.forEach(function(p){if(Math.abs(T.pad.x-p.x)<=p.w/2+0.3&&Math.abs(T.pad.z-p.z)<=p.d/2+0.3)r.push(p.k)});return r}
 function zn(T){return T.k?ZK(T.k):(SPLIT!==undefined&&T.pad.x<SPLIT?'p':'s')}
 function pname(T){if(T.k)return REF(T.k)+' '+NAME(T.k);var cs=compsAt(T);return 'Punto de soldadura'+(cs.length?' de '+cs.map(REF).join(' y '):' de pista')+(T.pad.node==='g'?' (masa)':'')}
 function readP(){var R0=tg(ST.rp,ST.sel),B0=tg(ST.bp,ST.blk);return padRead({mode:ST.mode,live:LIVE(),block:BLOCK(R0,B0),R:R0,B:B0,volt:VOLT,zone:zn,comps:compsAt,tab:TAB,ref:REF,hot:function(T){return HOT(T.k||T.pad.node)}})}
 function liveRead(){if(!(ST.sel||ST.rp!=null))return null;var usep=ST.rp!=null||ST.bp!=null,real=ST.mode,r,t,B0;if(real==='dio')ST.mode='ohm';try{r=usep?readP():read(ST.sel)}finally{ST.mode=real}r=dconv(r,real);
  if(usep){B0=tg(ST.bp,ST.blk);t=pname(tg(ST.rp,ST.sel))+(B0?' respecto a '+pname(B0):'')+': '+r[1]}else t=REF(ST.sel)+' '+NAME(ST.sel)+(ST.blk&&ST.blk!==ST.sel?' respecto a '+REF(ST.blk):'')+': '+r[1];return [r,t]}
 function padAt(e){var r=c2.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*CW,py=(e.clientY-r.top)/r.height*(CH+130),b=-1,bd=13,iv;if(py>CH)return -1;iv=vi(px,py);px=iv[0];py=iv[1];for(var i=0;i<PADS.length;i++){var d=Math.hypot(px-mx(PADS[i].x),py-mz(PADS[i].z));if(d<bd){bd=d;b=i}}return b}
 function choosePad(i){if(ST.act==='b'){ST.bp=i;ST.blk=null}else{ST.rp=i;ST.sel=null}ST.hold=0;INFO(pname({pad:PADS[i]})+'. Punto de conexión sobre el cobre: aquí puedes apoyar una punta del multímetro.');place();ui()}
 function probeXY(){var rp=null,bp=null,k=ST.sel,b=ST.blk;if(ST.rp!=null)rp=[mx(PADS[ST.rp].x),mz(PADS[ST.rp].z)];else if(k)rp=[mx(CLM[k].x)-(b===k?7:0),mz(CLM[k].z)];
  if(ST.bp!=null)bp=[mx(PADS[ST.bp].x),mz(PADS[ST.bp].z)];else if(b)bp=[mx(CLM[b].x)+(b===k?7:0),mz(CLM[b].z)];else if(rp){if(k&&k===ST.ext)bp=[rp[0]+14,rp[1]];else{var g=GAUTO(zn(tg(ST.rp,k)));bp=[mx(g[0]),mz(g[1])]}}
  [[ST.rp,'#ff1744'],[ST.bp,'#ffffff']].forEach(function(a){if(a[0]==null)return;x2.strokeStyle=a[1];x2.lineWidth=3;x2.beginPath();x2.arc(mx(PADS[a[0]].x),mz(PADS[a[0]].z),11,0,7);x2.stroke()});return [rp,bp]}
 var Z2=[];function zact(z){if(z[4]==='m')st.mode=z[5];else st.act=z[5];ui()}
 function hit2(e){var r=c2.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*CW,py=(e.clientY-r.top)/r.height*(CH+130);if(py>CH)return null;var iv=vi(px,py);px=iv[0];py=iv[1];for(var k in SZ){var u=P[k],w=SZ[k][0]/14.6*CW/2+6,h=SZ[k][1]/7*CH/2+6;if(Math.abs(px-mx(u.position.x))<=w&&Math.abs(py-mz(u.position.z))<=h)return u.userData}return null}
 c2.addEventListener('pointermove',function(e){var pi=padAt(e);if(pi>=0){tipShow(e,pname({pad:PADS[pi]}),'Pulsa para apoyar aquí la punta '+(ST.act==='b'?'negra':'roja')+'.');return}var u=hit2(e);u?tipShow(e,u.ref+' · '+u.name,u.pr):tipHide()});c2.addEventListener('pointerleave',tipHide);
 c2.addEventListener('click',function(e){if(V2.mv){V2.mv=false;return}var r=c2.getBoundingClientRect(),z=zoneAt(Z2,(e.clientX-r.left)/r.width*CW,(e.clientY-r.top)/r.height*(CH+130));if(z){zact(z);return}var pi=padAt(e);if(pi>=0){choosePad(pi);return}var u=hit2(e);if(u)choose(u)});
 [].forEach.call($('seguridad').querySelectorAll('button[data-v]'),function(b){b.onclick=function(){mir=b.getAttribute('data-v')==='s';[].forEach.call($('seguridad').querySelectorAll('button[data-v]'),function(o){o.classList.toggle('on',o===b)})}});
 hover(el,cam,sc,ray);keys3(el,cam,ctl);ui();place();screen('----');
 var lw=0,t0=performance.now(),tt=0;
 T4=function(){var w=box.clientWidth;if(!w)return;if(w!==lw){lw=w;var h=Math.round(w*0.6);rd.setSize(w,h,false);el.style.width=w+'px';el.style.height=h+'px'}
  var now=performance.now(),dt=Math.min(0.1,(now-t0)/1000);t0=now;tt+=dt;
  if(acS(2))st.v+=(322-st.v)*Math.min(1,dt*4);else st.v*=Math.exp(-dt/(st.dis?0.3:(F().conv==='no'?240:25)));if(st.v<0.5){st.v=0;st.dis=false}
  var cv=F().conv,sw=conv()&&(cv==='hic'?(tt%1.5)<0.25:cv==='ovp'?(tt%4)<1.5:true);st.sw=sw;
  run(pA,false,tt,0.35);run(pB,false,tt,0.9);run(pC,false,tt,0.6);run(pD,false,tt,0.4);nf4(tt,function(n){return CD[n]()});draw2(tt);
  lm.emissiveIntensity=(sw&&cv!=='hic'&&!F().noled)?1.5:0;capGlow.opacity=Math.min(0.35,st.v/322*0.35);
  var V=Math.round(st.v);$('sCap').innerHTML='Condensador principal: <span style="color:var('+(V>50?'--warn':'--ok')+')">'+V+' V</span> &nbsp; '+(V>50?'PELIGRO: no tocar':(V>5?'Aún con carga':'Descargado'))+(st.plug?' &nbsp; Red conectada':' &nbsp; Desenchufada');
  var lr=now>st.hold?liveRead():null;if(lr){var r=lr[0],key=lr[1]+r[0]+st.mode;if(key!==st.last){st.last=key;screen(r[0],r[3]);$('sRead').textContent=lr[1];$('sRead').className='msg'+(r[2]===1?' ko':'');st.rd=[r[0],lr[1],r[2],r[3]]}}
  if(ctl)ctl.update();rd.render(sc,cam)};
})();

/* Motor común de laboratorio: placa 3D, multímetro de dos puntas, extracción, averías por componente y pistas 2D.
   Toda placa nueva del curso se define como una configuración de este motor, de modo que cada mejora llega a todas. */
function Lab(c){var root=$(c.el);if(!root)return null;var CW=876,CH=Math.round(876*c.D/c.W),HW=c.W/2,HD=c.D/2,f,h='<div class="row">';
 c.btns.forEach(function(b,i){h+='<button type="button" data-b="'+i+'"></button>'});
 h+='<label>Estado de la placa<select class="wide" data-r="f"><option value="">Funciona correctamente</option>';for(f in c.faults)h+='<option value="'+f+'">'+c.faults[f].t+'</option>';
 h+='</select></label><button type="button" data-r="fix">Reparar la avería</button></div><div class="row prb" style="margin-top:10px"><span style="font-size:13px;color:var(--mute)">Multímetro:</span><button type="button" data-m="dc">V continua</button><button type="button" data-m="ac">V alterna</button><button type="button" data-m="ohm">Continuidad</button><button type="button" data-m="dio">Diodo</button></div>'
 +'<div class="row prb" style="margin-top:10px"><span style="font-size:13px;color:var(--mute)">Punta que colocas al pulsar:</span><button type="button" data-p="r">Roja</button><button type="button" data-p="b">Negra</button><button type="button" data-r="g">Negra a masa automática</button><button type="button" data-r="x"></button><button type="button" data-r="l">Ocultar etiquetas</button><button type="button" class="ghost" data-r="snd">Pitido: activado</button><button type="button" class="ghost" data-r="mv">Arrastre en 3D: girar</button><span style="font-size:13px;color:var(--mute)">Mover la placa 3D:</span><button type="button" class="ghost" data-p3="l" aria-label="Mover a la izquierda">◀</button><button type="button" class="ghost" data-p3="u" aria-label="Mover arriba">▲</button><button type="button" class="ghost" data-p3="d" aria-label="Mover abajo">▼</button><button type="button" class="ghost" data-p3="r" aria-label="Mover a la derecha">▶</button></div>'
 +'<div data-r="3d" class="lab3d" style="margin-top:10px"></div><h4 style="margin-top:18px">Placa en 2D: pistas de cobre y sentido de la corriente</h4>'
 +'<div class="row prb"><button type="button" data-v="c">Cara de componentes</button><button type="button" data-v="s">Cara de cobre (vista inferior)</button><button type="button" class="ghost" data-z="in">Acercar +</button><button type="button" class="ghost" data-z="out">Alejar −</button><button type="button" class="ghost" data-z="fit">Ver entera</button><span style="font-size:13px;color:var(--mute)">Mover:</span><button type="button" class="ghost" data-z="l" aria-label="Mover a la izquierda">◀</button><button type="button" class="ghost" data-z="u" aria-label="Mover arriba">▲</button><button type="button" class="ghost" data-z="d" aria-label="Mover abajo">▼</button><button type="button" class="ghost" data-z="r" aria-label="Mover a la derecha">▶</button></div>'
 +'<div class="tw"><canvas data-r="2d" class="lab2d" width="'+CW+'" height="'+(CH+130)+'" aria-label="Trazado de pistas con el sentido de la corriente"></canvas></div>'
 +'<p style="font-size:14px;color:var(--mute);margin:6px 0 0">Los números amarillos, en el 3D y en el 2D, indican el orden en que la corriente recorre los componentes. Debajo de la placa 2D está el multímetro: elige el modo y la punta en el propio multímetro y pulsa un componente o un punto de soldadura (las pastillas de cobre) para apoyar ahí la punta. Con las dos puntas en las soldaduras de un mismo componente mides ese componente; en dos puntos de una misma pista compruebas su continuidad. En los modos de continuidad y diodo el multímetro pita cuando hay continuidad o un componente en cortocircuito. Para ver los detalles, acerca la placa con la rueda del ratón o los botones. Puedes moverla en cualquier dirección arrastrándola con el ratón, con los botones de flecha o con las flechas del teclado después de pulsar sobre ella.</p><h4 style="margin-top:18px">Recorrido de la corriente, paso a paso</h4><ol class="steps" data-r="steps"></ol>'
 +'<div class="out" data-r="st"></div><div class="msg" data-r="rd">Pulsa un componente de la placa para apoyar la punta roja y medir.</div><p data-r="in" style="margin:8px 0 0"></p><div class="tip" data-r="fx" style="margin-bottom:0"></div>';
 root.innerHTML=h;function R(n){return root.querySelector('[data-r="'+n+'"]')}function all(q,fn){[].forEach.call(root.querySelectorAll(q),fn)}
 var S={f:'',mode:'dc',sel:null,blk:null,rp:null,bp:null,act:'r',ext:null,hold:0,last:'',mir:false};for(f in c.state)S[f]=c.state[f];
 function note(t){R('rd').textContent=t;R('rd').className='msg ko';S.hold=performance.now()+3500;S.last=''}
 function fEval(f){var T={},o={},k;for(k in S)T[k]=S[k];c.btns.forEach(function(b){T[b.k]=true});T.f=f;c.parts.forEach(function(p){var a=c.volt(p.k,'ac',T).split('|')[0];o[p.k]=parseFloat(a)>0?a:c.volt(p.k,'dc',T).split('|')[0]});
  o._st=c.status(T).replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();return o}
 function fData(f){var F0=c.faults[f],k=F0.c,u=P[k].userData,oth=[],q;for(q in (c.IN[f]||{}))if(q!==k)oth.push([P[q].userData.ref+' '+P[q].userData.name,c.IN[f][q]]);
  return {title:F0.t,x:F0.x,ref:u.ref+' '+u.name,pr:u.pr,base:fEval(''),flt:fEval(f),nm:function(z){return P[z].userData.ref+' '+P[z].userData.name},inF:(c.IN[f]||{})[k],inN:c.IN[''][k],outF:(c.OUT[f]||{})[k],oth:oth,
   fix:'Con la placa sin alimentación'+(c.split!==undefined?' y los condensadores del primario descargados':'')+', desuelda '+u.ref+', comprueba que el recambio tiene las mismas características ('+u.pr+') y suéldalo respetando su orientación.'+(oth.length?' Sustituye también '+oth.map(function(o){return o[0]}).join(' y ')+'.':'')+' Cuando lo tengas localizado y medido, pulsa «Reparar la avería».'}}
 function fxRender(){var el=R('fx');if(S.f)fShow(el,fData(S.f));else if(S.fixed)fFixed(el,S.fixed);else{el.textContent=c.ok;el.style.borderLeftColor='';el.style.background=''}}
 if(!window.THREE){note('No se pudo cargar el motor 3D en este navegador.');return null}
 var rd;try{rd=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){note('Este navegador no admite gráficos 3D (WebGL).');return null}
 rd.setPixelRatio(Math.min(window.devicePixelRatio||1,2));var box=R('3d'),el=rd.domElement;box.appendChild(el);
 var sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,5/3,0.1,100);cam.position.set(0,c.W*0.85,HD+c.W*0.8);
 var ctl=THREE.OrbitControls?new THREE.OrbitControls(cam,el):null;if(ctl){ctl.target.set(0,0,c.D*0.2);ctl.maxPolarAngle=1.5;ctl.minDistance=3;ctl.maxDistance=26;ctl.enablePan=true;ctl.screenSpacePanning=true}else cam.lookAt(0,0,c.D*0.2);
 sc.add(new THREE.AmbientLight(0xffffff,0.8));var dl=new THREE.DirectionalLight(0xffffff,0.8);dl.position.set(4,12,8);sc.add(dl);
 var K={keep:{}};K.M=function(col,o){var q={color:col,roughness:0.6,metalness:0.1};for(var k in o)q[k]=o[k];return new THREE.MeshStandardMaterial(q)};
 K.mesh=function(g,m,x,y,z,par){var o=new THREE.Mesh(g,m);o.position.set(x||0,y||0,z||0);(par||sc).add(o);return o};
 K.cyl=function(r,hh,m,x,y,z,par,flat){var o=K.mesh(new THREE.CylinderGeometry(r,r,hh,24),m,x,y,z,par);if(flat)o.rotation.z=Math.PI/2;return o};
 K.bx=function(w,hh,d,m,x,y,z,par){return K.mesh(new THREE.BoxGeometry(w,hh,d),m,x,y,z,par)};K.metal=K.M(0xbfc5c9,{metalness:0.8,roughness:0.3});K.blk=K.M(0x1c1c1c);
 K.bx(c.W,0.2,c.D,K.M(0x14613f),0,0,0);var sp=c.split!==undefined;if(sp){K.bx(c.split+HW,0.02,c.D,K.M(0xc62828,{transparent:true,opacity:0.28}),(c.split-HW)/2,0.11,0);K.bx(0.4,0.022,c.D,K.M(0xf2f2f2,{transparent:true,opacity:0.85}),c.split+0.2,0.11,0)}
 var cuM=K.M(0xc98a4b,{metalness:0.6,roughness:0.35});c.nets.forEach(function(n){cu3(sc,n[0],n[1]/9*0.2,sp?0.127:0.106,cuM)});var nf=netFlow(sc,c.nets,0.2);
 var P={},lbs=[];c.parts.forEach(function(p){var g=new THREE.Group();g.position.set(p.x,0.1,p.z);g.userData={key:p.k,ref:p.ref,name:p.name,info:p.info,bad:p.bad,pr:p.pr,h:p.h};sc.add(g);P[p.k]=g;p.mk(g,K);lbs.push(refLabel(p.ref,g,p.h+0.45));var qi=c.seq.indexOf(p.k);if(qi>=0)lbs.push(numLabel(qi+1,g,p.h+0.92))});
 var mt=new THREE.Group();mt.position.set(-HW+1.6,0,HD+2.3);sc.add(mt);K.bx(2.1,0.5,3.3,K.M(0xf2b705),0,0.25,0,mt);K.bx(1.8,0.52,3,K.M(0x23272b),0,0.26,0,mt);
 var scv=document.createElement('canvas');scv.width=256;scv.height=112;var stx=new THREE.CanvasTexture(scv),scr=K.mesh(new THREE.PlaneGeometry(1.5,0.66),new THREE.MeshBasicMaterial({map:stx}),0,0.53,-0.95,mt);scr.rotation.x=-Math.PI/2;
 var dial=K.cyl(0.45,0.14,K.M(0x3a3f45),0,0.58,0.25,mt);K.bx(0.08,0.05,0.4,K.M(0xffffff),0,0.09,-0.2,dial);K.cyl(0.1,0.1,K.M(0xc62828),0.45,0.55,1.2,mt);K.cyl(0.1,0.1,K.blk,-0.45,0.55,1.2,mt);
 function probe(col){var q=new THREE.Group();K.cyl(0.1,1.4,K.M(col),0,1.2,0,q);K.cyl(0.025,0.5,K.metal,0,0.25,0,q);q.rotation.x=0.35;sc.add(q);return q}
 var pr=probe(0xc62828),pb=probe(0x111111),wr=K.mesh(new THREE.BufferGeometry(),K.M(0xc62828)),wb=K.mesh(new THREE.BufferGeometry(),K.M(0x111111));
 function wire(w,jx,q){var a=new THREE.Vector3(mt.position.x+jx,0.6,mt.position.z+1.2),b=new THREE.Vector3(q.position.x,q.position.y+1.75,q.position.z+0.68);
  var cv=new THREE.QuadraticBezierCurve3(a,new THREE.Vector3((a.x+b.x)/2,Math.max(a.y,b.y)+1.6,(a.z+b.z)/2+1),b);w.geometry.dispose();w.geometry=new THREE.TubeGeometry(cv,24,0.045,6)}
 function place(){for(var q in P)P[q].position.y=q===S.ext?1.8:0.1;var k=S.sel,b=S.blk,g;function on(pp,cc,dx){var u=P[cc];pp.position.set(u.position.x+dx,u.position.y+u.userData.h,u.position.z)}
  if(S.rp!=null)pr.position.set(PADS[S.rp].x,0.14,PADS[S.rp].z);else if(k)on(pr,k,-0.16);else pr.position.set(mt.position.x+1.8,0.1,mt.position.z-0.3);
  if(S.bp!=null)pb.position.set(PADS[S.bp].x,0.14,PADS[S.bp].z);else if(b)on(pb,b,0.16);else if(k&&k===S.ext)on(pb,k,0.16);else if(k||S.rp!=null){g=GAUTO(zn(tg(S.rp,k)));pb.position.set(g[0],0.1,g[1])}else pb.position.set(mt.position.x+2.4,0.1,mt.position.z-0.3);
  wire(wr,0.45,pr);wire(wb,-0.45,pb)}
 function pt(k){return new THREE.Vector3(P[k].position.x,0.45,P[k].position.z)}
 var paths=[].map(function(d){var pts=d[0].map(pt),len=[0];for(var i=1;i<pts.length;i++)len.push(len[i-1]+pts[i].distanceTo(pts[i-1]));var m=K.M(d[1],{emissive:d[1],emissiveIntensity:0.7}),b=[];for(var j=0;j<6;j++)b.push(K.mesh(new THREE.SphereGeometry(0.11,10,8),m));return {pts:pts,len:len,b:b,cd:d[2]}});
 function tab(t,k){return ((t[S.f]||{})[k])||t[''][k]}
 function read(k){var s,m=S.mode,b=S.blk,same=!b||b===k,x='';
  if(m==='ohm'){if(c.live(S))return ['ERR','Nunca midas continuidad ni diodos con la placa alimentada: la lectura es falsa y puedes dañar el multímetro.',1];
   if(k===S.ext){s=same?(tab(c.OUT,k)||'----|Este componente necesita un circuito de prueba específico.'):'OL|Coloca las dos puntas sobre el componente extraído para medirlo.';x=' Medido fuera de placa.'}
   else{s=same?(tab(c.IN,k)||'----|Sin lectura útil en este punto.'):'----|Para comprobar un componente coloca las dos puntas sobre él, o deja la negra en automático.';if(same)x=' Medido en placa.'}}
  else if(k===S.ext)s='0.0 V|El componente está fuera de la placa: no tiene tensión.';
  else if(!b)s=c.volt(k,m,S);else if(b===S.ext)s='----|La punta negra está en un componente extraído: no hay circuito.';
  else if(b===k)s=(c.across&&c.across(k,m,S))||'----|Sobre este componente la medida de tensión aporta poco. Mide respecto a masa.';
  else if(c.zone&&c.zone(k)!==c.zone(b))s='FLOT|Primario y secundario están aislados: no hay referencia común y la lectura flota. Lleva la punta negra a la masa de la misma zona.';
  else{var a=parseFloat(c.volt(k,m,S)),d=parseFloat(c.volt(b,m,S));if(isNaN(a)||isNaN(d))s='----|Medida sin sentido entre estos dos puntos.';else s=Math.abs(a-d).toFixed(2)+' V|Diferencia de tensión entre los dos puntos.'}
  var q=s.split('|'),hw=m!=='ohm'&&k!==S.ext&&c.hot&&c.hot(k,S);return [q[0],(q[1]||q[0].replace('.',','))+x+(hw?' Zona primaria con tensión peligrosa: en la placa real, una sola mano y sin tocarla.':''),hw?2:0]}
 function screen(t,bpd){var x=scv.getContext('2d');x.fillStyle='#b9c7a3';x.fillRect(0,0,256,112);x.fillStyle='#1a1a1a';x.font='bold 18px monospace';x.textAlign='left';x.fillText({dc:'V DC',ac:'V AC',ohm:'CONTINUIDAD',dio:'DIODO'}[S.mode],10,24);
  x.font='bold '+(t.length>7?44:56)+'px monospace';x.textAlign='right';x.fillText(t,246,92);if(bpd){x.font='bold 18px monospace';x.fillText(')))',246,24)}stx.needsUpdate=true}
 function ui(){all('[data-b]',function(b){var d=c.btns[+b.getAttribute('data-b')];b.textContent=S[d.k]?d.b:d.a});fxRender();dial.rotation.y={dc:0.7,ac:0,ohm:-0.7,dio:-1.3}[S.mode];
  all('[data-m]',function(b){b.classList.toggle('on',b.getAttribute('data-m')===S.mode)});all('[data-p]',function(b){b.classList.toggle('on',b.getAttribute('data-p')===S.act)});all('[data-v]',function(b){b.classList.toggle('on',(b.getAttribute('data-v')==='s')===S.mir)});
  all('[data-s]',function(li){li.classList.toggle('on',li.getAttribute('data-s')===S.sel)});
  R('g').className=S.blk?'ghost':'';R('x').textContent=S.ext?'Volver a montar '+P[S.ext].userData.ref:'Extraer componente seleccionado';R('snd').textContent=MUTE?'Pitido: silenciado':'Pitido: activado';S.last='';try{var lb=liveRead();if(lb&&lb[0][3])beep()}catch(e){}}
 function choose(u){R('in').innerHTML='<b>'+u.ref+' · '+u.name+'.</b> '+u.info+' <b>Propiedades:</b> '+u.pr+'. <b>Avería típica:</b> '+u.bad;if(S.act==='b'){S.blk=u.key;S.bp=null;if(!S.sel&&S.rp==null)S.sel=u.key}else{S.sel=u.key;S.rp=null}S.hold=0;place();ui()}
 stepList(R('steps'),c.seq.map(function(k){return P[k].userData}),choose);
 all('[data-b]',function(b){b.onclick=function(){var d=c.btns[+b.getAttribute('data-b')];if(d.pw&&!S[d.k]&&S.ext){note('Vuelve a montar el componente extraído antes de alimentar la placa.');return}S[d.k]=!S[d.k];ui()}});
 R('f').onchange=function(){S.f=this.value;S.fixed=null;ui()};
 R('fix').onclick=function(){if(!S.f){note('No hay ninguna avería activa que reparar.');return}if(c.live(S)){note('Corta la alimentación antes de reparar: nunca se suelda con la placa alimentada.');return}S.fixed=fData(S.f);S.f='';R('f').value='';if(S.ext){S.ext=null;place()}ui()};all('[data-m]',function(b){b.onclick=function(){S.mode=b.getAttribute('data-m');ui()}});all('[data-p]',function(b){b.onclick=function(){S.act=b.getAttribute('data-p');ui()}});
 all('[data-v]',function(b){b.onclick=function(){S.mir=b.getAttribute('data-v')==='s';ui()}});R('g').onclick=function(){S.blk=null;S.bp=null;place();ui()};btns3(root.querySelectorAll('button[data-p3]'),cam,ctl);R('snd').onclick=function(){MUTE=!MUTE;ui()};R('mv').onclick=function(){if(!ctl)return;var pan=ctl.mouseButtons.LEFT===THREE.MOUSE.ROTATE;ctl.mouseButtons.LEFT=pan?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;ctl.touches.ONE=pan?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;this.textContent=pan?'Arrastre en 3D: mover':'Arrastre en 3D: girar'};
 R('l').onclick=function(){var v=!lbs[0].visible;lbs.forEach(function(l){l.visible=v});this.textContent=v?'Ocultar etiquetas':'Mostrar etiquetas'};
 R('x').onclick=function(){if(S.ext){S.ext=null;place();ui();return}if(!S.sel){note('Selecciona primero un componente con la punta roja.');return}if(c.live(S)){note('Nunca desueldes con la placa alimentada: corta la alimentación antes de extraer un componente.');return}S.ext=S.sel;if(S.blk&&S.blk!==S.sel)S.blk=null;place();ui()};
 var ray=new THREE.Raycaster(),dn=null;el.addEventListener('pointerdown',function(e){dn=[e.clientX,e.clientY]});
 el.addEventListener('pointerup',function(e){if(!dn||Math.abs(e.clientX-dn[0])+Math.abs(e.clientY-dn[1])>8)return;var u=pick(e,el,cam,sc,ray);if(u)choose(u)});hover(el,cam,sc,ray);keys3(el,cam,ctl);
 /* 2D */
 var c2=R('2d'),x2=c2.getContext('2d'),KC={a:'#ff9800',h:'#ff5252',s:'#69d27a',g:'#42a5f5',r:'#dfe6ea'};
 function mx(x){return ((S.mir?-x:x)+HW)/c.W*CW}function mz(z){return (z+HD)/c.D*CH}
 function poly(n){x2.beginPath();n[0].forEach(function(q,i){i?x2.lineTo(mx(q[0]),mz(q[1])):x2.moveTo(mx(q[0]),mz(q[1]))})}
 function pad(q,r){x2.fillStyle='#d9a066';x2.beginPath();x2.arc(mx(q[0]),mz(q[1]),r,0,7);x2.fill();x2.fillStyle='#0b2e1f';x2.beginPath();x2.arc(mx(q[0]),mz(q[1]),r*0.38,0,7);x2.fill()}
 function cd(n){return n==='no'?false:!!c.cd[n](S)}
 function draw2(tt){var mir=S.mir;x2.setLineDash([]);x2.fillStyle=mir?'#0f4f33':'#156a45';x2.fillRect(0,0,CW,CH);x2.save();x2.beginPath();x2.rect(0,0,CW,CH);x2.clip();x2.translate(CW/2+V2.ox,CH/2+V2.oy);x2.scale(V2.z,V2.z);x2.translate(-CW/2,-CH/2);x2.lineCap='round';x2.lineJoin='round';
  if(c.split!==undefined){var xa=mx(-HW),xb=mx(c.split),ia=mx(c.split),ib=mx(c.split+0.4);x2.fillStyle='rgba(198,40,40,0.16)';x2.fillRect(Math.min(xa,xb),0,Math.abs(xb-xa),CH);x2.fillStyle='rgba(255,255,255,0.14)';x2.fillRect(Math.min(ia,ib),0,Math.abs(ib-ia),CH)}
  c.nets.forEach(function(n){poly(n);x2.strokeStyle=mir?'#c98a4b':'rgba(201,138,75,0.45)';x2.lineWidth=n[1]+3;x2.stroke()});
  c.nets.forEach(function(n){if(!cd(n[4]))return;poly(n);x2.strokeStyle=KC[n[2]];x2.globalAlpha=0.55;x2.lineWidth=Math.max(2,n[1]-4);x2.stroke();x2.globalAlpha=1});
  c.nets.forEach(function(n){if(!cd(n[5]))return;poly(n);x2.strokeStyle=KC[n[2]];x2.lineWidth=Math.max(2.5,n[1]-5);x2.setLineDash([9,13]);x2.lineDashOffset=-tt*20;x2.stroke();x2.setLineDash([]);x2.fillStyle='#fff';
   for(var i=1;i<n[0].length;i++){var a=n[0][i-1],b=n[0][i],ax=mx(a[0]),ay=mz(a[1]),bx=mx(b[0]),by=mz(b[1]);if(Math.hypot(bx-ax,by-ay)<46)continue;x2.save();x2.translate((ax+bx)/2,(ay+by)/2);x2.rotate(Math.atan2(by-ay,bx-ax));x2.beginPath();x2.moveTo(8,0);x2.lineTo(-5,-6);x2.lineTo(-5,6);x2.closePath();x2.fill();x2.restore()}});
  c.nets.forEach(function(n){var r=n[1]>5?7:5;if(n[3].indexOf('s')>=0)pad(n[0][0],r);if(n[3].indexOf('e')>=0)pad(n[0][n[0].length-1],r)});
  x2.font='bold 12px monospace';x2.textAlign='center';
  (c.jp||[]).forEach(function(j){pad(j[0],5);pad(j[1],5);x2.strokeStyle=mir?'rgba(255,255,255,0.5)':'#e8e8e8';x2.lineWidth=mir?1.5:3;x2.setLineDash(mir?[4,4]:[]);x2.beginPath();x2.moveTo(mx(j[0][0]),mz(j[0][1]));x2.lineTo(mx(j[1][0]),mz(j[1][1]));x2.stroke();x2.setLineDash([]);x2.fillStyle='#fff';x2.fillText(j[2],(mx(j[0][0])+mx(j[1][0]))/2+16,(mz(j[0][1])+mz(j[1][1]))/2+4)});
  c.parts.forEach(function(p){var w=p.sz[0]/c.W*CW,hh=p.sz[1]/c.D*CH,cx=mx(p.x),cy=mz(p.z),k=p.k;x2.strokeStyle=mir?'rgba(255,255,255,0.35)':'rgba(255,255,255,0.9)';x2.lineWidth=1.5;x2.setLineDash(mir?[5,4]:[]);
   if(p.rnd){x2.beginPath();x2.arc(cx,cy,w/2,0,7);x2.stroke()}else x2.strokeRect(cx-w/2,cy-hh/2,w,hh);x2.setLineDash([]);x2.fillStyle='#fff';x2.fillText(p.ref,cx,cy-hh/2-5);
   if(S.f&&c.faults[S.f].c===k){x2.strokeStyle='rgba(255,60,60,'+(0.55+0.45*Math.sin(tt*6))+')';x2.lineWidth=4;x2.beginPath();x2.arc(cx,cy,Math.max(w,hh)/2+9,0,7);x2.stroke()}
   var q=c.seq.indexOf(k);if(q>=0){x2.fillStyle='#ffd54f';x2.beginPath();x2.arc(cx-w/2,cy+hh/2,9,0,7);x2.fill();x2.fillStyle='#111';x2.fillText(q+1,cx-w/2,cy+hh/2+4)}
   var both=k===S.sel&&k===S.blk;if(k===S.sel){x2.fillStyle='#ff1744';x2.beginPath();x2.arc(cx-(both?7:0),cy,6,0,7);x2.fill()}if(k===S.blk){x2.fillStyle='#000';x2.strokeStyle='#fff';x2.lineWidth=1.5;x2.beginPath();x2.arc(cx+(both?7:0),cy,6,0,7);x2.fill();x2.stroke()}});
  x2.font='bold 13px sans-serif';x2.fillStyle='#fff';x2.textAlign=mir?'right':'left';x2.fillText(mir?'CARA DE COBRE (en espejo)':'CARA DE COMPONENTES',mir?CW-10:10,16)
  var pq=probeXY();x2.restore();var rp=vt(pq[0]),bp=vt(pq[1]);
  Z2=meter2d(x2,CW,CH,{mode:S.mode,act:S.act,disp:S.rd?S.rd[0]:'----',text:S.rd?S.rd[1]:'Pulsa un componente del trazado para medirlo. El modo y la punta se eligen en el propio multímetro.',warn:S.rd?!!S.rd[2]:0,beep:S.rd?S.rd[3]:0,red:rp,black:bp})}
 var ST=S,NETS=c.nets,SPLIT=c.split,CL=c.parts.map(function(p){return {k:p.k,x:p.x,z:p.z,w:p.sz[0],d:p.sz[1]}}),CLM={};CL.forEach(function(p){CLM[p.k]=p});
 function VOLT(k,m){return c.volt(k,m,S)}function ZK(k){return c.zone?c.zone(k):'s'}function REF(k){return P[k].userData.ref}function NAME(k){return P[k].userData.name}
 function TAB(k){return (k===S.ext?tab(c.OUT,k):tab(c.IN,k))||'----|Sin lectura útil en este punto.'}
 function HOT(n){return !!(c.hot&&P[n]&&c.hot(n,S))}function LIVE(){return c.live(S)}function BLOCK(){return null}
 function GAUTO(z){return c.gndOf?c.gndOf(z==='p'?'ent':'out'):c.gnd}function INFO(t){R('in').textContent=t}
 var V2={z:1,ox:0,oy:0,mv:false,dn:null};
 function vclamp(){var m=(V2.z-0.25)/2;V2.ox=Math.max(-CW*m,Math.min(CW*m,V2.ox));V2.oy=Math.max(-CH*m,Math.min(CH*m,V2.oy));c2.style.touchAction=V2.z>1?'none':'';c2.style.cursor=V2.z>1?'grab':'pointer'}
 function vt(q){return q?[(q[0]-CW/2)*V2.z+CW/2+V2.ox,(q[1]-CH/2)*V2.z+CH/2+V2.oy]:q}
 function vi(px,py){return [(px-CW/2-V2.ox)/V2.z+CW/2,(py-CH/2-V2.oy)/V2.z+CH/2]}
 function vzoom(f,px,py){var z=Math.max(1,Math.min(6,V2.z*f)),k=z/V2.z;if(px===undefined){px=CW/2;py=CH/2}V2.ox=px-CW/2-(px-CW/2-V2.ox)*k;V2.oy=py-CH/2-(py-CH/2-V2.oy)*k;V2.z=z;vclamp()}
 function vpos(e){var r=c2.getBoundingClientRect();return [(e.clientX-r.left)/r.width*CW,(e.clientY-r.top)/r.height*(CH+130)]}
 c2.addEventListener('wheel',function(e){var q=vpos(e);if(q[1]>CH)return;e.preventDefault();vzoom(e.deltaY<0?1.2:1/1.2,q[0],q[1])},{passive:false});
 c2.addEventListener('pointerdown',function(e){var q=vpos(e);V2.mv=false;V2.dn=q[1]<=CH?[q[0],q[1],V2.ox,V2.oy]:null});
 c2.addEventListener('pointermove',function(e){if(!V2.dn||!e.buttons)return;var q=vpos(e),dx=q[0]-V2.dn[0],dy=q[1]-V2.dn[1];if(Math.abs(dx)+Math.abs(dy)>6)V2.mv=true;if(V2.mv){V2.ox=V2.dn[2]+dx;V2.oy=V2.dn[3]+dy;vclamp()}});
 c2.addEventListener('pointerup',function(){V2.dn=null});
 c2.tabIndex=0;c2.addEventListener('keydown',function(e){var q=e.key.length>1?DIR[e.key]:null;if(q){e.preventDefault();V2.ox+=q[0]*CW*0.08;V2.oy-=q[1]*CH*0.08;vclamp()}else if(e.key==='+'||e.key==='-'){e.preventDefault();vzoom(e.key==='+'?1.2:1/1.2)}});
 [].forEach.call(c2.closest('.sim').querySelectorAll('button[data-z]'),function(b){b.onclick=function(){var a=b.getAttribute('data-z');if(a==='fit'){V2.z=1;V2.ox=0;V2.oy=0;vclamp()}else if(DIR[a]){V2.ox+=DIR[a][0]*CW*0.12;V2.oy-=DIR[a][1]*CH*0.12;vclamp()}else vzoom(a==='in'?1.4:1/1.4)}});
 var PADS=padsOf(NETS);
 function tg(pi,k){return pi!=null?{pad:PADS[pi]}:k?{k:k}:null}
 function compsAt(T){if(T.k)return [T.k];var r=[];CL.forEach(function(p){if(Math.abs(T.pad.x-p.x)<=p.w/2+0.3&&Math.abs(T.pad.z-p.z)<=p.d/2+0.3)r.push(p.k)});return r}
 function zn(T){return T.k?ZK(T.k):(SPLIT!==undefined&&T.pad.x<SPLIT?'p':'s')}
 function pname(T){if(T.k)return REF(T.k)+' '+NAME(T.k);var cs=compsAt(T);return 'Punto de soldadura'+(cs.length?' de '+cs.map(REF).join(' y '):' de pista')+(T.pad.node==='g'?' (masa)':'')}
 function readP(){var R0=tg(ST.rp,ST.sel),B0=tg(ST.bp,ST.blk);return padRead({mode:ST.mode,live:LIVE(),block:BLOCK(R0,B0),R:R0,B:B0,volt:VOLT,zone:zn,comps:compsAt,tab:TAB,ref:REF,hot:function(T){return HOT(T.k||T.pad.node)}})}
 function liveRead(){if(!(ST.sel||ST.rp!=null))return null;var usep=ST.rp!=null||ST.bp!=null,real=ST.mode,r,t,B0;if(real==='dio')ST.mode='ohm';try{r=usep?readP():read(ST.sel)}finally{ST.mode=real}r=dconv(r,real);
  if(usep){B0=tg(ST.bp,ST.blk);t=pname(tg(ST.rp,ST.sel))+(B0?' respecto a '+pname(B0):'')+': '+r[1]}else t=REF(ST.sel)+' '+NAME(ST.sel)+(ST.blk&&ST.blk!==ST.sel?' respecto a '+REF(ST.blk):'')+': '+r[1];return [r,t]}
 function padAt(e){var r=c2.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*CW,py=(e.clientY-r.top)/r.height*(CH+130),b=-1,bd=13,iv;if(py>CH)return -1;iv=vi(px,py);px=iv[0];py=iv[1];for(var i=0;i<PADS.length;i++){var d=Math.hypot(px-mx(PADS[i].x),py-mz(PADS[i].z));if(d<bd){bd=d;b=i}}return b}
 function choosePad(i){if(ST.act==='b'){ST.bp=i;ST.blk=null}else{ST.rp=i;ST.sel=null}ST.hold=0;INFO(pname({pad:PADS[i]})+'. Punto de conexión sobre el cobre: aquí puedes apoyar una punta del multímetro.');place();ui()}
 function probeXY(){var rp=null,bp=null,k=ST.sel,b=ST.blk;if(ST.rp!=null)rp=[mx(PADS[ST.rp].x),mz(PADS[ST.rp].z)];else if(k)rp=[mx(CLM[k].x)-(b===k?7:0),mz(CLM[k].z)];
  if(ST.bp!=null)bp=[mx(PADS[ST.bp].x),mz(PADS[ST.bp].z)];else if(b)bp=[mx(CLM[b].x)+(b===k?7:0),mz(CLM[b].z)];else if(rp){if(k&&k===ST.ext)bp=[rp[0]+14,rp[1]];else{var g=GAUTO(zn(tg(ST.rp,k)));bp=[mx(g[0]),mz(g[1])]}}
  [[ST.rp,'#ff1744'],[ST.bp,'#ffffff']].forEach(function(a){if(a[0]==null)return;x2.strokeStyle=a[1];x2.lineWidth=3;x2.beginPath();x2.arc(mx(PADS[a[0]].x),mz(PADS[a[0]].z),11,0,7);x2.stroke()});return [rp,bp]}
 var Z2=[];function zact(z){if(z[4]==='m')S.mode=z[5];else S.act=z[5];ui()}
 function hit2(e){var r=c2.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*CW,py=(e.clientY-r.top)/r.height*(CH+130);if(py>CH)return null;var iv=vi(px,py);px=iv[0];py=iv[1];for(var i=0;i<c.parts.length;i++){var p=c.parts[i];if(Math.abs(px-mx(p.x))<=p.sz[0]/c.W*CW/2+6&&Math.abs(py-mz(p.z))<=p.sz[1]/c.D*CH/2+6)return P[p.k].userData}return null}
 c2.addEventListener('pointermove',function(e){var pi=padAt(e);if(pi>=0){tipShow(e,pname({pad:PADS[pi]}),'Pulsa para apoyar aquí la punta '+(ST.act==='b'?'negra':'roja')+'.');return}var u=hit2(e);u?tipShow(e,u.ref+' · '+u.name,u.pr):tipHide()});c2.addEventListener('pointerleave',tipHide);c2.addEventListener('click',function(e){if(V2.mv){V2.mv=false;return}var r=c2.getBoundingClientRect(),z=zoneAt(Z2,(e.clientX-r.left)/r.width*CW,(e.clientY-r.top)/r.height*(CH+130));if(z){zact(z);return}var pi=padAt(e);if(pi>=0){choosePad(pi);return}var u=hit2(e);if(u)choose(u)});
 ui();place();screen('----');var lw=0,t0=performance.now(),tt=0;
 return function(){var w=box.clientWidth;if(!w)return;if(w!==lw){lw=w;var hh=Math.round(w*0.6);rd.setSize(w,hh,false);el.style.width=w+'px';el.style.height=hh+'px'}
  var now=performance.now(),dt=Math.min(0.1,(now-t0)/1000);t0=now;tt+=dt;
  paths.forEach(function(p){var on=!!c.cd[p.cd](S),L=p.len[p.len.length-1];p.b.forEach(function(sp,j){sp.visible=on;if(!on)return;var d=((tt*0.5+j/p.b.length)%1)*L,i=1;while(i<p.len.length-1&&p.len[i]<d)i++;sp.position.lerpVectors(p.pts[i-1],p.pts[i],(d-p.len[i-1])/(p.len[i]-p.len[i-1]))})});
  nf(tt,cd);if(c.anim)c.anim(S,K);draw2(tt);R('st').innerHTML=c.status(S);
  var lr=now>S.hold?liveRead():null;if(lr){var r=lr[0],key=lr[1]+r[0]+S.mode;if(key!==S.last){S.last=key;screen(r[0],r[3]);R('rd').textContent=lr[1];R('rd').className='msg'+(r[2]?' ko':'');S.rd=[r[0],lr[1],r[2],r[3]]}}
  if(ctl)ctl.update();rd.render(sc,cam)}}

/* Placa 1 del motor: fuente lineal de 5 V */
function resMk(col){return function(g,K){K.cyl(0.2,1.0,K.M(0xd9c39a),0,0.35,0,g,1);col.forEach(function(b,i){K.cyl(0.205,0.09,K.M(b),-0.3+i*0.2,0.35,0,g,1)})}}
function ledMk(name,col,em){return function(g,K){var m=K.M(col,{emissive:em,emissiveIntensity:0});K.keep[name]=m;K.cyl(0.25,0.45,m,0,0.35,0,g);K.mesh(new THREE.SphereGeometry(0.25,16,10),m,0,0.58,0,g)}}
function blkMk(col){return function(g,K){K.bx(1.1,0.9,1,K.M(col),0,0.45,0,g)}}
var LIN={el:'labLin',W:10.4,D:6.4,gnd:[0.6,-0.4],seq:['ent','fus','pte','cap','reg','out','res','led'],state:{on:false},btns:[{k:'on',a:'Alimentar placa',b:'Cortar alimentación',pw:1}],
 ok:'Funcionamiento normal. Los 12 V de alterna se rectifican en el puente, el condensador los filtra a unos 15,6 V y el regulador entrega 5 V estables al LED y a la salida.',
 live:function(S){return S.on},
 parts:[{k:'ent',ref:'CN1',name:'Entrada de alterna',info:'Recibe los 12 V de alterna del transformador.',bad:'Borne flojo o soldadura agrietada.',pr:'Regleta de 2 polos, 12 V de alterna',x:-4.3,z:1.2,h:0.9,sz:[1.1,1.0],mk:blkMk(0x1f5fbf)},
  {k:'fus',ref:'F1',name:'Fusible',info:'Protege contra sobrecorriente.',bad:'Fundido por un cortocircuito aguas abajo.',pr:'F1A 250 V, rápido, 5×20 mm',x:-3.6,z:-1.5,h:0.7,sz:[1.8,0.6],mk:function(g,K){K.cyl(0.24,1.3,K.M(0xddeeff,{transparent:true,opacity:0.45}),0,0.4,0,g,1);[-0.75,0.75].forEach(function(x){K.cyl(0.27,0.3,K.metal,x,0.4,0,g,1)})}},
  {k:'pte',ref:'BD1',name:'Puente rectificador',info:'Convierte la alterna en continua pulsante.',bad:'Un diodo abierto: baja la tensión y aparece rizado a 50 Hz.',pr:'Puente de 1,5 A y 100 V',x:-1.6,z:-1.5,h:0.8,sz:[1.2,1.0],mk:function(g,K){K.bx(1.2,0.8,1,K.blk,0,0.4,0,g)}},
  {k:'cap',ref:'C1',name:'Condensador de filtro',info:'Alisa la tensión rectificada.',bad:'Seco: tensión media baja y rizado enorme.',pr:'2200 µF, 25 V, 85 °C',x:0.6,z:-1.3,h:2.0,sz:[1.6,1.6],rnd:1,mk:function(g,K){K.cyl(0.8,2,K.M(0x1b2f6b),0,1,0,g);K.cyl(0.74,0.04,K.metal,0,2.01,0,g)}},
  {k:'reg',ref:'U1',name:'Regulador 7805',info:'Entrega 5 V estables y disipa en calor la tensión sobrante.',bad:'Abierto, o en protección térmica por un corto en la salida.',pr:'7805: 5 V y 1 A, TO-220, entrada de 7 a 25 V',x:2.7,z:-1.5,h:2.1,sz:[1.0,0.5],mk:function(g,K){K.bx(1,1,0.45,K.blk,0,0.8,0,g);K.bx(1,1.8,0.08,K.metal,0,1.2,-0.26,g)}},
  {k:'res',ref:'R1',name:'Resistencia del LED',info:'Limita la corriente del LED a unos 9 mA.',bad:'Abierta por sobrecarga.',pr:'330 Ω, 0,25 W, 5 %',x:2.6,z:1.0,h:0.6,sz:[1.1,0.45],mk:resMk([0xf57c00,0xf57c00,0x7b4a1e,0xc9a227])},
  {k:'led',ref:'LED1',name:'LED indicador',info:'Se enciende cuando hay 5 V en la salida.',bad:'Abierto: el equipo funciona pero parece apagado.',pr:'LED rojo de 5 mm, 2 V y 20 mA',x:4.2,z:1.0,h:0.9,sz:[0.7,0.6],mk:ledMk('led',0xb71c1c,0xff1a1a)},
  {k:'out',ref:'CN2',name:'Salida de 5 V',info:'Bornes de salida hacia el equipo alimentado.',bad:'Cortocircuito en la carga: el regulador se protege.',pr:'Regleta de 2 polos, 5 V y 1 A',x:4.4,z:-1.4,h:0.9,sz:[1.0,1.0],mk:blkMk(0x2e7d32)}],
 faults:{l1:{t:'CN1 · Borne de entrada flojo',c:'ent',x:'La alterna llega al cable pero no a la placa. Ninguna pista tiene tensión.'},l2:{t:'F1 · Fusible fundido',c:'fus',x:'Hay 12 V de alterna antes del fusible y nada después. Busca la causa antes de reponerlo.'},
  l3:{t:'BD1 · Un diodo del puente abierto',c:'pte',x:'La rectificación pasa a ser de media onda: la tensión baja y el rizado es de 50 Hz en lugar de 100 Hz.'},l4:{t:'C1 · Condensador de filtro seco',c:'cap',x:'Sin capacidad útil, la tensión cae entre semiciclos por debajo de lo que necesita el regulador y la salida tiene caídas.'},
  l5:{t:'U1 · Regulador abierto',c:'reg',x:'Entrada correcta, salida nula y regulador frío. Sin carga, la tensión del condensador sube.'},l6:{t:'R1 · Resistencia del LED abierta',c:'res',x:'Hay 5 V correctos en la salida, pero no llegan al LED.'},
  l7:{t:'LED1 · LED abierto',c:'led',x:'La fuente funciona. Al no circular corriente no hay caída en R1 y en el ánodo del LED aparecen los 5 V completos.'},l8:{t:'CN2 · Cortocircuito en la salida',c:'out',x:'La salida está hundida a 0,3 V. El regulador limita la corriente, se calienta mucho y entra en protección térmica.'}},
 cd:{ac0:function(S){return S.on&&S.f!=='l1'},ac1:function(S){return S.on&&S.f!=='l1'&&S.f!=='l2'},v5:function(S){return LIN.cd.ac1(S)&&S.f!=='l5'&&S.f!=='l8'},li:function(S){return LIN.cd.v5(S)&&S.f!=='l6'&&S.f!=='l7'},sh:function(S){return LIN.cd.ac1(S)&&S.f==='l8'},ld:function(S){return LIN.cd.li(S)||LIN.cd.sh(S)}},
 volt:function(k,m,S){var C=LIN.cd,f=S.f;if(m==='ac'){if(k==='ent')return S.on?'12.1 V~':'0.0 V~';if(k==='fus')return C.ac1(S)?'12.1 V~':'0.0 V~';return '0.0 V~|0 V en alterna.'+(C.ac1(S)?' En este punto la tensión es continua: cambia a V continua.':'')}
  if(k==='ent'||k==='fus')return '0.0 V|0 V en continua.'+(S.on?' Aquí la tensión es alterna: cambia a V alterna.':'');if(!C.ac1(S))return '0.0 V';
  if(k==='pte'||k==='cap')return f==='l3'?'14.2 V|14,2 V con 1,9 Vpp de rizado a 50 Hz.':f==='l4'?'9.8 V|9,8 V de media con 14 Vpp de rizado.':f==='l5'?'16.9 V|16,9 V casi sin rizado: no hay consumo.':f==='l8'?'13.9 V|13,9 V con 2,6 Vpp de rizado: consumo excesivo.':'15.6 V|15,6 V con 0,4 Vpp de rizado.';
  if(k==='reg'||k==='out')return f==='l5'?'0.0 V':f==='l8'?'0.3 V|0,3 V: la salida está en cortocircuito.':f==='l4'?'4.1 V|5 V con caídas hasta 3 V cada 10 ms.':'5.00 V';
  if(f==='l7'&&C.v5(S))return '5.00 V|5,00 V en el ánodo: no circula corriente y no hay caída en R1.';return C.li(S)?'1.9 V|1,9 V en el ánodo del LED.':'0.0 V'},
 IN:{'':{fus:'0.2 Ω|0,2 Ω y pitido: fusible correcto.',pte:'0.60 V|0,6 V en cada diodo: correcto.',cap:'OL|La lectura sube hasta circuito abierto: correcto.',reg:'----|El regulador no se comprueba con el multímetro en modo óhmico. Mide sus tensiones.',res:'328 Ω|328 Ω: correcta.',led:'1.8 V|1,8 V y luce débilmente: correcto.',out:'12 kΩ|Más de 10 kΩ entre los bornes de salida: sin cortocircuito.'},
  l1:{ent:'OL|Sin continuidad entre el borne y su pista.'},l2:{fus:'OL|Circuito abierto: fusible fundido.'},l3:{pte:'OL|Tres diodos a 0,6 V y uno abierto en ambos sentidos.'},l4:{cap:'OL|En modo óhmico parece correcto. Extráelo para medir su capacidad.'},l6:{res:'OL|Circuito abierto: resistencia cortada.'},l7:{led:'OL|Abierto en ambos sentidos.'},l8:{out:'0.4 Ω|0,4 Ω entre los bornes de salida: cortocircuito.'}},
 OUT:{'':{fus:'0.2 Ω|0,2 Ω: fusible correcto.',pte:'0.60 V|0,6 V en cada uno de los cuatro diodos: correcto.',cap:'2150 µF|2150 µF de 2200 µF nominales y ESR de 0,05 Ω: correcto.',reg:'----|Fuera de placa necesita un banco de prueba: con 9 V en la entrada debe dar 5 V.',res:'330 Ω|330 Ω: correcta.',led:'1.8 V|1,8 V y luce: correcto.'},
  l2:{fus:'OL|Circuito abierto: fusible fundido.'},l3:{pte:'OL|Un diodo abierto: avería confirmada.'},l4:{cap:'180 µF|180 µF de 2200 µF y ESR de 12 Ω: seco, confirmado.'},l6:{res:'OL|Circuito abierto: confirmada.'},l7:{led:'OL|Abierto: confirmado.'}},
 nets:[[[[-4.5,0.9],[-4.8,0.3],[-4.8,-1.5],[-4.35,-1.5]],8,'a','se','ac0','ac1'],[[[-2.85,-1.5],[-2.4,-1.8],[-2.0,-1.8]],8,'a','se','ac1','ac1'],[[[-2.0,-1.2],[-2.6,-0.6],[-4.1,-0.6],[-4.1,0.9]],8,'r','se','no','ac1'],
  [[[-1.2,-1.8],[-0.7,-2.4],[2.4,-2.4],[2.4,-1.5]],9,'h','se','ac1','ld'],[[[0.6,-2.4],[0.6,-1.7]],9,'h','e','ac1','no'],
  [[[3.0,-1.5],[3.3,-2.2],[4.4,-2.2],[4.4,-1.7]],8,'s','se','v5','sh'],[[[4.4,-2.2],[4.9,-2.2],[4.9,2.2],[2.0,2.2],[2.0,1.3],[2.25,1.0]],5,'s','e','v5','li'],[[[2.95,1.0],[3.95,1.0]],5,'s','se','li','li'],
  [[[4.45,1.0],[4.45,0.2],[3.9,-0.4]],5,'r','s','no','li'],[[[4.4,-1.1],[4.4,-0.9],[3.9,-0.4],[2.7,-0.4]],8,'r','s','no','sh'],[[[2.7,-1.5],[2.7,-0.4],[-0.6,-0.4],[-1.2,-1.2]],9,'r','se','no','ld'],[[[0.6,-0.9],[0.6,-0.4]],9,'r','s','no','no']],
 paths:[[['ent','fus','pte'],0xff9800,'ac1'],[['pte','cap','reg'],0xff5252,'ld'],[['reg','res','led'],0x4caf50,'li'],[['reg','out'],0x4caf50,'sh']],
 anim:function(S,K){K.keep.led.emissiveIntensity=LIN.cd.li(S)?(S.f==='l4'?0.7:1.4):0},
 status:function(S){var C=LIN.cd;return 'LED: <span>'+(C.li(S)?'encendido':'apagado')+'</span> &nbsp; Regulador: <span>'+(!C.ac1(S)||S.f==='l5'?'frío':S.f==='l8'?'muy caliente':'templado')+'</span>'}};

/* Placa 2 del motor: LED controlado por transistor NPN */
var TR={el:'labTr',W:8.4,D:5.4,gnd:[2.2,1.9],seq:['pwr','r1','led','q','ctl','rb'],state:{on:false,ctl:true},btns:[{k:'on',a:'Conectar 5 V',b:'Desconectar 5 V',pw:1},{k:'ctl',a:'Orden de control: apagar (pulsa para encender)',b:'Orden de control: encender (pulsa para apagar)'}],
 ok:'Funcionamiento normal. Con la orden de encender, una corriente de base de casi 1 mA satura el transistor y deja pasar unos 19 mA de colector por R1 y el LED.',
 live:function(S){return S.on},
 n:function(S){var f=S.f,v5=S.on&&f!=='t1'?5:0,c=v5&&S.ctl?(f==='t2'?0.4:5):0,base=f==='t3'?0:f==='t7'?c:Math.min(c,0.68),qon=f==='t4'||(f!=='t7'&&base>=0.6),pok=v5>0&&f!=='t5'&&f!=='t6',I=qon&&pok;
  var col=!v5?0:I?(f==='t4'?0.02:0.10):(qon?0:(pok?3.3:0)),an=!v5?0:f==='t5'?0:I?col+2.0:5;return {v5:v5,c:c,base:base,ib:base>=0.6&&f!=='t7',I:I,col:col,an:an}},
 parts:[{k:'pwr',ref:'CN1',name:'Entrada de 5 V',info:'Alimentación de continua de la etapa.',bad:'Borne flojo o fuente externa sin tensión.',pr:'Regleta de 2 polos, 5 V de continua',x:-3.2,z:-1.2,h:0.9,sz:[1.0,1.0],mk:blkMk(0x1f5fbf)},
  {k:'ctl',ref:'CN2',name:'Entrada de control',info:'Recibe la orden lógica de 5 V desde un microcontrolador.',bad:'Salida del microcontrolador dañada: no alcanza el nivel alto.',pr:'Tira de 2 pines, señal lógica de 0 o 5 V',x:-3.2,z:1.25,h:0.8,sz:[0.7,0.9],mk:function(g,K){K.bx(0.5,0.3,0.9,K.blk,0,0.15,0,g);[-0.25,0.25].forEach(function(z){K.bx(0.08,0.8,0.08,K.M(0xd4af37,{metalness:0.8}),0,0.4,z,g)})}},
  {k:'rb',ref:'R2',name:'Resistencia de base',info:'Limita la corriente de base a casi 1 mA.',bad:'Abierta: el transistor nunca conduce.',pr:'4,7 kΩ, 0,25 W, 5 %',x:-0.6,z:0.6,h:0.6,sz:[1.1,0.45],mk:resMk([0xfbc02d,0x7b1fa2,0xd32f2f,0xc9a227])},
  {k:'q',ref:'Q1',name:'Transistor NPN',info:'Actúa como interruptor: con corriente de base une el colector con el emisor.',bad:'En corto entre colector y emisor, o abierto.',pr:'BC547: 45 V, 100 mA, ganancia de 110 a 800, TO-92',x:2.1,z:-0.4,h:0.9,sz:[0.9,1.3],mk:function(g,K){K.cyl(0.3,0.55,K.blk,0,0.6,0,g);[-0.2,0,0.2].forEach(function(x){K.bx(0.05,0.35,0.05,K.metal,x,0.17,0,g)})}},
  {k:'r1',ref:'R1',name:'Resistencia del LED',info:'Limita la corriente del LED a unos 19 mA.',bad:'Abierta por sobrecarga.',pr:'150 Ω, 0,25 W, 5 %',x:-1.2,z:-1.6,h:0.6,sz:[1.1,0.45],mk:resMk([0x7b4a1e,0x2e7d32,0x7b4a1e,0xc9a227])},
  {k:'led',ref:'LED1',name:'LED',info:'La carga que conmuta el transistor.',bad:'Abierto, o montado al revés.',pr:'LED rojo de 5 mm, 2 V y 20 mA',x:0.8,z:-1.6,h:0.9,sz:[0.8,0.6],mk:ledMk('led',0xb71c1c,0xff1a1a)}],
 faults:{t1:{t:'CN1 · Sin alimentación de 5 V',c:'pwr',x:'No llegan los 5 V a la placa. Todos los puntos marcan 0 V.'},t2:{t:'CN2 · Señal de control dañada',c:'ctl',x:'La orden solo alcanza 0,4 V. La etapa del transistor está sana: el fallo está antes.'},
  t3:{t:'R2 · Resistencia de base abierta',c:'rb',x:'La orden llega a R2 pero no a la base. El transistor queda en corte.'},t4:{t:'Q1 · Transistor en corto entre colector y emisor',c:'q',x:'El LED queda encendido también con la orden de apagar: el colector está a masa sin corriente de base.'},
  t7:{t:'Q1 · Transistor abierto',c:'q',x:'La base sube a 5 V, algo imposible con la unión sana, que la fijaría en unos 0,7 V.'},t5:{t:'R1 · Resistencia del LED abierta',c:'r1',x:'El transistor conduce pero no llega tensión al LED.'},t6:{t:'LED1 · LED abierto',c:'led',x:'Hay 5 V en el ánodo y el colector está a 0 V: el transistor conduce, pero no circula corriente por el LED.'}},
 cd:{v5:function(S){return TR.n(S).v5>0},cs:function(S){return TR.n(S).c>0.3},ib:function(S){return TR.n(S).ib},I:function(S){return TR.n(S).I},an:function(S){return TR.n(S).an>0.3},rt:function(S){var n=TR.n(S);return n.I||n.ib}},
 volt:function(k,m,S){if(m==='ac')return '0.0 V~|0 V en alterna: esta placa trabaja solo con continua.';var n=TR.n(S),v={pwr:n.v5,ctl:n.c,rb:n.base,q:n.col,r1:n.an,led:n.col}[k],t={pwr:'en la alimentación',ctl:'en la entrada de control',rb:'en la base del transistor',q:'en el colector',r1:'en la unión de R1 con el ánodo del LED',led:'en el cátodo del LED'}[k];
  return v.toFixed(2)+' V|'+v.toFixed(2).replace('.',',')+' V '+t+(k==='q'&&v===3.3?': sin corriente, el colector queda flotando hacia la alimentación.':'.')},
 IN:{'':{rb:'4.7 kΩ|4,7 kΩ: correcta.',q:'0.65 V|Base a emisor 0,65 V, base a colector 0,64 V y colector a emisor abierto: correcto.',r1:'150 Ω|150 Ω: correcta.',led:'1.8 V|1,8 V y luce débilmente: correcto.'},
  t3:{rb:'OL|Circuito abierto: resistencia cortada.'},t4:{q:'0.00 V|0,00 V entre colector y emisor en ambos sentidos: en cortocircuito.'},t7:{q:'OL|Base a emisor abierto en ambos sentidos.'},t5:{r1:'OL|Circuito abierto: resistencia cortada.'},t6:{led:'OL|Abierto en ambos sentidos.'}},
 OUT:{'':{rb:'4.7 kΩ|4,7 kΩ: correcta.',q:'hFE 290|Uniones a 0,65 V y ganancia de 290: correcto.',r1:'150 Ω|150 Ω: correcta.',led:'1.8 V|1,8 V y luce: correcto.'},
  t3:{rb:'OL|Circuito abierto: confirmada.'},t4:{q:'0.00 V|Colector y emisor en corto: confirmado.'},t7:{q:'OL|Unión de base abierta: confirmado.'},t5:{r1:'OL|Circuito abierto: confirmada.'},t6:{led:'OL|Abierto: confirmado.'}},
 nets:[[[[-3.2,-1.5],[-2.8,-1.6],[-1.6,-1.6]],7,'h','se','v5','I'],[[[-0.8,-1.6],[0.5,-1.6]],7,'h','se','an','I'],[[[1.1,-1.6],[2.2,-1.6],[2.2,-0.9]],7,'h','se','I','I'],
  [[[2.2,0.1],[2.2,1.9],[-2.6,1.9],[-3.2,1.5]],7,'r','se','no','rt'],[[[-3.2,1.5],[-3.7,1.0],[-3.7,-0.5],[-3.2,-0.9]],7,'r','e','no','rt'],
  [[[-3.2,1.0],[-2.6,0.6],[-1.0,0.6]],4,'g','se','cs','ib'],[[[-0.2,0.6],[1.0,0.6],[1.8,-0.2],[1.8,-0.4]],4,'g','se','ib','ib']],
 paths:[[['pwr','r1','led','q'],0xff5252,'I'],[['ctl','rb','q'],0x42a5f5,'ib']],
 anim:function(S,K){K.keep.led.emissiveIntensity=TR.n(S).I?1.4:0},
 status:function(S){var n=TR.n(S);return 'LED: <span>'+(n.I?'encendido':'apagado')+'</span> &nbsp; Corriente de base: <span>'+(n.ib?'0,92 mA':'0 mA')+'</span> &nbsp; Corriente de colector: <span>'+(n.I?'19 mA':'0 mA')+'</span>'}};
function nodes(c,ids){if(ids.length!==c.nets.length&&window.console)console.warn('Nodos y pistas no coinciden en '+c.el,ids.length,c.nets.length);c.nets.forEach(function(n,i){n[6]=ids[i]})}
nodes(LIN,['ent','fus','g','cap','cap','reg','reg','res','g','g','g','g']);nodes(TR,['pwr','r1','q','g','g','ctl','rb']);
var L1=Lab(LIN),L2=Lab(TR);

(function loop(){if(vis('sim2d'))cfDraw();if(vis('placa3d')){if(L1)L1();if(L2)L2()}if(T3&&vis('placa3d'))T3();if(T4&&vis('seguridad'))T4();requestAnimationFrame(loop)})();
})();
