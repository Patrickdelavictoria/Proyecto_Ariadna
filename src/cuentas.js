import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derivar=promisify(scrypt);
const opciones={N:32768,r:8,p:3,maxmem:64*1024*1024};
export const clave=()=>randomBytes(24).toString("base64url");
export const perfiles={
  patrick:["dm","dranx","lab"],
  diana:["dm"],
  lia:["lab"],
  maple:["lab"]
};
export async function crearCuenta(password){
  const salt=clave();
  return {salt,hash:(await derivar(password,salt,32,opciones)).toString("base64url")};
}
export function validarCuentas(datos){
  if(datos.version!==1)throw Error("Versión de cuentas desconocida.");
  for(const nombre of Object.keys(perfiles)){
    const fila=datos.cuentas?.[nombre];
    if(!/^[\w-]{32}$/.test(fila?.salt)||!/^[\w-]{43}$/.test(fila?.hash))throw Error("Archivo de cuentas incompleto.");
  }
  return datos.cuentas;
}
export function verificador(cuentas){
  const intentos=new Map();
  let trabajando=0;
  return async(nombre,password)=>{
    const existe=Object.hasOwn(perfiles,nombre);
    const usuario=existe?nombre:"desconocido";
    const ahora=Date.now(),recientes=(intentos.get(usuario)||[]).filter(t=>ahora-t<60000);
    if(recientes.length>=6||trabajando>=3)return 429;
    recientes.push(ahora);
    intentos.set(usuario,recientes);
    trabajando++;
    try{
      const fila=existe?cuentas[nombre]:cuentas.patrick;
      const digest=await derivar(password,fila.salt,32,opciones);
      if(!timingSafeEqual(digest,Buffer.from(fila.hash,"base64url"))||!existe)return 401;
      intentos.delete(usuario);
      return 200;
    }finally{trabajando--;}
  };
}
