// Código de la página original. El paso 5 de la fase 1 reparte lo que queda en módulos.
/* global THREE */
import { createLab } from '@curso/board-engine';
import { keys3 } from '@curso/board-engine/internal/controls';
import { hover, refLabel } from '@curso/board-engine/internal/parts3d';
import conmutada from './boards/conmutada.js';
import lineal from './boards/lineal.js';
import transistor from './boards/transistor.js';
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

/* Placas del motor común */
var L0=createLab($('labCon'),conmutada),L1=createLab($('labLin'),lineal),L2=createLab($('labTr'),transistor);

(function loop(){if(vis('sim2d'))cfDraw();if(vis('placa3d')){L1.tick();L2.tick()}if(T3&&vis('placa3d'))T3();if(vis('seguridad'))L0.tick();requestAnimationFrame(loop)})();
})();
