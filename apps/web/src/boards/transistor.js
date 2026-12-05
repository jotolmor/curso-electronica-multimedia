// LED controlado por un transistor NPN
import { assignNodes } from '@curso/board-engine';
import { blkMk, ledMk, resMk } from './shapes.js';

const TR={W:8.4,D:5.4,gnd:[2.2,1.9],seq:['pwr','r1','led','q','ctl','rb'],state:{on:false,ctl:true},btns:[{k:'on',a:'Conectar 5 V',b:'Desconectar 5 V',pw:1},{k:'ctl',a:'Orden de control: apagar (pulsa para encender)',b:'Orden de control: encender (pulsa para apagar)'}],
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
 anim:function(S,K){K.keep.led.emissiveIntensity=TR.n(S).I?1.4:0},
 status:function(S){var n=TR.n(S);return 'LED: <span>'+(n.I?'encendido':'apagado')+'</span> &nbsp; Corriente de base: <span>'+(n.ib?'0,92 mA':'0 mA')+'</span> &nbsp; Corriente de colector: <span>'+(n.I?'19 mA':'0 mA')+'</span>'}};

export default assignNodes(TR, ['pwr','r1','q','g','g','ctl','rb']);
