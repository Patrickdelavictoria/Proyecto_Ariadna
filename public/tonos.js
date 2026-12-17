// Función compartida por el navegador y Node. La base es el segundo tono.
globalThis.tonosChibi = function tonosChibi(valor) {
  const rgb = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
  const hex = a => '#'+a.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
  const legible = h => {
    let a=rgb(h);
    while(Math.max(...a)<.24) a=a.map(v=>v+.02);
    return hex(a);
  };
  if(Array.isArray(valor)) return valor.map(legible);
  const [r,g,b]=rgb(valor), hi=Math.max(r,g,b), lo=Math.min(r,g,b), d=hi-lo;
  const h=d?((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360:0;
  const l=(hi+lo)/2,s=d?d/(1-Math.abs(2*l-1)):0;
  function tono(destino,paso,luz){
    const hue=h+Math.max(-paso,Math.min(paso,(destino-h+540)%360-180));
    return hex([0,8,4].map(n=>{
      const k=(n+hue/30+12)%12;
      return luz-s*Math.min(luz,1-luz)*Math.max(-1,Math.min(k-3,9-k,1));
    }));
  }
  return [tono(280,15,l*.57),valor,tono(55,10,l+.43*(1-l)),tono(h,0,.92+.08*l)].map(legible);
};
