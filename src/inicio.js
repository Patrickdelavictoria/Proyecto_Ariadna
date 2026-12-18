// El portal privado solo sirve estos recursos antes de identificar la cuenta.
export const arteInicio = new Set(["/media/ui/noche.webp","/media/ui/filigrana.webp","/media/marca.webp",
  ...["sakury","vincere","dranx"].map(id=>"/media/vistas/"+id+".png")]);

export function portada(titulo, contenido) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ariadna · ${titulo}</title><link rel="icon" href="/media/marca.webp">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;color:#fff4da;font:16px/1.45 system-ui}
body{background:linear-gradient(165deg,#10173326,#090b1e63 45%,#070713 95%),url(/media/ui/noche.webp) center/cover #0a0b1b}
main{width:min(1120px,94vw);display:grid;grid-template-columns:1.35fr 1fr;align-items:center;gap:5%;padding:38px 0}
header{text-align:center;position:relative}
header>img{width:76px;filter:drop-shadow(0 2px 12px #e2ae7740)}
header small{display:block;text-transform:uppercase;font-size:11px;letter-spacing:.32em;color:#ffdc89}
strong{display:block;font:clamp(45px,6.7vw,84px)/1.15 Georgia,serif;letter-spacing:.1em;padding-left:.1em;text-shadow:0 3px #926435,0 6px 18px #0009}
.filo{display:flex;justify-content:center;margin:5px auto}
.filo:after{transform:scaleX(-1)}
.filo:after,.filo:before{content:"";width:116px;height:27px;background:#ecc172;mask:url(/media/ui/filigrana.webp) center/contain no-repeat;image-rendering:pixelated}
.art{position:relative;display:flex;justify-content:center;align-items:end;isolation:isolate;margin:16px auto 0;width:100%}
.art img{height:clamp(170px,21vw,262px);width:28%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 6px 4px #000b);image-rendering:pixelated}
.art img:nth-child(2){height:clamp(187px,23vw,287px);margin:0 -5%;transform:translateY(5%);z-index:1}
.art:before{content:"";position:absolute;inset:auto 8% -11%;height:24%;border-radius:50%;border:1px solid #edc993a3;outline:1px solid #efcb8140;outline-offset:5px;background:radial-gradient(ellipse,#c19e6360,#342f5155 55%,#c6ae7040 57%,#13112eaa 58%);box-shadow:0 0 55px #a491ff42;z-index:-1}
section{background:linear-gradient(150deg,#1c2037f5,#0e0d1af5);padding:clamp(24px,3vw,42px);border:1px solid #bd995e;outline:1px solid #d1a76155;outline-offset:-7px;box-shadow:0 24px 60px #05041188;position:relative}
section:before,section:after{content:"✦";position:absolute;top:-17px;left:calc(50% - 12px);font:24px Georgia;color:#ffd889;text-shadow:0 0 8px #e69936}
section:after{top:auto;bottom:-15px}
h1{font:normal clamp(26px,2.4vw,34px) Georgia;margin:0 0 10px}
p,small{font-size:14px;color:#c9c8dc;margin:5px 0 18px}
small{display:block;margin:4px 0 0;font-weight:400}
a,button,input{display:block;width:100%;font:inherit;border-radius:5px;text-decoration:none;text-align:left;margin-top:10px;border:1px solid #5d5663;padding:12px 16px;color:inherit;background:#26263b}
a,button{cursor:pointer;font-weight:600;position:relative;padding-right:32px}
a:after,button[name]:after{content:"›";position:absolute;right:14px;top:50%;transform:translateY(-50%);font:24px Georgia}
a:first-of-type,button:not([name]):not(.salir){background:linear-gradient(#ffe6a6,#deb36b);color:#231a28;border-color:#ffe4a4}
a:first-of-type small{color:#47354a}
a:hover,button:hover{border-color:#ffdc8c;filter:brightness(1.14)}
:focus-visible{outline:2px solid #ffdc8c;outline-offset:2px}
label{display:block;margin:18px 0;color:#efcf90}
input{background:#0e1020;color:white}
.salir{color:#ccc5d9;background:none;text-align:center;padding-right:16px}
[role=alert]{color:#ffada0}
@media(max-width:760px){
main{display:block;width:min(92vw,450px);padding:22px 0}
header>img{width:45px}header small{font-size:9px}strong{font-size:clamp(36px,11vw,50px)}
.filo:after,.filo:before{width:86px;height:20px}
.art{margin:4px auto 30px;width:240px}.art img{height:104px}.art img:nth-child(2){height:116px}
section{padding:24px}a,button{padding-block:10px}
}
</style>
<main><header><img src="/media/marca.webp" alt=""><small>Alianza de Criaturas</small><strong>ARIADNA</strong><div class="filo"></div>
<div class="art" aria-hidden="true">${["sakury","vincere","dranx"].map(id=>`<img src="/media/vistas/${id}.png" alt="">`).join("")}</div></header>
<section>${contenido}</section></main></html>`;
}
