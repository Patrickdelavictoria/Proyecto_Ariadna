import fs from "node:fs";
import path from "node:path";
import { clave, perfiles, crearCuenta } from "../src/cuentas.js";

const dir=path.resolve(process.argv[2]||"accesos-privados");
fs.mkdirSync(dir,{mode:0o700});
const cuentas={};
const guardar=(nombre,texto)=>fs.writeFileSync(path.join(dir,nombre),texto,{flag:"wx",mode:0o600});
for(const nombre of Object.keys(perfiles)){
  const password=clave();
  cuentas[nombre]=await crearCuenta(password);
  guardar(nombre+".txt",["ARIADNA · ACCESO PERSONAL","","Usuario: "+nombre,"Contraseña: "+password,"","Abre la dirección que te indique Patrick. Mantén esta clave en privado.",""].join("\n"));
}
guardar("accesos.privados.json",JSON.stringify({version:1,cuentas},null,2));
console.log("Cuentas generadas. Guarda los archivos fuera del repositorio. Instala solo accesos.privados.json en el servidor.");
