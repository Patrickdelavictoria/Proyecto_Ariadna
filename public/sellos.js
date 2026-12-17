// Referencia común en la ficha, la barra de acciones y ambos motores de mapa.
const sellos = (() => {
  const tipos = {
    portal:["◎","#cf98ff"], vida:["+","#78ffaf"], guarda:["⬡","#83c3ff"], sangre:["◆","#ff5273"],
    hielo:["❄","#aeedff"], fuego:["♨","#ff9649"], rayo:["ϟ","#fff48c"], agua:["≈","#55d9ff"],
    toxina:["☠","#b4ef57"], flora:["✿","#80faaf"], luz:["✦","#ffdf83"], sombra:["☾","#c492ff"],
    onda:["≋","#96ebdc"], roca:["⬟","#edbb84"], corte:["╱","#ffe0b0"], pasiva:["◈","#edce8c"],
    magia:["✧","#ddaaff"], aura:["◇","#b9afff"], impacto:["✷","#ffb795"]
  };
  function icono(a) {
    const [signo,color] = tipos[a.estilo] || tipos[a.pasiva?"pasiva":"impacto"];
    return `<span aria-hidden="true" style="color:${color}">${signo}</span> `;
  }
  function pintar(c,e,from,to,k,size,reducir) {
    if (!to || !tipos[e.estilo] || e.type==="miss") return;
    const [signo,color] = tipos[e.estilo], id=e.sello||0;
    const viaje=from && e.type==="attack" && e.magic && !reducir;
    const t=viaje?Math.min(1,k*1.4):1;
    c.save();
    c.translate(to.x+(viaje?(from.x-to.x)*(1-t):0),to.y+(viaje?(from.y-to.y)*(1-t):0));
    c.globalAlpha=Math.min(1,(1-k)*4);
    c.strokeStyle=c.fillStyle=color;
    c.lineWidth=Math.max(1,size*.035);
    c.shadowColor=color; c.shadowBlur=5;
    const r=size*(reducir?.33:.18+.36*k), n=3+id%6;
    c.beginPath();
    if (e.estilo==="corte" || e.estilo==="impacto") {
      for(let i=-1;i<=1;i++){c.moveTo(-r,r+i*size*.12); c.lineTo(r,-r+i*size*.12);}
    } else if(e.estilo==="rayo") {
      c.moveTo(0,-size); c.lineTo(-r,0); c.lineTo(r*.35,-r*.3); c.lineTo(0,r);
    } else if(e.estilo==="onda" || e.estilo==="agua" || e.estilo==="portal"){
      for(let i=1;i<=3;i++){c.moveTo(r*i/3,0);c.arc(0,0,r*i/3,0,Math.PI*2);}
    } else {
      for(let i=0;i<=n;i++){
        const angle=i*2*Math.PI/n+(reducir?0:k*2)+(id%12)/6;
        const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
        c.lineTo(x,y); c.fillRect(x-2,y-2,4,4);
      }
    }
    c.stroke();c.font=`bold ${Math.max(12,size*.31)}px sans-serif`;
    c.textAlign="center";c.textBaseline="middle";c.fillText(signo,0,0);c.restore();
  }
  return {icono,pintar};
})();
