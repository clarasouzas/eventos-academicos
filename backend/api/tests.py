from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import os
from pathlib import Path
import runpy
import shutil
from tempfile import TemporaryDirectory
from threading import Barrier
from unittest.mock import patch

from django.contrib import admin
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import close_old_connections, connection
from django.test import RequestFactory, SimpleTestCase, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from drf_spectacular.generators import SchemaGenerator
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import Atividade, Inscricao, Palestrante, User


class ConfiguracaoAmbienteTests(SimpleTestCase):
    def test_origens_locais_sao_padrao_quando_cors_nao_esta_configurado(self):
        with TemporaryDirectory() as diretorio:
            raiz = Path(diretorio)
            config = raiz / "backend" / "config"
            config.mkdir(parents=True)
            settings = config / "settings.py"
            shutil.copyfile(
                Path(__file__).resolve().parent.parent / "config" / "settings.py",
                settings,
            )
            origens_locais = [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ]
            for ambiente in ({}, {"CORS_ALLOWED_ORIGINS": ""}):
                with patch.dict(os.environ, ambiente, clear=True):
                    valores = runpy.run_path(str(settings))
                    self.assertEqual(valores["CORS_ALLOWED_ORIGINS"], origens_locais)

    def test_carrega_env_do_backend_e_preserva_prioridade_da_raiz(self):
        with TemporaryDirectory() as diretorio:
            raiz = Path(diretorio)
            backend = raiz / "backend"
            config = backend / "config"
            config.mkdir(parents=True)
            settings = config / "settings.py"
            shutil.copyfile(Path(__file__).resolve().parent.parent / "config" / "settings.py", settings)
            (backend / ".env").write_text(
                "CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173\n",
                encoding="utf-8",
            )
            with patch.dict(os.environ, {}, clear=True):
                valores = runpy.run_path(str(settings))
                self.assertEqual(
                    valores["CORS_ALLOWED_ORIGINS"],
                    ["http://localhost:5173", "http://127.0.0.1:5173"],
                )
            (raiz / ".env").write_text(
                "CORS_ALLOWED_ORIGINS=https://frontend.example\n", encoding="utf-8"
            )
            with patch.dict(os.environ, {}, clear=True):
                valores = runpy.run_path(str(settings))
                self.assertEqual(valores["CORS_ALLOWED_ORIGINS"], ["https://frontend.example"])
            with patch.dict(os.environ, {"CORS_ALLOWED_ORIGINS": "https://env.example"}, clear=True):
                valores = runpy.run_path(str(settings))
                self.assertEqual(valores["CORS_ALLOWED_ORIGINS"], ["https://env.example"])


class EventosAPITests(APITestCase):
    def setUp(self):
        self.participante = User.objects.create_user(
            username="ana@example.com",
            email="ana@example.com",
            password="Senha-segura-2026!",
            first_name="Ana",
        )
        self.outro_participante = User.objects.create_user(
            username="bia@example.com",
            email="bia@example.com",
            password="Senha-segura-2026!",
            first_name="Bia",
        )
        self.admin = User.objects.create_user(
            username="admin@example.com",
            email="admin@example.com",
            password="Senha-segura-2026!",
            is_staff=True,
        )
        self.palestrante = Palestrante.objects.create(nome="Maria Silva")
        self.inicio = timezone.now() + timedelta(days=1)
        self.atividade = self.criar_atividade("Introdução à pesquisa", self.inicio)

    def criar_atividade(self, titulo, inicio, vagas=2, tipo=Atividade.Tipo.PALESTRA):
        atividade = Atividade.objects.create(
            titulo=titulo,
            tipo=tipo,
            local="Auditório",
            inicio=inicio,
            fim=inicio + timedelta(hours=1),
            vagas=vagas,
        )
        atividade.palestrantes.add(self.palestrante)
        return atividade

    def inscrever(self, user, atividade):
        self.client.force_authenticate(user=user)
        return self.client.post(
            reverse("inscricao-list"),
            {"atividade": atividade.pk},
            format="json",
        )

    @override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:5173", "http://127.0.0.1:5173"])
    def test_cors_preflight_e_get_apenas_para_origens_permitidas(self):
        for origem in ("http://localhost:5173", "http://127.0.0.1:5173"):
            for rota in ("palestrante-list", "atividade-list", "eu"):
                with self.subTest(origem=origem, rota=rota):
                    preflight = self.client.options(
                        reverse(rota),
                        HTTP_ORIGIN=origem,
                        HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET",
                        HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type",
                    )
                    self.assertEqual(preflight.status_code, 200)
                    self.assertEqual(preflight["access-control-allow-origin"], origem)
                    self.assertIn("authorization", preflight["access-control-allow-headers"])
                    resposta = self.client.get(reverse(rota), HTTP_ORIGIN=origem)
                    self.assertEqual(resposta["access-control-allow-origin"], origem)
                    self.assertEqual(resposta.status_code, 401 if rota == "eu" else 200)
        negado = self.client.options(
            reverse("palestrante-list"),
            HTTP_ORIGIN="https://nao-autorizado.example",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET",
        )
        self.assertNotIn("access-control-allow-origin", negado)

    def test_schema_documenta_acesso_publico_tokens_e_certificado(self):
        schema = SchemaGenerator().get_schema(request=None, public=True)
        paths = schema["paths"]
        componentes = schema["components"]["schemas"]
        self.assertIn({}, paths["/api/atividades/"]["get"]["security"])
        self.assertIn({}, paths["/api/palestrantes/"]["get"]["security"])
        self.assertNotIn({}, paths["/api/inscricoes/"]["get"]["security"])
        self.assertEqual(
            paths["/api/auth/login/"]["post"]["responses"]["200"]["content"]
            ["application/json"]["schema"]["$ref"],
            "#/components/schemas/TokensLogin",
        )
        self.assertEqual(set(componentes["TokensLogin"]["properties"]), {"access", "refresh"})
        self.assertEqual(
            set(componentes["Certificado"]["properties"]),
            {"participante", "atividades", "carga_horaria_total"},
        )
        self.assertEqual(
            componentes["AtividadeGerenciarRequest"]["properties"]["imagem"]["format"],
            "binary",
        )
        parametros = paths["/api/atividades/{id}/inscritos/"]["get"]["parameters"]
        self.assertEqual({item["name"] for item in parametros}, {"id", "page"})
        resposta_invalida = paths["/api/inscricoes/"]["post"]["responses"]["400"]
        self.assertIn("examples", resposta_invalida["content"]["application/json"])

    def test_cadastro_login_e_perfil(self):
        cadastro = self.client.post(
            reverse("cadastro"),
            {
                "nome": "Carlos",
                "email": "CARLOS@example.com",
                "senha": "Evento-pos-2026!forte",
            },
            format="json",
        )
        self.assertEqual(cadastro.status_code, status.HTTP_201_CREATED)
        usuario = User.objects.get(email="carlos@example.com")
        self.assertFalse(usuario.is_staff)

        login = self.client.post(
            reverse("login"),
            {"username": "carlos@example.com", "password": "Evento-pos-2026!forte"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        perfil = self.client.get(reverse("eu"))
        self.assertEqual(perfil.status_code, status.HTTP_200_OK)
        self.assertEqual(perfil.data["email"], "carlos@example.com")
        self.assertFalse(perfil.data["is_staff"])

    def test_catalogo_publico_e_escrita_restrita_ao_admin(self):
        self.assertEqual(
            self.client.get(reverse("atividade-list")).status_code,
            status.HTTP_200_OK,
        )
        self.client.force_authenticate(user=self.participante)
        proibido = self.client.post(
            reverse("atividade-list"),
            {"titulo": "Outra", "palestrantes": [self.palestrante.pk]},
            format="json",
        )
        self.assertEqual(proibido.status_code, status.HTTP_403_FORBIDDEN)

    def test_vagas_cancelamento_e_nova_inscricao(self):
        atividade = self.criar_atividade("Oficina lotada", self.inicio, vagas=1)
        primeira = self.inscrever(self.participante, atividade)
        self.assertEqual(primeira.status_code, status.HTTP_201_CREATED)
        sem_vagas = self.inscrever(self.outro_participante, atividade)
        self.assertEqual(sem_vagas.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("vagas", str(sem_vagas.data))

        self.client.force_authenticate(user=self.participante)
        cancelada = self.client.post(
            reverse("inscricao-cancelar", args=[primeira.data["id"]]),
            format="json",
        )
        self.assertEqual(cancelada.status_code, status.HTTP_200_OK)
        self.assertEqual(atividade.vagas_restantes, 1)
        refeita = self.client.post(
            reverse("inscricao-list"),
            {"atividade": atividade.pk, "participante": self.outro_participante.pk},
            format="json",
        )
        self.assertEqual(refeita.status_code, status.HTTP_201_CREATED)
        self.assertEqual(refeita.data["participante"]["id"], self.participante.pk)
        self.assertEqual(refeita.data["atividade_resumo"]["titulo"], atividade.titulo)

        self.client.force_authenticate(user=self.admin)
        cancelada_pelo_admin = self.client.post(
            reverse("inscricao-cancelar", args=[refeita.data["id"]]),
            format="json",
        )
        self.assertEqual(cancelada_pelo_admin.status_code, status.HTTP_200_OK)
        self.assertEqual(cancelada_pelo_admin.data["status"], Inscricao.Status.CANCELADO)
        self.assertEqual(atividade.vagas_restantes, 1) 

    def test_conflito_identifica_atividade(self):
        atividade_conflitante = self.criar_atividade(
            "Palestra de dados",
            self.inicio + timedelta(minutes=30),
        )
        self.assertEqual(self.inscrever(self.participante, self.atividade).status_code, 201)
        resposta = self.inscrever(self.participante, atividade_conflitante)
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(self.atividade.titulo, str(resposta.data))

    def test_presenca_avaliacao_e_certificado(self):
        atividade = self.criar_atividade(
            "Atividade concluída",
            timezone.now() - timedelta(hours=2),
        )
        inscricao = Inscricao.objects.create(
            participante=self.participante,
            atividade=atividade,
        )
        self.client.force_authenticate(user=self.admin)
        presenca = self.client.post(
            reverse("inscricao-presenca", args=[inscricao.pk]),
            {"presente": True},
            format="json",
        )
        self.assertEqual(presenca.status_code, status.HTTP_200_OK)
        self.assertEqual(presenca.data["status"], Inscricao.Status.PRESENTE)

        self.client.force_authenticate(user=self.participante)
        avaliacao = self.client.post(
            reverse("inscricao-avaliar", args=[inscricao.pk]),
            {"nota": 5, "comentario": "Excelente"},
            format="json",
        )
        self.assertEqual(avaliacao.status_code, status.HTTP_200_OK)
        repetida = self.client.post(
            reverse("inscricao-avaliar", args=[inscricao.pk]),
            {"nota": 4},
            format="json",
        )
        self.assertEqual(repetida.status_code, status.HTTP_400_BAD_REQUEST)

        certificado = self.client.get(reverse("inscricao-certificado"))
        self.assertEqual(certificado.status_code, status.HTTP_200_OK)
        self.assertEqual(certificado.data["carga_horaria_total"], 1)

    def test_inscricoes_sao_limitadas_ao_participante(self):
        self.inscrever(self.participante, self.atividade)
        self.inscrever(self.outro_participante, self.criar_atividade(
            "Atividade da Bia",
            self.inicio + timedelta(days=1),
        ))
        self.client.force_authenticate(user=self.participante)
        resposta = self.client.get(reverse("inscricao-list"))
        self.assertEqual(resposta.data["count"], 1)
        self.assertEqual(
            resposta.data["results"][0]["participante"]["id"],
            self.participante.pk,
        )

    def test_filtros_de_programacao_e_paginacao(self):
        outra = self.criar_atividade(
            "Oficina de pesquisa",
            self.inicio + timedelta(days=2),
            tipo=Atividade.Tipo.OFICINA,
        )
        self.assertEqual(
            self.client.get(
                reverse("atividade-list"),
                {"tipo": Atividade.Tipo.OFICINA},
            ).data["count"],
            1,
        )
        self.assertEqual(
            self.client.get(
                reverse("atividade-list"),
                {"data": timezone.localtime(self.inicio).date().isoformat()},
            ).data["count"],
            1,
        )
        self.assertEqual(
            self.client.get(
                reverse("atividade-list"),
                {"search": "pesquisa"},
            ).data["count"],
            2,
        )
        self.assertEqual(
            self.client.get(
                reverse("atividade-list"),
                {"com_vagas": "true"},
            ).data["count"],
            2,
        )
        self.assertNotEqual(
            timezone.localtime(outra.inicio).date(),
            timezone.localtime(self.inicio).date(),
        )

        for indice in range(10):
            self.criar_atividade(
                f"Atividade adicional {indice}",
                self.inicio + timedelta(days=indice + 3),
            )
        primeira_pagina = self.client.get(reverse("atividade-list"))
        segunda_pagina = self.client.get(
            reverse("atividade-list"),
            {"page": 2},
        )
        self.assertEqual(primeira_pagina.data["count"], 12)
        self.assertEqual(len(primeira_pagina.data["results"]), 10)
        self.assertEqual(len(segunda_pagina.data["results"]), 2)

    def test_status_nao_pode_ser_alterado_por_patch(self):
        inscricao = Inscricao.objects.create(
            participante=self.participante,
            atividade=self.atividade,
        )
        self.client.force_authenticate(user=self.participante)
        resposta = self.client.patch(
            reverse("inscricao-detail", args=[inscricao.pk]),
            {"status": Inscricao.Status.PRESENTE},
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        inscricao.refresh_from_db()
        self.assertEqual(inscricao.status, Inscricao.Status.INSCRITO)

    def test_presenca_so_pode_ser_registrada_depois_do_inicio(self):
        inscricao = Inscricao.objects.create(
            participante=self.participante,
            atividade=self.atividade,
        )
        self.client.force_authenticate(user=self.admin)
        resposta = self.client.post(
            reverse("inscricao-presenca", args=[inscricao.pk]),
            {"presente": True},
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        inscricao.refresh_from_db()
        self.assertEqual(inscricao.status, Inscricao.Status.INSCRITO)

    def test_nao_permite_inscricao_depois_do_inicio(self):
        atividade = self.criar_atividade(
            "Atividade iniciada", timezone.now() - timedelta(minutes=1)
        )
        resposta = self.inscrever(self.participante, atividade)
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("começou", str(resposta.data))
        self.assertFalse(atividade.inscricoes.exists())

    def test_nao_permite_cancelar_depois_do_inicio(self):
        atividade = self.criar_atividade(
            "Atividade em andamento", timezone.now() - timedelta(minutes=1)
        )
        inscricao = Inscricao.objects.create(
            participante=self.participante, atividade=atividade
        )
        self.client.force_authenticate(user=self.participante)
        resposta = self.client.post(
            reverse("inscricao-cancelar", args=[inscricao.pk]), format="json"
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        inscricao.refresh_from_db()
        self.assertEqual(inscricao.status, Inscricao.Status.INSCRITO)

    def test_avaliacao_exige_presenca_confirmada_e_nota_valida(self):
        atividade = self.criar_atividade(
            "Atividade sem presença", timezone.now() - timedelta(hours=2)
        )
        inscricao = Inscricao.objects.create(
            participante=self.participante, atividade=atividade
        )
        self.client.force_authenticate(user=self.participante)
        sem_presenca = self.client.post(
            reverse("inscricao-avaliar", args=[inscricao.pk]),
            {"nota": 5},
            format="json",
        )
        self.assertEqual(sem_presenca.status_code, status.HTTP_400_BAD_REQUEST)

        inscricao.status = Inscricao.Status.PRESENTE
        inscricao.save(update_fields=["status"])
        for nota in (0, 6):
            with self.subTest(nota=nota):
                resposta = self.client.post(
                    reverse("inscricao-avaliar", args=[inscricao.pk]),
                    {"nota": nota},
                    format="json",
                )
                self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_certificado_soma_apenas_atividades_com_presenca(self):
        presentes = [
            self.criar_atividade(
                "Palestra confirmada", timezone.now() - timedelta(hours=4),
                tipo=Atividade.Tipo.PALESTRA,
            ),
            self.criar_atividade(
                "Oficina confirmada", timezone.now() - timedelta(hours=3),
                tipo=Atividade.Tipo.OFICINA,
            ),
        ]
        ausente = self.criar_atividade(
            "Atividade sem presença", timezone.now() - timedelta(hours=2)
        )
        for atividade in presentes:
            Inscricao.objects.create(
                participante=self.participante,
                atividade=atividade,
                status=Inscricao.Status.PRESENTE,
            )
        Inscricao.objects.create(
            participante=self.participante,
            atividade=ausente,
            status=Inscricao.Status.AUSENTE,
        )
        self.client.force_authenticate(user=self.participante)
        resposta = self.client.get(reverse("inscricao-certificado"))
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {item["titulo"] for item in resposta.data["atividades"]},
            {atividade.titulo for atividade in presentes},
        )
        self.assertEqual(resposta.data["carga_horaria_total"], 2)

    def test_filtros_ordenacao_e_busca_de_inscricoes(self):
        segunda = self.criar_atividade(
            "Outra atividade", self.inicio + timedelta(days=1)
        )
        inscricao = self.inscrever(self.participante, self.atividade)
        self.assertEqual(inscricao.status_code, status.HTTP_201_CREATED)
        self.inscrever(self.outro_participante, segunda)

        self.client.force_authenticate(user=self.participante)
        filtrada = self.client.get(
            reverse("inscricao-list"),
            {"status": Inscricao.Status.INSCRITO, "atividade": self.atividade.pk,
             "ordering": "atividade__inicio"},
        )
        self.assertEqual(filtrada.data["count"], 1)
        self.assertEqual(
            filtrada.data["results"][0]["atividade_resumo"]["id"], self.atividade.pk
        )

        self.client.force_authenticate(user=self.admin)
        busca = self.client.get(
            reverse("inscricao-list"), {"search": self.outro_participante.first_name}
        )
        self.assertEqual(busca.data["count"], 1)
        self.assertEqual(
            busca.data["results"][0]["participante"]["id"], self.outro_participante.pk
        ) 
        
@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class CorrecoesAPITests(APITestCase):
    criar_atividade = EventosAPITests.criar_atividade
    inscrever = EventosAPITests.inscrever

    def setUp(self):
        EventosAPITests.setUp(self)
        self.admin.username = "administrador"
        self.admin.is_superuser = True
        self.admin.save(update_fields=["username", "is_superuser"])

    def test_api_atividades_crud_filtros_ordenacao_e_protecao_de_exclusao(self):
        outra = self.criar_atividade(
            "Oficina de pesquisa",
            self.inicio + timedelta(days=2),
            tipo=Atividade.Tipo.OFICINA,
        )
        self.client.force_authenticate(user=self.admin)
        dados = {
            "titulo": "Mesa de inovação",
            "descricao": "Debate acadêmico",
            "tipo": Atividade.Tipo.MESA_REDONDA,
            "palestrantes": [self.palestrante.pk],
            "local": "Sala 2",
            "inicio": (self.inicio + timedelta(days=1)).isoformat(),
            "fim": (self.inicio + timedelta(days=1, hours=2)).isoformat(),
            "vagas": 8,
        }
        criada = self.client.post(reverse("atividade-list"), dados, format="json")
        self.assertEqual(criada.status_code, status.HTTP_201_CREATED)
        atividade_id = criada.data["id"]

        detalhe = self.client.get(reverse("atividade-detail", args=[atividade_id]))
        self.assertEqual(detalhe.status_code, status.HTTP_200_OK)
        self.assertEqual(detalhe.data["palestrantes"][0]["nome"], self.palestrante.nome)
        self.assertEqual(detalhe.data["vagas_restantes"], 8)

        atualizada = self.client.patch(
            reverse("atividade-detail", args=[atividade_id]),
            {"titulo": "Mesa acadêmica", "vagas": 9},
            format="json",
        )
        self.assertEqual(atualizada.status_code, status.HTTP_200_OK)
        self.assertEqual(atualizada.data["titulo"], "Mesa acadêmica")
        self.assertEqual(atualizada.data["vagas"], 9)

        lista = self.client.get(reverse("atividade-list"), {"tipo": Atividade.Tipo.OFICINA})
        self.assertEqual(lista.data["count"], 1)
        ordenada = self.client.get(reverse("atividade-list"), {"ordering": "-inicio"})
        ids = [item["id"] for item in ordenada.data["results"]]
        self.assertEqual(ids, [outra.pk, atividade_id, self.atividade.pk])

        self.assertEqual(
            self.client.delete(reverse("atividade-detail", args=[atividade_id])).status_code,
            status.HTTP_204_NO_CONTENT,
        )
        Inscricao.objects.create(
            participante=self.participante,
            atividade=self.atividade,
        )
        protegida = self.client.delete(
            reverse("atividade-detail", args=[self.atividade.pk])
        )
        self.assertEqual(protegida.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(user=self.participante)
        proibida = self.client.patch(
            reverse("atividade-detail", args=[outra.pk]), {"titulo": "Sem permissão"}, format="json"
        )
        self.assertEqual(proibida.status_code, status.HTTP_403_FORBIDDEN)

    def test_api_palestrantes_crud_acesso_publico_e_upload_de_foto(self):
        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            self.assertEqual(
                self.client.get(reverse("palestrante-list")).status_code,
                status.HTTP_200_OK,
            )
            self.assertEqual(
                self.client.get(reverse("palestrante-detail", args=[self.palestrante.pk])).status_code,
                status.HTTP_200_OK,
            )
            sem_permissao = self.client.post(
                reverse("palestrante-list"), {"nome": "Não autorizado"}, format="json"
            )
            self.assertIn(sem_permissao.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

            self.client.force_authenticate(user=self.admin)
            conteudo_imagem = BytesIO()
            Image.new("RGB", (1, 1), color="red").save(conteudo_imagem, format="PNG")
            imagem = SimpleUploadedFile(
                "perfil.png", conteudo_imagem.getvalue(), content_type="image/png"
            )
            criada = self.client.post(
                reverse("palestrante-list"),
                {"nome": "João Silva", "instituicao": "IFRN", "foto": imagem},
                format="multipart",
            )
            self.assertEqual(criada.status_code, status.HTTP_201_CREATED, criada.data)
            palestrante_id = criada.data["id"]
            self.assertTrue(Palestrante.objects.get(pk=palestrante_id).foto.storage.exists(
                Palestrante.objects.get(pk=palestrante_id).foto.name
            ))

            conteudo_imagem = BytesIO()
            Image.new("RGB", (1, 1), color="blue").save(conteudo_imagem, format="PNG")
            atualizada = self.client.patch(
                reverse("palestrante-detail", args=[palestrante_id]),
                {
                    "minibio": "Pesquisador",
                    "foto": SimpleUploadedFile(
                        "nova-foto.png", conteudo_imagem.getvalue(), content_type="image/png"
                    ),
                },
                format="multipart",
            )
            self.assertEqual(atualizada.status_code, status.HTTP_200_OK)
            self.assertEqual(atualizada.data["minibio"], "Pesquisador")
            self.assertTrue(atualizada.data["foto"])
            self.assertEqual(
                self.client.delete(reverse("palestrante-detail", args=[palestrante_id])).status_code,
                status.HTTP_204_NO_CONTENT,
            )

    def test_cadastro_valida_senha_com_dados_do_usuario_e_usa_hash(self):
        dados = {
            "nome": "Claudio Exemplo",
            "email": "claudio@example.com",
            "senha": "Senha-forte-987654!",
        }
        resposta = self.client.post(reverse("cadastro"), dados, format="json")
        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        usuario = User.objects.get(email=dados["email"])
        self.assertTrue(usuario.check_password(dados["senha"]))
        self.assertNotEqual(usuario.password, dados["senha"])
        self.assertFalse(usuario.is_staff)
        self.assertEqual(
            self.client.post(reverse("cadastro"), dados, format="json").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        for senha in ["curta", "outro@example.com", "Claudio123", "123456789"]:
            with self.subTest(senha=senha):
                resposta = self.client.post(
                    reverse("cadastro"),
                    {"nome": "Claudio", "email": "outro@example.com", "senha": senha},
                    format="json",
                )
                self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn("senha", resposta.data)

    def test_login_email_administrador_inativo_renovacao_e_permissoes(self):
        for usuario in (self.participante, self.admin):
            with self.subTest(usuario=usuario.username):
                resposta = self.client.post(
                    reverse("login"),
                    {"username": usuario.email.upper(), "password": "Senha-segura-2026!"},
                    format="json",
                )
                self.assertEqual(resposta.status_code, status.HTTP_200_OK)
                renovacao = self.client.post(
                    reverse("renovar"), {"refresh": resposta.data["refresh"]}, format="json"
                )
                self.assertEqual(renovacao.status_code, status.HTTP_200_OK)
                self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {renovacao.data['access']}")
                perfil = self.client.get(reverse("eu"))
                self.assertEqual(perfil.data["is_staff"], usuario.is_staff)
                inscritos = self.client.get(
                    reverse("atividade-inscritos", args=[self.atividade.pk])
                )
                self.assertEqual(inscritos.status_code, 200 if usuario.is_staff else 403)
                self.client.credentials()

        for email, senha in [
            (self.admin.email, "senha-incorreta"),
            ("nao-existe@example.com", "Senha-segura-2026!"),
        ]:
            resposta = self.client.post(
                reverse("login"), {"username": email, "password": senha}, format="json"
            )
            self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)

        self.participante.is_active = False
        self.participante.save(update_fields=["is_active"])
        resposta = self.client.post(
            reverse("login"),
            {"username": self.participante.email, "password": "Senha-segura-2026!"},
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_inscricao_duplicada_nao_ocupa_outra_vaga(self):
        primeira = self.inscrever(self.participante, self.atividade)
        repetida = self.inscrever(self.participante, self.atividade)
        self.assertEqual(primeira.status_code, status.HTTP_201_CREATED)
        self.assertEqual(repetida.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.atividade.vagas_restantes, 1)
        self.assertEqual(self.atividade.inscricoes.count(), 1)

    def test_exclusao_de_palestrantes_e_remocao_do_unico_via_api(self):
        self.client.force_authenticate(user=self.admin)
        livre = Palestrante.objects.create(nome="Sem atividades")
        resposta = self.client.delete(reverse("palestrante-detail", args=[livre.pk]))
        self.assertEqual(resposta.status_code, status.HTTP_204_NO_CONTENT)

        resposta = self.client.delete(
            reverse("palestrante-detail", args=[self.palestrante.pk])
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Palestrante.objects.filter(pk=self.palestrante.pk).exists())
        self.assertEqual(self.atividade.palestrantes.count(), 1)
        resposta = self.client.patch(
            reverse("atividade-detail", args=[self.atividade.pk]),
            {"palestrantes": []},
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.atividade.palestrantes.count(), 1)

        outro = Palestrante.objects.create(nome="Segundo")
        self.atividade.palestrantes.add(outro)
        resposta = self.client.delete(
            reverse("palestrante-detail", args=[self.palestrante.pk])
        )
        self.assertEqual(resposta.status_code, status.HTTP_204_NO_CONTENT)
        self.assertTrue(self.atividade.palestrantes.filter(pk=outro.pk).exists())

    def test_admin_bloqueia_exclusao_individual_e_em_lote_de_palestrantes(self):
        outro = Palestrante.objects.create(nome="Segundo")
        self.atividade.palestrantes.add(outro)
        request = RequestFactory().get("/")
        request.user = self.admin
        painel = admin.site._registry[Palestrante]
        _, _, _, protegidos = painel.get_deleted_objects(
            Palestrante.objects.filter(pk__in=[self.palestrante.pk, outro.pk]),
            request,
        )
        self.assertTrue(protegidos)
        self.client.force_login(self.admin)
        resposta = self.client.post(
            reverse("admin:api_palestrante_changelist"),
            {
                "action": "delete_selected",
                "_selected_action": [self.palestrante.pk, outro.pk],
                "post": "yes",
            },
        )
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(self.atividade.palestrantes.count(), 2)
        resposta = self.client.post(
            reverse("admin:api_palestrante_delete", args=[self.palestrante.pk]),
            {"post": "yes"},
        )
        self.assertEqual(resposta.status_code, status.HTTP_302_FOUND)
        self.assertFalse(Palestrante.objects.filter(pk=self.palestrante.pk).exists())
        resposta = self.client.post(
            reverse("admin:api_palestrante_delete", args=[outro.pk]),
            {"post": "yes"},
        )
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertTrue(Palestrante.objects.filter(pk=outro.pk).exists())
        self.assertEqual(self.atividade.palestrantes.count(), 1)

    def test_admin_inscricoes_somente_consulta_e_vagas_nao_diminuem(self):
        inscricao = Inscricao.objects.create(
            participante=self.participante,
            atividade=self.atividade,
        )
        Inscricao.objects.create(
            participante=self.outro_participante,
            atividade=self.atividade,
        )
        self.client.force_login(self.admin)
        detalhe = reverse("admin:api_inscricao_change", args=[inscricao.pk])
        resposta = self.client.get(detalhe)
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        resposta = self.client.post(detalhe, {
            "participante": self.outro_participante.pk,
            "atividade": self.atividade.pk,
            "status": Inscricao.Status.PRESENTE,
            "nota": 5,
            "_save": "Salvar",
        })
        inscricao.refresh_from_db()
        self.assertEqual(inscricao.status, Inscricao.Status.INSCRITO)
        self.assertEqual(inscricao.participante_id, self.participante.pk)
        self.assertIsNone(inscricao.nota)
        painel = admin.site._registry[Inscricao]
        self.assertFalse(painel.has_add_permission(resposta.wsgi_request))
        self.assertFalse(painel.has_delete_permission(resposta.wsgi_request, inscricao))

        from .admin import AtividadeAdminForm

        dados = {
            "titulo": self.atividade.titulo,
            "tipo": self.atividade.tipo,
            "palestrantes": [self.palestrante.pk],
            "local": self.atividade.local,
            "inicio": self.atividade.inicio,
            "fim": self.atividade.fim,
            "vagas": 1,
        }
        formulario = AtividadeAdminForm(data=dados, instance=self.atividade)
        self.assertFalse(formulario.is_valid())
        self.assertIn("vagas", formulario.errors)
        self.assertIn("inscrições ativas", str(formulario.errors["vagas"]))
        self.client.force_authenticate(user=self.admin)
        resposta = self.client.patch(
            reverse("atividade-detail", args=[self.atividade.pk]),
            {"vagas": 1},
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)
        self.atividade.refresh_from_db()
        self.assertEqual(self.atividade.vagas, 2)

    def test_permissoes_de_acesso_e_transicoes(self):
        inscricao = Inscricao.objects.create(
            participante=self.outro_participante,
            atividade=self.atividade,
        )
        self.assertEqual(
            self.client.post(
                reverse("inscricao-list"), {"atividade": self.atividade.pk}, format="json"
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.client.force_authenticate(user=self.participante)
        self.assertEqual(
            self.client.get(
                reverse("inscricao-detail", args=[inscricao.pk])
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.post(reverse("palestrante-list"), {"nome": "Teste"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(reverse("palestrante-detail", args=[self.palestrante.pk])).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        for action in ("cancelar", "avaliar"):
            self.assertEqual(
                self.client.post(reverse(f"inscricao-{action}", args=[inscricao.pk]), {}, format="json").status_code,
                status.HTTP_404_NOT_FOUND,
            )
        self.assertEqual(
            self.client.post(
                reverse("inscricao-presenca", args=[inscricao.pk]),
                {"presente": True},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        propria = Inscricao.objects.create(
            participante=self.participante,
            atividade=self.atividade,
        )
        self.assertEqual(
            self.client.post(
                reverse("inscricao-avaliar", args=[propria.pk]), {"nota": 5}, format="json"
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class ConcorrenciaInscricaoTests(TransactionTestCase):
    def inscrever_simultaneamente(self, tentativas):
        barreira = Barrier(2, timeout=10)

        def inscrever(tentativa):
            usuario, atividade = tentativa
            close_old_connections()
            try:
                cliente = APIClient()
                cliente.force_authenticate(user=usuario)
                barreira.wait()
                return cliente.post(
                    reverse("inscricao-list"), {"atividade": atividade.pk}, format="json"
                ).status_code
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            respostas = list(executor.map(inscrever, tentativas))
        self.assertEqual(respostas.count(status.HTTP_201_CREATED), 1, respostas)
        outra_resposta = next(
            codigo for codigo in respostas if codigo != status.HTTP_201_CREATED
        )
        if "mode=memory" in str(connection.settings_dict["NAME"]):
            self.assertIn(outra_resposta, [400, 503])
        else:
            self.assertEqual(outra_resposta, status.HTTP_400_BAD_REQUEST)

    def test_duas_tentativas_para_ultima_vaga(self):
        inicio = timezone.now() + timedelta(days=1)
        atividade = Atividade.objects.create(
            titulo="Última vaga",
            tipo=Atividade.Tipo.PALESTRA,
            local="Sala",
            inicio=inicio,
            fim=inicio + timedelta(hours=1),
            vagas=1,
        )
        palestra = Palestrante.objects.create(nome="Palestrante")
        atividade.palestrantes.add(palestra)
        usuarios = [
            User.objects.create_user(username=f"user{i}", email=f"user{i}@example.com")
            for i in range(2)
        ]
        self.inscrever_simultaneamente([(usuario, atividade) for usuario in usuarios])
        self.assertEqual(
            Inscricao.objects.filter(
                atividade=atividade,
                status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE],
            ).count(),
            1,
        )

    def test_inscricoes_simultaneas_com_horarios_conflitantes(self):
        inicio = timezone.now() + timedelta(days=1)
        atividades = [
            Atividade.objects.create(
                titulo=f"Atividade {indice}",
                tipo=Atividade.Tipo.PALESTRA,
                local="Sala",
                inicio=inicio,
                fim=inicio + timedelta(hours=1),
                vagas=2,
            )
            for indice in range(2)
        ]
        usuario = User.objects.create_user(username="usuario", email="usuario@example.com")
        self.inscrever_simultaneamente([(usuario, atividade) for atividade in atividades])
        self.assertEqual(
            Inscricao.objects.filter(participante=usuario, status=Inscricao.Status.INSCRITO).count(),
            1,
        )
