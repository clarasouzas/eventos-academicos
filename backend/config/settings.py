import os
from pathlib import Path
from dotenv import load_dotenv, find_dotenv

load_dotenv(find_dotenv())

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv("SECRET_KEY", "django-insecure-chave-local")

DEBUG = os.getenv("DEBUG", "True") == "True"

ALLOWED_HOSTS = os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "django_filters",
    "rest_framework",
    "rest_framework_simplejwt",
    "drf_spectacular",
    "api",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

if os.getenv("DB_ENGINE") == "postgresql":  # PostgreSQL
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("DB_NAME"),
            "USER": os.getenv("DB_USER"),
            "PASSWORD": os.getenv("DB_PASSWORD"),
            "HOST": "db",
            "PORT": "5432",
        }
    }
else:  # SQLite
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_USER_MODEL = "api.User"
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = os.getenv("STATIC_ROOT", BASE_DIR / "staticfiles")

MEDIA_URL = "media/"
MEDIA_ROOT = os.getenv("MEDIA_ROOT", BASE_DIR / "media")

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in (
        os.getenv("CORS_ALLOWED_ORIGINS")
        or "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 10,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "ACADÊ — API de Eventos Acadêmicos",
    "DESCRIPTION": """
## Apresentação

A API do ACADÊ disponibiliza os serviços necessários para gerenciamento e
consulta de atividades acadêmicas, palestrantes, inscrições e certificados
de participação. Visitantes consultam a programação; participantes montam sua
agenda e avaliam atividades; administradores gerenciam o catálogo e a presença.

Esta API utiliza Django REST Framework e autenticação JWT com Simple JWT.
A versão do contrato é a indicada no cabeçalho desta documentação.
Para explorar as operações, expanda uma rota e use **Try it out**; o schema
OpenAPI está disponível em `/api/schema/`.

## Autenticação

1. Envie o e-mail em `username` e a senha em `password` para
   `POST /api/auth/login/`. A resposta contém `access` e `refresh`.
2. Nas operações protegidas, envie `Authorization: Bearer <access>`. No Swagger,
   use **Authorize** e informe o token de acesso, sem o prefixo `Bearer`.
3. Para renovar o acesso, envie `{"refresh": "<refresh>"}` para
   `POST /api/auth/renovar/`.

O cadastro público cria participantes, nunca administradores. O administrador
é um usuário com `is_staff`. Consultas ao catálogo são públicas; alterações
no catálogo e registro de presença exigem administrador. Os participantes
acessam apenas as próprias inscrições.

## Formatos e erros

As listas paginadas retornam `count`, `next`, `previous` e `results`, com
até 10 resultados por página. Datas e horários usam ISO 8601. Para enviar
imagens, use `multipart/form-data`; na escrita de atividades, envie os IDs
dos palestrantes. As respostas de leitura incluem os dados dos palestrantes.

- **200/201**: operação concluída; **204**: concluída sem conteúdo.
- **400**: dados inválidos ou regra de negócio; campos podem conter listas
  de mensagens, enquanto erros gerais podem aparecer em `detail`.
- **401**: autenticação ausente ou inválida; **403**: acesso não autorizado.
- **404**: recurso não encontrado ou não visível ao usuário.
- **503**: banco temporariamente ocupado durante uma inscrição; tente novamente.

Os exemplos são ilustrativos; IDs e horários devem corresponder a dados
existentes no ambiente utilizado.
""",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "TAGS": [
        {"name": "Autenticação", "description": "Cadastro e tokens JWT."},
        {"name": "Usuários", "description": "Dados e senha do usuário autenticado."},
        {"name": "Atividades", "description": "Programação e inscritos de cada atividade."},
        {"name": "Palestrantes", "description": "Consulta e gerenciamento de palestrantes."},
        {"name": "Inscrições", "description": "Inscrição, cancelamento, presença e avaliação."},
        {"name": "Certificados", "description": "Atividades com presença e carga horária."},
    ],
}
