/**
 * Endpoint serverless leve (executa apenas quando a Tia Lica publica alterações no /admin).
 * Protegido por Cloudflare Access (provedor Google OAuth).
 * Atualiza data/site-content.json diretamente no GitHub sem banco de dados.
 */
export async function onRequestPut(context) {
  const { request, env } = context;

  // 1. Validação do cabeçalho injetado pelo Cloudflare Access (Google OAuth)
  const authenticatedEmail = request.headers.get("Cf-Access-Authenticated-User-Email");
  const accessJwt = request.headers.get("Cf-Access-Jwt-Assertion");

  if (!authenticatedEmail || !accessJwt) {
    return jsonResponse({ error: "Acesso não autorizado. Faça login com sua conta Google." }, 401);
  }

  // Lista opcional de e-mails permitidos configurada nas variáveis de ambiente do Cloudflare Pages
  if (env.ADMIN_EMAILS) {
    const allowed = env.ADMIN_EMAILS.split(",").map(e => e.trim().toLowerCase());
    if (!allowed.includes(authenticatedEmail.toLowerCase())) {
      return jsonResponse({ error: "E-mail sem permissão administrativa." }, 403);
    }
  }

  // 2. Validação básica do payload JSON
  let newContent;
  try {
    newContent = await request.json();
    if (!newContent || !newContent.config || !newContent.hero) {
      return jsonResponse({ error: "Estrutura de conteúdo inválida." }, 400);
    }
  } catch {
    return jsonResponse({ error: "JSON inválido na requisição." }, 400);
  }

  // 3. Atualização do arquivo data/site-content.json via GitHub Contents API
  const owner = env.GITHUB_OWNER;
  const repo = env.GITHUB_REPO;
  const branch = env.GITHUB_BRANCH || "main";
  const token = env.GITHUB_TOKEN;
  const filePath = "data/site-content.json";

  if (!owner || !repo || !token) {
    return jsonResponse({ error: "Variáveis GITHUB_OWNER, GITHUB_REPO ou GITHUB_TOKEN não configuradas." }, 500);
  }

  const githubApiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`;
  const ghHeaders = {
    "Authorization": `Bearer ${token}`,
    "Accept": "application/vnd.github+json",
    "User-Agent": "TurmaDaTiaLica-Admin",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  try {
    // Busca o SHA atual do arquivo no GitHub
    const getRes = await fetch(`${githubApiUrl}?ref=${branch}`, { headers: ghHeaders });
    if (!getRes.ok) {
      return jsonResponse({ error: "Não foi possível localizar data/site-content.json no GitHub." }, 502);
    }
    const fileMeta = await getRes.json();

    // Codifica UTF-8 em Base64 de forma segura no runtime Workers
    const formattedJson = JSON.stringify(newContent, null, 2) + "\n";
    const base64Content = toBase64Utf8(formattedJson);

    const putRes = await fetch(githubApiUrl, {
      method: "PUT",
      headers: ghHeaders,
      body: JSON.stringify({
        message: `chore(content): atualização via painel admin por ${authenticatedEmail}`,
        content: base64Content,
        sha: fileMeta.sha,
        branch
      })
    });

    if (!putRes.ok) {
      const errDetail = await putRes.text();
      return jsonResponse({ error: `Erro ao salvar no GitHub: ${errDetail}` }, 502);
    }

    return jsonResponse({ ok: true, updatedBy: authenticatedEmail }, 200);
  } catch (err) {
    return jsonResponse({ error: `Falha interna: ${err.message}` }, 500);
  }
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}
