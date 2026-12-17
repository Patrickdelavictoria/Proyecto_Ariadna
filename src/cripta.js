// Cuatro capillas con fosos, galerías laterales y una nave libre para jefes de 9 × 9.
export function cripta(){
  const cols=30, rows=30, tiles=[], props=[];
  for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
    const a=Math.min(x,29-x), b=Math.min(y,29-y);
    const pared=!a||!b||a===7&&b<10&&(b<3||b>5)||b===7&&a<10&&(a<3||a>5);
    const foso=a>=2&&a<=5&&b>=2&&b<=5;
    const borde=a+b===23||a+b===27;
    tiles.push(pared?"q":foso?"p":a===14||b===14?"u":borde?"v":a===6||b===6?"r":"c");
    let p=".";
    if(a===8&&b===8||a===2&&b===11)p="C";
    if(a===7&&b===6||b===7&&a===6||a===2&&b===10||a===9&&b===9)p="9";
    if(a===1&&b===1)p="T";
    props.push(p);
  }
  return {code:"PRUEBAS",cols,rows,tiles:tiles.join(""),props:props.join(""),spawn:{x:8,y:14}};
}
