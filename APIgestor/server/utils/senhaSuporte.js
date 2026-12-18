const { randomBytes, scrypt, timingSafeEqual }=require('node:crypto');
const derivar=require('node:util').promisify(scrypt);

async function criarHashSuporte(senha) {
  const salt=randomBytes(16);
  const hash=await derivar(senha,salt,64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function verificarSenhaSuporte(senha,registro) {
  const encontrado=/^([a-f0-9]{32}):([a-f0-9]{128})$/.exec(registro||'');
  const salt=encontrado?Buffer.from(encontrado[1],'hex'):Buffer.alloc(16);
  const esperado=encontrado?Buffer.from(encontrado[2],'hex'):Buffer.alloc(64);
  const hash=await derivar(senha,salt,64);
  return timingSafeEqual(hash,esperado)&&Boolean(encontrado);
}

module.exports={criarHashSuporte,verificarSenhaSuporte};
