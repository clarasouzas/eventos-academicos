import sqlite3

from django.contrib.auth import get_user_model
from django.db import IntegrityError, OperationalError, connection, transaction
from django.utils import timezone
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import mixins, status, viewsets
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


class CadastroView(CreateAPIView):
    serializer_class = CadastroSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]
    authentication_classes = []


class RenovarView(TokenRefreshView):
    permission_classes = [AllowAny]
    authentication_classes = []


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
        request=AlterarSenhaSerializer,
        responses={
            204: OpenApiResponse(description="Senha alterada."),
            400: OpenApiResponse(description="Senha atual incorreta ou nova senha inválida."),
        },
    )
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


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
        return Atividade.objects.prefetch_related("palestrantes")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        atividade = self.get_object()
        if atividade.inscricoes.exists():
            raise ValidationError(
                {"detail": "Não é possível excluir uma atividade com inscrições."}
            )
        return super().destroy(request, *args, **kwargs)

    @extend_schema(
        summary="Listar inscritos da atividade",
        responses={200: InscritoSerializer(many=True)},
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
        summary="Cancelar inscrição",
        request=None,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A inscrição não pode ser cancelada."),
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
        summary="Registrar presença",
        request=PresencaSerializer,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A atividade ainda não começou ou a inscrição não está ativa."),
        },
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
        summary="Avaliar atividade",
        request=AvaliacaoSerializer,
        responses={
            200: InscricaoSerializer,
            400: OpenApiResponse(description="A inscrição não pode ser avaliada."),
        },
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
        summary="Consultar certificado",
        request=None,
        responses={200: OpenApiResponse(description="Atividades com presença e carga horária total.")},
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
