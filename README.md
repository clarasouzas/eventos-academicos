# acadê. — Eventos Acadêmicos

Plataforma para consultar a programação de um evento acadêmico, montar uma agenda de atividades e registrar participação e avaliações. O projeto é composto por uma API Django REST Framework e um cliente React com Vite.

A interface inicia no tema escuro. O botão de tema permite alternar para o claro e salva a preferência no navegador.

## Tecnologias e organização

```text
backend/
├── api/                 # modelos, serializers, filtros, permissões, views e testes
├── config/              # configurações e URLs Django
├── manage.py
└── requirements.txt
frontend/
├── src/api/              # cliente HTTP centralizado
├── src/components/       # componentes reutilizados
├── src/hooks/            # hooks de API e paginação
├── src/pages/            # páginas públicas e do participante
└── src/pages/admin/      # páginas administrativas
```

A organização mantém a estrutura direta dos exemplos da disciplina: regras do domínio na API, ViewSets e ações REST, e componentes React separados por responsabilidade.

## Requisitos

- Python 3.10 ou superior;
- Node.js 20.19+ ou 22.12+;
- npm.

## Executar localmente

### API

No PowerShell, na raiz do repositório:

```powershell
Copy-Item backend\.env.example .env
```

Edite `.env` e defina uma chave `SECRET_KEY` própria para o ambiente local. Em seguida:

O backend também aceita `backend\.env`. Variáveis já definidas no ambiente
têm prioridade, seguidas pelas do `.env` na raiz e, por fim, pelas de
`backend\.env`. Em `CORS_ALLOWED_ORIGINS`, informe as origens do frontend;
o exemplo inclui `http://localhost:5173` e `http://127.0.0.1:5173`.
Reinicie o Django depois de alterar o arquivo.

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
python backend\manage.py migrate
python backend\manage.py createsuperuser
python backend\manage.py runserver
```

A API ficará em `http://localhost:8000/api/`. A documentação Swagger estará em `http://localhost:8000/api/docs/`; o admin do Django, em `http://localhost:8000/admin/`.
O schema OpenAPI está em `http://localhost:8000/api/schema/`. No Swagger, obtenha os tokens em `/api/auth/login/` e use **Authorize** com o token `access` para testar rotas protegidas.

Para executar os testes:

```powershell
python backend\manage.py test api
```

### Cliente web

Em outro terminal:

```powershell
Copy-Item frontend\.env.example frontend\.env
Set-Location frontend
npm install
npm run dev
```

O Vite abre o cliente em `http://localhost:5173`. `frontend\.env` deve apontar `VITE_API_URL` para a API e não deve ser commitado.

Para executar os testes do cliente e validar o build:

```powershell
npm test
npm run build
```

## Autenticação e perfis

- O cadastro público cria somente usuários comuns. O login recebe `{ "username": "<e-mail>", "password": "<senha>" }`.
- O administrador é criado com `createsuperuser` ou pelo admin Django e é reconhecido por `is_staff`.
- O cliente guarda tokens JWT no `localStorage`, carrega `/auth/eu/` ao iniciar e tenta renovar o token uma vez após uma resposta 401.
- O menu e as rotas administrativas dependem de `is_staff`; a API continua sendo a autoridade de autorização.
- O painel em `/admin/painel` resume atividades e inscrições retornadas pela API. A contagem de participantes considera pessoas com pelo menos uma inscrição, inclusive cancelada; não representa todos os usuários cadastrados.
- Os indicadores do painel carregam todas as páginas das listagens. Para volumes grandes, essa consulta pode levar mais tempo.
- Requisições simultâneas compartilham a renovação de token; sair invalida renovações pendentes no cliente. Falhas temporárias de rede não apagam os tokens.
- No formulário de atividades, as datas são apresentadas no fuso local do navegador e enviadas com informação de fuso. Uma data existente não modificada conserva o instante original.

## Endpoints

Todos os recursos ficam abaixo de `/api/`.

| Método | Endpoint | Acesso |
|---|---|---|
| POST | `/auth/cadastro/` | Público |
| POST | `/auth/login/` | Público |
| POST | `/auth/renovar/` | Público |
| GET, PATCH | `/auth/eu/` | Usuário autenticado |
| POST | `/auth/alterar-senha/` | Usuário autenticado |
| GET | `/palestrantes/`, `/palestrantes/{id}/` | Público |
| POST, PATCH, DELETE | `/palestrantes/`, `/palestrantes/{id}/` | Administrador |
| GET | `/atividades/`, `/atividades/{id}/` | Público |
| POST, PATCH, DELETE | `/atividades/`, `/atividades/{id}/` | Administrador |
| GET | `/atividades/{id}/inscritos/` | Administrador |
| GET, POST | `/inscricoes/` | Usuário autenticado; POST para participante |
| POST | `/inscricoes/{id}/cancelar/` | Dono ou administrador |
| POST | `/inscricoes/{id}/presenca/` | Administrador |
| POST | `/inscricoes/{id}/avaliar/` | Participante presente |
| GET | `/inscricoes/certificado/` | Participante |

A programação aceita filtros `tipo`, `data`, `palestrante` e `com_vagas`, busca por título/palestrante e ordenação por `inicio` ou `titulo`. Inscrições aceitam filtros `status` e `atividade` e ordenação por `atividade__inicio`. As listas são paginadas em dez itens.

## Regras aplicadas pela API

- Inscrições ativas dependem de vaga e não podem se sobrepor para o mesmo participante.
- Uma inscrição ativa por participante e atividade; após cancelar, uma nova inscrição pode ser criada.
- Inscrição e cancelamento só são aceitos antes do início.
- Apenas administradores registram presença, depois do início da atividade.
- Somente o participante presente avalia, uma única vez.
- `status`, participante, carga horária e vagas restantes não podem ser definidos pelo cliente.

## Publicação

### Backend

Configure no ambiente de produção `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` e `CSRF_TRUSTED_ORIGINS`. Use HTTPS atrás de proxy com `X-Forwarded-Proto`, rode `migrate` e `collectstatic` e sirva `staticfiles/` e `media/` pelo servidor web. O projeto inclui `STATIC_ROOT`, `MEDIA_ROOT` e `SECURE_PROXY_SSL_HEADER`; os arquivos enviados ficam em `backend/media/` e não devem ser incluídos no Git.

### Frontend

Configure `VITE_API_URL` para o endereço HTTPS da API, com sufixo `/api`, e publique a pasta `frontend/` na Vercel. `frontend/vercel.json` encaminha rotas do React Router para `index.html`.

## Estado da entrega

O código e os fluxos locais estão implementados. A publicação do serviço e do cliente, o cadastro de dados reais/de demonstração e a inclusão de credenciais de teste dependem dos ambientes e contas de deploy do grupo; nenhuma credencial é armazenada neste repositório.

## Referências da disciplina

- [Especificação Eventos Acadêmicos](docs/eventos-academicos.md)
- [API Django de referência](https://github.com/dvcirilo-ifrn/pos-agendamentos-api)
- [Cliente React de referência](https://github.com/dvcirilo-ifrn/pos-escola-de-musica-web)
