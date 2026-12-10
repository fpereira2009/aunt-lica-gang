# Turma da Tia Lica — Portal & Painel Admin Leve

Arquitetura **Zero-DB / Zero-Storage** hospedada no **Cloudflare Pages**, com autenticação administrativa via **Google OAuth (Cloudflare Access)** e conversão 100% direcionada ao **WhatsApp**.

## Estrutura do Projeto
- `index.html`: Vitrine pública responsiva que lê `data/site-content.json`.
- `data/site-content.json`: Fonte única de conteúdo (textos, links de fotos externas, depoimentos e blog).
- `admin/index.html`: Painel administrativo mobile-friendly para a Tia Lica editar textos, fotos externas, depoimentos e artigos.
- `functions/api/content.js`: Micro-endpoint executado apenas ao salvar no `/admin`, validando o login Google OAuth e atualizando `data/site-content.json` no GitHub.
- `_headers`: Políticas de segurança e cache curto (60s) para atualização rápida do JSON.

## Configuração no Cloudflare (Custo Zero)
1. **Deploy no Cloudflare Pages:** Conecte este repositório GitHub (Build command vazio, Output directory `/`).
2. **Variáveis de Ambiente (Settings -> Environment variables):**
   - `GITHUB_OWNER`: seu usuário ou organização no GitHub
   - `GITHUB_REPO`: nome deste repositório
   - `GITHUB_BRANCH`: `main`
   - `GITHUB_TOKEN`: Personal Access Token (Fine-grained) com permissão `Contents: Read and write` apenas neste repositório
   - `ADMIN_EMAILS`: e-mail(s) Google autorizados separados por vírgula (ex.: `tialica@gmail.com,seuemail@gmail.com`)
3. **Proteção Google OAuth (Cloudflare Zero Trust -> Access -> Applications):**
   - Crie uma aplicação *Self-hosted* cobrindo os caminhos `/admin*` e `/api/content`.
   - Selecione o provedor de identidade **Google** e restrinja a política aos e-mails da Tia Lica e o seu.
