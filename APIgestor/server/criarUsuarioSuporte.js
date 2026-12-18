require('dotenv').config({quiet:true});
const { createInterface }=require('node:readline/promises');
const { Writable }=require('node:stream');
const pool=require('./database');
const { criarHashSuporte }=require('./utils/senhaSuporte');

async function criar() {
  const login=process.argv[2]?.trim().toLowerCase();
  const opcao=process.argv[3];
  const definirChave=opcao==='--chave';
  const campo=definirChave?'chave de acesso':'senha';
  if(!login||login.length>150||!process.stdin.isTTY||(opcao&&!['--senha','--chave'].includes(opcao)))throw new Error('Use npm run suporte:usuario -- <usuário> [--senha | --chave], em um terminal interativo.');
  const output=new Writable({write(_chunk,_encoding,done){done();}});
  const terminal=createInterface({input:process.stdin,output,terminal:true});
  let senha;
  try {
    process.stdout.write(`Nova ${campo} (mínimo 12 caracteres, entrada oculta): `);
    senha=await terminal.question('');
    process.stdout.write(`\nConfirme a ${campo}: `);
    const confirmar=await terminal.question('');
    process.stdout.write('\n');
    if(senha.length<12||senha.length>200||senha!==confirmar)throw new Error('A credencial e a confirmação devem coincidir e ter de 12 a 200 caracteres.');
  }finally{terminal.close();}
  const hash=await criarHashSuporte(senha);
  if(opcao){
    const coluna=definirChave?'chave_acesso':'senha_hash';
    const result=await pool.query(`UPDATE suporte_equipe SET ${coluna}=$2,sessao_versao=sessao_versao+1 WHERE login=$1 AND ativo RETURNING id`,[login,hash]);
    if(!result.rowCount)throw new Error('Usuário de suporte ativo não encontrado.');
    console.log(definirChave?'Chave de acesso salva.':'Senha atualizada.');
    return;
  }
  const result=await pool.query(`INSERT INTO suporte_equipe(login,senha_hash) VALUES($1,$2) ON CONFLICT(login) DO NOTHING RETURNING id`,
    [login,hash]);
  if(!result.rowCount)throw new Error('Este usuário de suporte já existe.');
  console.log('Conta criada no Nexelo TomTicket.');
}

criar().catch(error=>{console.error(error.code||error.message);process.exitCode=1;}).finally(()=>pool.end());
