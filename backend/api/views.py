import sqlite3

from django.contrib.auth import get_user_model
from django.db import IntegrityError, OperationalError, connection, transaction
from django.utils import timezone
from drf_spectacular.utils import (
    OpenApiExample,
    OpenApiResponse,
    extend_schema,
    extend_schema_view,
    inline_serializer,
)
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.generics import CreateAPIView, GenericAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .filters import AtividadeFilter, InscricaoFilter
from .models import Atividade, Inscricao, Palestrante
from .permissions import (
    ParticipanteAutenticado,
    SomenteAdmin,
    SomenteAdminEscreve,
)
from .serializers import (
    AlterarSenhaSerializer,
    AtividadeGerenciarSerializer,
    AtividadeSerializer,
    AvaliacaoSerializer,
    CadastroSerializer,
    InscritoSerializer,
    InscricaoSerializer,
    LoginSerializer,
    PalestranteSerializer,
    PresencaSerializer,
    UsuarioSerializer,
)

User = get_user_model()


class BancoOcupado(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "O banco está ocupado. Tente novamente."
    default_code = "banco_ocupado"


@extend_schema_view(
    post=extend_schema(
        tags=["Autenticação"],
        summary="Cadastrar participante",
        description="Cria um participante. O e-mail deve ser único e a senha passa pelos validadores configurados do Django.",
        responses={201: CadastroSerializer, 400: OpenApiResponse(description="E-mail ou senha inválidos.")},
        examples=[
            OpenApiExample(
                "Cadastro",
                value={"nome": "Ana", "email": "ana@example.com", "senha": "Senha-exemplo-2026!"},
                request_only=True,
            ),
        ],
    ),
)
class CadastroView(CreateAPIView):
    serializer_class = CadastroSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


@extend_schema_view(
    post=extend_schema(
        tags=["Autenticação"],
        summary="Obter tokens JWT",
        description="Informe o e-mail no campo `username` e a senha em `password`. Funciona também para administradores ativos.",
        responses={
            200: inline_serializer(name="TokensLogin", fields={
                "access": serializers.CharField(),
                "refresh": serializers.CharField(),
            }),
            400: OpenApiResponse(description="E-mail ou senha não informados."),
            401: OpenApiResponse(description="Credenciais inválidas ou usuário inativo."),
        },
        examples=[
            OpenApiExample("Login", value={"username": "ana@example.com", "password": "Senha-exemplo-2026!"}, request_only=True),
            OpenApiExample("Tokens", value={"access": "<token de acesso>", "refresh": "<token de renovação>"}, response_only=True, status_codes=["200"]),
        ],
    ),
)
class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


@extend_schema_view(
    post=extend_schema(
        tags=["Autenticação"],
        summary="Renovar token de acesso",
        description="Recebe o token de renovação e retorna um novo token de acesso.",
        responses={
            200: inline_serializer(name="TokenAcesso", fields={"access": serializers.CharField()}),
            400: OpenApiResponse(description="Token de renovação não informado."),
            401: OpenApiResponse(description="Token de renovação inválido ou expirado."),
        },
        examples=[
            OpenApiExample("Renovação", value={"refresh": "<token de renovação>"}, request_only=True),
            OpenApiExample("Acesso renovado", value={"access": "<novo token de acesso>"}, response_only=True, status_codes=["200"]),
        ],
    ),
)
class RenovarView(TokenRefreshView):
    permission_classes = [AllowAny]
    authentication_classes = []


@extend_schema_view(
    get=extend_schema(
        tags=["Usuários"], summary="Consultar meu perfil",
        description="Retorna id, nome, e-mail e indicador `is_staff` do usuário autenticado.",
        responses={
            200: UsuarioSerializer,
            401: OpenApiResponse(
                response={"type": "object", "properties": {"detail": {"type": "string"}}},
                description="Autenticação necessária.",
                examples=[OpenApiExample("Sem credenciais", value={"detail": "As credenciais de autenticação não foram fornecidas."})],
            ),
        },
    ),
    patch=extend_schema(
        tags=["Usuários"], summary="Atualizar meu perfil",
        description="Atualiza o nome do usuário autenticado. E-mail e `is_staff` são somente leitura.",
        responses={200: UsuarioSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária.")},
        examples=[OpenApiExample("Nome", value={"nome": "Ana Silva"}, request_only=True)],
    ),
)
class EuView(RetrieveUpdateAPIView):
    serializer_class = UsuarioSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


class AlterarSenhaView(GenericAPIView):
    serializer_class = AlterarSenhaSerializer
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Usuários"],
        summary="Alterar minha senha",
        description="Exige autenticação e a senha atual; a nova senha passa pelos validadores configurados.",
        request=AlterarSenhaSerializer,
        responses={
            204: OpenApiResponse(description="Senha alterada."),
            400: OpenApiResponse(description="Senha atual incorreta ou nova senha inválida."),
            401: OpenApiResponse(description="Autenticação necessária."),
        },
    )
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    list=extend_schema(
        tags=["Palestrantes"], summary="Listar palestrantes",
        description="Consulta pública paginada. Aceita busca por nome ou instituição e ordenação por nome.",
        auth=[{"jwtAuth": []}, {}],
    ),
    retrieve=extend_schema(
        tags=["Palestrantes"], summary="Consultar palestrante",
        description="Consulta pública dos dados do palestrante e de suas atividades.",
        auth=[{"jwtAuth": []}, {}],
        responses={200: PalestranteSerializer, 404: OpenApiResponse(description="Palestrante não encontrado.")},
    ),
    create=extend_schema(
        tags=["Palestrantes"], summary="Cadastrar palestrante",
        description="Administrador. Para enviar foto, utilize multipart/form-data.",
        responses={201: PalestranteSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador.")},
    ),
    update=extend_schema(
        tags=["Palestrantes"], summary="Substituir dados de palestrante",
        description="Administrador. Envie os dados completos; a foto pode ser enviada por multipart/form-data.",
        responses={200: PalestranteSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Palestrante não encontrado.")},
    ),
    partial_update=extend_schema(
        tags=["Palestrantes"], summary="Atualizar palestrante",
        description="Administrador. Envie somente os campos a alterar; a foto pode ser enviada por multipart/form-data.",
        responses={200: PalestranteSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Palestrante não encontrado.")},
    ),
    destroy=extend_schema(
        tags=["Palestrantes"], summary="Excluir palestrante",
        description="Administrador. Não é possível excluir o único palestrante de uma atividade.",
        responses={204: OpenApiResponse(description="Palestrante excluído."), 400: OpenApiResponse(description="A exclusão deixaria uma atividade sem palestrante."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Palestrante não encontrado.")},
    ),
)
class PalestranteViewSet(viewsets.ModelViewSet):
    queryset = Palestrante.objects.all()
    serializer_class = PalestranteSerializer
    permission_classes = [SomenteAdminEscreve]
    search_fields = ["nome", "instituicao"]
    ordering_fields = ["nome"]
    ordering = ["nome"]

    def get_queryset(self):
        return Palestrante.objects.prefetch_related("atividades")

    def destroy(self, request, *args, **kwargs):
        with transaction.atomic():
            palestrante = self.get_object()
            atividade = Palestrante.atividades_sem_palestrantes(
                [palestrante.pk]
            ).first()
            if atividade:
                raise ValidationError(
                    {"detail": f"Não é possível excluir o único palestrante da atividade '{atividade.titulo}'."}
                )
            return super().destroy(request, *args, **kwargs)


@extend_schema_view(
    list=extend_schema(
        tags=["Atividades"], summary="Listar atividades",
        description="Consulta pública paginada. Filtre por tipo, data, palestrante ou vagas; use `search` para título ou nome do palestrante e `ordering` para início ou título.",
        auth=[{"jwtAuth": []}, {}],
    ),
    retrieve=extend_schema(
        tags=["Atividades"], summary="Consultar atividade",
        description="Consulta pública com palestrantes, carga horária em horas e vagas restantes. Vagas ocupadas incluem inscrições com status `inscrito` ou `presente`.",
        auth=[{"jwtAuth": []}, {}],
        responses={200: AtividadeSerializer, 404: OpenApiResponse(description="Atividade não encontrada.")},
    ),
    create=extend_schema(
        tags=["Atividades"], summary="Cadastrar atividade",
        description="Administrador. Informe ao menos um ID de palestrante, fim posterior ao início e vagas de no mínimo 1. Para enviar imagem, use multipart/form-data.",
        responses={201: AtividadeGerenciarSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador.")},
        examples=[OpenApiExample("Atividade", value={
            "titulo": "Oficina de pesquisa", "tipo": "oficina", "palestrantes": [1],
            "local": "Sala 1", "inicio": "2030-10-10T09:00:00-03:00",
            "fim": "2030-10-10T11:00:00-03:00", "vagas": 30,
        }, request_only=True, media_type="application/json")],
    ),
    update=extend_schema(
        tags=["Atividades"], summary="Substituir dados de atividade",
        description="Administrador. Envie os dados completos. As vagas não podem ser inferiores às inscrições ocupadas; palestrantes são IDs.",
        responses={200: AtividadeGerenciarSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Atividade não encontrada.")},
    ),
    partial_update=extend_schema(
        tags=["Atividades"], summary="Atualizar atividade",
        description="Administrador. Envie os campos a alterar. As vagas não podem ser inferiores às inscrições ocupadas; palestrantes são IDs.",
        responses={200: AtividadeGerenciarSerializer, 400: OpenApiResponse(description="Dados inválidos."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Atividade não encontrada.")},
    ),
    destroy=extend_schema(
        tags=["Atividades"], summary="Excluir atividade",
        description="Administrador. Uma atividade com inscrições, inclusive canceladas, não pode ser excluída.",
        responses={204: OpenApiResponse(description="Atividade excluída."), 400: OpenApiResponse(description="A atividade possui inscrições."), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Atividade não encontrada.")},
    ),
)
class AtividadeViewSet(viewsets.ModelViewSet):
    queryset = Atividade.objects.all()
    permission_classes = [SomenteAdminEscreve]
    filterset_class = AtividadeFilter
    search_fields = ["titulo", "palestrantes__nome"]
    ordering_fields = ["inicio", "titulo"]
    ordering = ["inicio"]

    def get_serializer_class(self):
        if self.action in ["create", "update", "partial_update"]:
            return AtividadeGerenciarSerializer
        return AtividadeSerializer

    def get_queryset(self):
        return Atividade.objects.prefetch_related("palestrantes").distinct()

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        atividade = self.get_object()
        Atividade.objects.select_for_update().get(pk=atividade.pk)
        return super().update(request, *args, **kwargs)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        atividade = self.get_object()
        Atividade.objects.select_for_update().get(pk=atividade.pk)
        if atividade.inscricoes.exists():
            raise ValidationError(
                {"detail": "Não é possível excluir uma atividade com inscrições."}
            )
        return super().destroy(request, *args, **kwargs)

    @extend_schema(
        tags=["Atividades"],
        summary="Listar inscritos da atividade",
        description="Administrador. Retorna lista paginada com nome, e-mail e status dos inscritos.",
        filters=False,
        responses={200: InscritoSerializer(many=True), 401: OpenApiResponse(description="Autenticação necessária."), 403: OpenApiResponse(description="Exclusivo de administrador."), 404: OpenApiResponse(description="Atividade não encontrada.")},
    )
    @action(
        detail=True,
        methods=["get"],
        permission_classes=[SomenteAdmin],
    )
    def inscritos(self, request, pk=None):
        inscricoes = Inscricao.objects.filter(atividade=self.get_object()).select_related(
            "participante"
        )
        pagina = self.paginate_queryset(inscricoes)
        serializer = InscritoSerializer(pagina or inscricoes, many=True)
        if pagina is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)


@extend_schema_view(
    list=extend_schema(
        tags=["Inscrições"], summary="Listar inscrições",
        description="Usuário autenticado: participante vê as próprias inscrições; administrador vê todas. Aceita filtros por status e atividade, busca por nome do participante e ordenação por `atividade__inicio`.",
        responses={200: InscricaoSerializer(many=True), 401: OpenApiResponse(description="Autenticação necessária.")},
    ),
    retrieve=extend_schema(
        tags=["Inscrições"], summary="Consultar inscrição",
        description="Participante acessa apenas as próprias inscrições; administrador pode consultar todas.",
        responses={200: InscricaoSerializer, 401: OpenApiResponse(description="Autenticação necessária."), 404: OpenApiResponse(description="Inscrição não encontrada ou não visível.")},
    ),
    create=extend_schema(
        tags=["Inscrições"], summary="Inscrever-se em atividade",
        description="Exclusivo de participante. A atividade deve ter vaga e ainda não ter começado; não pode haver inscrição ativa duplicada ou conflito com outra inscrição inscrita/presente.",
        responses={
            201: InscricaoSerializer,
            400: OpenApiResponse(
                response={"type": "object", "properties": {"atividade": {"type": "array", "items": {"type": "string"}}}},
                description="Atividade inválida, sem vagas, duplicada, iniciada ou com conflito de horário.",
                examples=[OpenApiExample("Conflito de horário", value={"atividade": ["Conflito de horário com a atividade 'Oficina de pesquisa'."]})],
            ),
            401: OpenApiResponse(description="Autenticação necessária."),
            403: OpenApiResponse(description="Exclusivo de participante."),
            503: OpenApiResponse(description="Banco temporariamente ocupado; tente novamente."),
        },
        examples=[
            OpenApiExample("Inscrição", value={"atividade": 1}, request_only=True),
        ],
    ),
)
class InscricaoViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Inscricao.objects.all()
    serializer_class = InscricaoSerializer
    permission_classes = [IsAuthenticated]
    filterset_class = InscricaoFilter
    search_fields = ["participante__first_name"]
    ordering_fields = ["atividade__inicio"]
    ordering = ["atividade__inicio"]

    def get_queryset(self):
        inscricoes = Inscricao.objects.select_related(
            "participante", "atividade"
        ).prefetch_related("atividade__palestrantes")
        if not self.request.user.is_staff:
            inscricoes = inscricoes.filter(participante=self.request.user)
        return inscricoes

    def get_permissions(self):
        if self.action in ["create", "avaliar", "certificado"]:
            return [ParticipanteAutenticado()]
        if self.action == "presenca":
            return [SomenteAdmin()]
        return super().get_permissions()

    def create(self, request, *args, **kwargs):
        try:
            with transaction.atomic():
                return super().create(request, *args, **kwargs)
        except IntegrityError:
            ativa = Inscricao.objects.filter(
                participante=request.user,
                atividade_id=request.data.get("atividade"),
                status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE],
            ).exists()
            if ativa:
                raise ValidationError(
                    {"atividade": "Você já possui uma inscrição ativa nesta atividade."}
                )
            raise
        except OperationalError as exc:
            causa = exc.__cause__
            codigo = getattr(causa, "sqlite_errorcode", None)
            if (
                connection.vendor == "sqlite"
                and codigo is not None
                and codigo & 0xFF in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED)
            ):
                raise BancoOcupado() from exc
            raise

    def perform_create(self, serializer):
        participante = User.objects.select_for_update().get(pk=self.request.user.pk)
        atividade_id = serializer.validated_data["atividade"].pk
        atividade = Atividade.objects.select_for_update().get(pk=atividade_id)
        agora = timezone.now()
        if atividade.inicio <= agora:
            raise ValidationError(
                {"atividade": "Não é possível se inscrever em uma atividade que já começou."}
            )
        if Inscricao.objects.filter(
            participante=participante,
            atividade=atividade,
            status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE],
        ).exists():
            raise ValidationError(
                {"atividade": "Você já possui uma inscrição ativa nesta atividade."}
            )
        if atividade.vagas_restantes < 1:
            raise ValidationError({"atividade": "Não há vagas disponíveis."})

        conflito = (
            Inscricao.objects.filter(
                participante=participante,
                status__in=[
                    Inscricao.Status.INSCRITO,
                    Inscricao.Status.PRESENTE,
                ],
                atividade__inicio__lt=atividade.fim,
                atividade__fim__gt=atividade.inicio,
            )
            .select_related("atividade")
            .first()
        )
        if conflito:
            raise ValidationError(
                {
                    "atividade": (
                        f"Conflito de horário com a atividade "
                        f"'{conflito.atividade.titulo}'."
                    )
                }
            )

        serializer.save(
            participante=participante,
            atividade=atividade,
            status=Inscricao.Status.INSCRITO,
        )

    @extend_schema(
        tags=["Inscrições"],
        summary="Cancelar inscrição",
        description="Participante dono ou administrador. Somente inscrições com status `inscrito` podem ser canceladas, antes do início da atividade.",
        request=None,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A inscrição não pode ser cancelada."),
            401: OpenApiResponse(description="Autenticação necessária."),
            404: OpenApiResponse(description="Inscrição não encontrada ou não visível."),
        },
    )
    @action(detail=True, methods=["post"])
    @transaction.atomic
    def cancelar(self, request, pk=None):
        inscricao = self.get_object()
        if inscricao.status != Inscricao.Status.INSCRITO:
            raise ValidationError({"detail": "Somente inscrições ativas podem ser canceladas."})
        if timezone.now() >= inscricao.atividade.inicio:
            raise ValidationError(
                {"detail": "A inscrição só pode ser cancelada antes do início da atividade."}
            )
        inscricao.status = Inscricao.Status.CANCELADO
        inscricao.save(update_fields=["status"])
        return Response(self.get_serializer(inscricao).data)

    @extend_schema(
        tags=["Inscrições"],
        summary="Registrar presença",
        description="Administrador. Após o início, envie `presente: true` ou `false` para uma inscrição com status `inscrito`.",
        request=PresencaSerializer,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A atividade ainda não começou ou a inscrição não está ativa."),
            401: OpenApiResponse(description="Autenticação necessária."),
            403: OpenApiResponse(description="Exclusivo de administrador."),
            404: OpenApiResponse(description="Inscrição não encontrada."),
        },
        examples=[OpenApiExample("Presença", value={"presente": True}, request_only=True)],
    )
    @action(detail=True, methods=["post"], permission_classes=[SomenteAdmin])
    @transaction.atomic
    def presenca(self, request, pk=None):
        inscricao = self.get_object()
        if timezone.now() < inscricao.atividade.inicio:
            raise ValidationError({"detail": "A atividade ainda não começou."})
        if inscricao.status != Inscricao.Status.INSCRITO:
            raise ValidationError(
                {"detail": "A presença só pode ser registrada para inscrições ativas."}
            )
        serializer = PresencaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inscricao.status = (
            Inscricao.Status.PRESENTE
            if serializer.validated_data["presente"]
            else Inscricao.Status.AUSENTE
        )
        inscricao.save(update_fields=["status"])
        return Response(self.get_serializer(inscricao).data)

    @extend_schema(
        tags=["Inscrições"],
        summary="Avaliar atividade",
        description="Somente o participante dono, com status `presente` e ainda sem avaliação. Nota de 1 a 5; comentário opcional.",
        request=AvaliacaoSerializer,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A inscrição não pode ser avaliada."),
            401: OpenApiResponse(description="Autenticação necessária."),
            403: OpenApiResponse(description="Exclusivo de participante."),
            404: OpenApiResponse(description="Inscrição não encontrada ou não visível."),
        },
        examples=[OpenApiExample("Avaliação", value={"nota": 5, "comentario": "Ótima atividade."}, request_only=True)],
    )
    @action(
        detail=True,
        methods=["post"],
        permission_classes=[ParticipanteAutenticado],
    )
    @transaction.atomic
    def avaliar(self, request, pk=None):
        inscricao = self.get_object()
        if inscricao.participante_id != request.user.id:
            self.permission_denied(request)
        if inscricao.status != Inscricao.Status.PRESENTE:
            raise ValidationError(
                {"detail": "Somente participantes presentes podem avaliar a atividade."}
            )
        serializer = AvaliacaoSerializer(inscricao, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self.get_serializer(inscricao).data)

    @extend_schema(
        tags=["Certificados"],
        summary="Consultar certificado",
        description="Exclusivo de participante. Retorna suas atividades com status `presente` e a soma das cargas horárias em horas. Pode retornar uma lista vazia.",
        request=None,
        responses={
            200: inline_serializer(name="Certificado", fields={
                "participante": serializers.CharField(),
                "atividades": inline_serializer(name="AtividadeCertificado", many=True, fields={
                    "titulo": serializers.CharField(),
                    "tipo": serializers.CharField(),
                    "local": serializers.CharField(),
                    "inicio": serializers.DateTimeField(),
                    "fim": serializers.DateTimeField(),
                    "carga_horaria": serializers.FloatField(),
                }),
                "carga_horaria_total": serializers.FloatField(),
            }),
            401: OpenApiResponse(description="Autenticação necessária."),
            403: OpenApiResponse(description="Exclusivo de participante."),
        },
        examples=[OpenApiExample(
            "Certificado", value={
                "participante": "Ana Silva",
                "atividades": [{"titulo": "Oficina de pesquisa", "tipo": "oficina", "local": "Sala 1", "inicio": "2030-10-10T09:00:00-03:00", "fim": "2030-10-10T11:00:00-03:00", "carga_horaria": 2.0}],
                "carga_horaria_total": 2.0,
            }, response_only=True, status_codes=["200"],
        )],
    )
    @action(
        detail=False,
        methods=["get"],
        permission_classes=[ParticipanteAutenticado],
    )
    def certificado(self, request):
        inscricoes = (
            Inscricao.objects.filter(
                participante=request.user,
                status=Inscricao.Status.PRESENTE,
            )
            .select_related("atividade")
            .order_by("atividade__inicio")
        )
        atividades = [
            {
                "titulo": inscricao.atividade.titulo,
                "tipo": inscricao.atividade.tipo,
                "local": inscricao.atividade.local,
                "inicio": inscricao.atividade.inicio,
                "fim": inscricao.atividade.fim,
                "carga_horaria": inscricao.atividade.carga_horaria,
            }
            for inscricao in inscricoes
        ]
        return Response(
            {
                "participante": request.user.get_full_name() or request.user.email,
                "atividades": atividades,
                "carga_horaria_total": round(
                    sum(item["carga_horaria"] for item in atividades),
                    2,
                ),
            }
        )
