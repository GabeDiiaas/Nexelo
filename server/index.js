import 'dotenv/config'
import http from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { pool, qualifiedCompanyTable, qualifiedProfilesTable, qualifiedUsersTable, readOnlyQuery, writeQuery } from './database.js'

const port = Number(process.env.API_PORT || 3000)
const allowedOrigins = new Set(['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:5174', 'http://localhost:5174'])
const sessionSecret = process.env.SESSION_SECRET
const sessionCookieName = 'b3gestor_session'
const secureCookie = process.env.NODE_ENV === 'production' ? '; Secure' : ''

if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET ausente ou muito curto')
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(body))
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk) => {
      body += chunk
      if (body.length > 10_000) reject(new Error('Corpo da requisição muito grande'))
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch {
        reject(new Error('JSON inválido'))
      }
    })
    request.on('error', reject)
  })
}

function createSessionToken(user, rememberMe) {
  const durationSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + durationSeconds })).toString('base64url')
  const signature = createHmac('sha256', sessionSecret).update(payload).digest('base64url')
  return { token: `${payload}.${signature}`, durationSeconds }
}

function verifySessionToken(token) {
  if (!token) return null
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = createHmac('sha256', sessionSecret).update(payload).digest('base64url')
  const receivedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (receivedBuffer.length !== expectedBuffer.length || !timingSafeEqual(receivedBuffer, expectedBuffer)) return null
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return session.exp > Math.floor(Date.now() / 1000) ? session : null
  } catch {
    return null
  }
}

function readCookies(request) {
  const cookies = {}
  for (const cookie of (request.headers.cookie || '').split(';')) {
    const separator = cookie.indexOf('=')
    if (separator < 1) continue
    try {
      cookies[cookie.slice(0, separator).trim()] = decodeURIComponent(cookie.slice(separator + 1))
    } catch {
      // Ignora cookies malformados enviados pelo navegador.
    }
  }
  return cookies
}

function readSession(request) {
  return verifySessionToken(readCookies(request)[sessionCookieName])
}

function isAdministrator(session) {
  return session?.access === 'Administrador' || String(session?.profileCode || '') === '1'
}

const companyColumns = 'id_empresa, razao_social, nome_fantasia, cnpj, inscricao_estadual, email, telefone, cep, logradouro, cidade, estado, logo_url, regime_tributario'

const server = http.createServer(async (request, response) => {
  const origin = request.headers.origin
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Access-Control-Allow-Credentials', 'true')
    response.setHeader('Vary', 'Origin')
  }

  if (request.method === 'OPTIONS') {
    response.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Allow-Headers': 'Content-Type' })
    response.end()
    return
  }

  try {
    if (request.method === 'GET' && ['/api/health', '/health'].includes(request.url)) {
      const result = await readOnlyQuery('SELECT current_database() AS database, current_schema() AS schema, version() AS version')
      sendJson(response, 200, { ok: true, database: result.rows[0] })
      return
    }

    if (request.method === 'GET' && ['/api/usuarios', '/usuarios'].includes(request.url)) {
      const result = await readOnlyQuery(`SELECT id, nome, email, criado_em FROM ${qualifiedUsersTable} ORDER BY id`)
      sendJson(response, 200, { data: result.rows })
      return
    }

    if (request.method === 'GET' && ['/api/auth/session', '/auth/session'].includes(request.url)) {
      const session = readSession(request)
      if (!session) {
        sendJson(response, 401, { error: 'Sessão não encontrada' })
        return
      }
      const result = await readOnlyQuery(
        `SELECT u.id, u.nome, u.email, u.cod_perfil, p.cod_fun, p.nome AS perfil_nome
         FROM ${qualifiedUsersTable} u
         LEFT JOIN ${qualifiedProfilesTable} p ON p.id = u.cod_perfil AND (p.cod_emp = u.cod_emp OR p.cod_emp IS NULL)
         WHERE u.id = $1 LIMIT 1`,
        [session.id],
      )
      const databaseUser = result.rows[0]
      if (!databaseUser) {
        response.setHeader('Set-Cookie', `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`)
        sendJson(response, 401, { error: 'Usuário da sessão não encontrado' })
        return
      }
      const access = databaseUser.perfil_nome || (String(databaseUser.id) === String(process.env.DB_ADMIN_USER_ID || '') ? 'Administrador' : 'Consulta')
      sendJson(response, 200, { user: { id: databaseUser.id, name: databaseUser.nome, email: databaseUser.email, access, profileId: databaseUser.cod_perfil, profileCode: databaseUser.cod_fun } })
      return
    }

    if (request.method === 'GET' && ['/api/empresa', '/empresa'].includes(request.url)) {
      const session = readSession(request)
      if (!isAdministrator(session)) {
        sendJson(response, 403, { error: 'Apenas administradores podem acessar os dados da empresa' })
        return
      }
      const result = await readOnlyQuery(`SELECT ${companyColumns} FROM ${qualifiedCompanyTable} ORDER BY id_empresa LIMIT 1`)
      if (!result.rows[0]) {
        sendJson(response, 404, { error: 'Empresa não encontrada' })
        return
      }
      sendJson(response, 200, { empresa: result.rows[0] })
      return
    }

    const companyUpdateMatch = request.method === 'PUT' ? request.url.match(/^\/(?:api\/)?empresa\/(\d+)$/) : null
    if (companyUpdateMatch) {
      const session = readSession(request)
      if (!isAdministrator(session)) {
        sendJson(response, 403, { error: 'Apenas administradores podem editar a empresa' })
        return
      }
      const body = await readJson(request)
      const requiredFields = ['razao_social', 'nome_fantasia', 'cnpj']
      if (requiredFields.some((field) => typeof body[field] !== 'string' || !body[field].trim())) {
        sendJson(response, 400, { error: 'Informe razão social, nome fantasia e CNPJ' })
        return
      }
      const textValue = (field) => typeof body[field] === 'string' && body[field].trim() ? body[field].trim() : null
      const values = [
        textValue('razao_social'), textValue('nome_fantasia'), textValue('cnpj'), textValue('inscricao_estadual'),
        textValue('email'), textValue('telefone'), textValue('cep'), textValue('logradouro'), textValue('cidade'),
        textValue('estado')?.toUpperCase().slice(0, 2) || null, textValue('logo_url'), textValue('regime_tributario'), companyUpdateMatch[1],
      ]
      const result = await writeQuery(
        `UPDATE ${qualifiedCompanyTable}
         SET razao_social = $1, nome_fantasia = $2, cnpj = $3, inscricao_estadual = $4, email = $5,
             telefone = $6, cep = $7, logradouro = $8, cidade = $9, estado = $10, logo_url = $11, regime_tributario = $12
         WHERE id_empresa = $13 RETURNING ${companyColumns}`,
        values,
      )
      if (!result.rows[0]) {
        sendJson(response, 404, { error: 'Empresa não encontrada' })
        return
      }
      sendJson(response, 200, { sucesso: true, empresa: result.rows[0] })
      return
    }

    const isLoginRoute = request.method === 'POST' && ['/api/auth/login', '/api/usuarios/login', '/usuarios/login'].includes(request.url)
    if (isLoginRoute) {
      const body = await readJson(request)
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const password = typeof body.senha === 'string' ? body.senha : typeof body.password === 'string' ? body.password : ''
      const accessKey = typeof body.chave_acesso === 'string' ? body.chave_acesso.trim() : ''
      const loginByKey = accessKey.length > 0
      const rememberMe = body.conectarAutomaticamente === true || body.rememberMe === true
      if (accessKey.length > 255) {
        sendJson(response, 400, { error: 'Chave de acesso inválida' })
        return
      }
      if (!loginByKey && (!email || !password)) {
        sendJson(response, 400, { error: 'Informe e-mail e senha' })
        return
      }

      const result = await readOnlyQuery(
        `SELECT u.id, u.nome, u.email, u.senha_hash, u.cod_perfil, p.cod_fun, p.nome AS perfil_nome
         FROM ${qualifiedUsersTable} u
         LEFT JOIN ${qualifiedProfilesTable} p ON p.id = u.cod_perfil AND (p.cod_emp = u.cod_emp OR p.cod_emp IS NULL)
         WHERE ${loginByKey ? 'u.chave_acesso = $1' : 'lower(u.email) = $1'} LIMIT 1`,
        [loginByKey ? accessKey : email],
      )
      const databaseUser = result.rows[0]
      const passwordMatches = loginByKey ? Boolean(databaseUser) : databaseUser ? await bcrypt.compare(password, databaseUser.senha_hash) : false
      if (!databaseUser || !passwordMatches) {
        sendJson(response, 401, { error: loginByKey ? 'Chave de acesso inválida' : 'E-mail ou senha inválidos' })
        return
      }

      const profileName = databaseUser.perfil_nome || (String(databaseUser.id) === String(process.env.DB_ADMIN_USER_ID || '') ? 'Administrador' : 'Consulta')
      const publicUser = {
        id: databaseUser.id,
        name: databaseUser.nome,
        email: databaseUser.email,
        access: profileName,
        profileId: databaseUser.cod_perfil,
        profileCode: databaseUser.cod_fun,
      }
      const session = createSessionToken(publicUser, rememberMe)
      const maxAge = rememberMe ? `; Max-Age=${session.durationSeconds}` : ''
      response.setHeader('Set-Cookie', `${sessionCookieName}=${encodeURIComponent(session.token)}; HttpOnly; SameSite=Strict; Path=/${maxAge}${secureCookie}`)
      sendJson(response, 200, {
        sucesso: true,
        usuario: { id: publicUser.id, nome: publicUser.name, email: publicUser.email, acesso: publicUser.access, perfil: { id: publicUser.profileId, cod_fun: publicUser.profileCode, nome: publicUser.access } },
        user: publicUser,
      })
      return
    }

    if (request.method === 'POST' && ['/api/auth/logout', '/auth/logout'].includes(request.url)) {
      response.setHeader('Set-Cookie', `${sessionCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`)
      sendJson(response, 200, { ok: true })
      return
    }

    sendJson(response, 404, { error: 'Rota não encontrada' })
  } catch (error) {
    console.error('Falha na operação com o banco:', error instanceof Error ? error.message : 'erro desconhecido')
    sendJson(response, 500, { error: 'Não foi possível consultar o banco de dados' })
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`API local disponível em http://127.0.0.1:${port}`)
})

async function shutdown() {
  server.close()
  await pool.end()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
