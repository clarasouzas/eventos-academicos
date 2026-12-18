from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Atividade, Inscricao, Palestrante

User = get_user_model()


class CadastroSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="first_name", max_length=150, help_text="Nome do participante.")
    senha = serializers.CharField(source="password", write_only=True, help_text="Senha validada pelas regras configuradas no Django.")

    class Meta:
        model = User
        fields = ["id", "nome", "email", "senha"]
        read_only_fields = ["id"]

    def validate_email(self, email):
        email = email.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("Este e-mail já está cadastrado.")
        return email

    def validate(self, attrs):
        usuario = User(
            username=attrs["email"],
            email=attrs["email"],
            first_name=attrs["first_name"],
        )
        try:
            validate_password(attrs["password"], usuario)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"senha": exc.messages}) from exc
        return attrs

    def create(self, validated_data):
        senha = validated_data.pop("password")
        email = validated_data["email"]
        return User.objects.create_user(
            username=email,
            email=email,
            password=senha,
            first_name=validated_data["first_name"],
            is_staff=False,
            is_superuser=False,
        )


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        email = attrs[self.username_field].strip()
        usuarios = User.objects.filter(email__iexact=email).values_list(
            "username", flat=True
        )[:2]
        usernames = list(usuarios)
        if len(usernames) != 1:
            User().set_password(attrs["password"])
            raise AuthenticationFailed(
                self.error_messages["no_active_account"], "no_active_account"
            )
        attrs[self.username_field] = usernames[0]
        return super().validate(attrs)


class UsuarioSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="first_name", max_length=150, required=False)

    class Meta:
        model = User
        fields = ["id", "nome", "email", "is_staff"]
        read_only_fields = ["id", "email", "is_staff"]


class AlterarSenhaSerializer(serializers.Serializer):
    senha_atual = serializers.CharField(write_only=True)
    nova_senha = serializers.CharField(write_only=True)

    def validate_senha_atual(self, senha):
        if not self.context["request"].user.check_password(senha):
            raise serializers.ValidationError("Senha atual incorreta.")
        return senha

    def validate_nova_senha(self, senha):
        validate_password(senha, self.context["request"].user)
        return senha

    def save(self):
        usuario = self.context["request"].user
        usuario.set_password(self.validated_data["nova_senha"])
        usuario.save(update_fields=["password"])
        return usuario


class AtividadeResumoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Atividade
        fields = ["id", "titulo", "tipo", "local", "inicio", "fim"]


class PalestranteSerializer(serializers.ModelSerializer):
    atividades = serializers.SerializerMethodField()

    class Meta:
        model = Palestrante
        fields = ["id", "nome", "minibio", "foto", "instituicao", "atividades"]

    @extend_schema_field(AtividadeResumoSerializer(many=True))
    def get_atividades(self, palestrante):
        return AtividadeResumoSerializer(
            palestrante.atividades.all(),
            many=True,
            context=self.context,
        ).data


class AtividadeSerializer(serializers.ModelSerializer):
    palestrantes = PalestranteSerializer(many=True, read_only=True)
    carga_horaria = serializers.FloatField(read_only=True, help_text="Duração entre início e fim, em horas.")
    vagas_restantes = serializers.IntegerField(read_only=True, help_text="Vagas menos inscrições com status inscrito ou presente.")

    class Meta:
        model = Atividade
        fields = [
            "id",
            "titulo",
            "descricao",
            "tipo",
            "palestrantes",
            "local",
            "inicio",
            "fim",
            "vagas",
            "imagem",
            "carga_horaria",
            "vagas_restantes",
        ]


class AtividadeGerenciarSerializer(serializers.ModelSerializer):
    palestrantes = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Palestrante.objects.all(),
        allow_empty=False,
        help_text="IDs dos palestrantes. Informe ao menos um.",
    )

    class Meta:
        model = Atividade
        fields = [
            "id",
            "titulo",
            "descricao",
            "tipo",
            "palestrantes",
            "local",
            "inicio",
            "fim",
            "vagas",
            "imagem",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        inicio = attrs.get("inicio", getattr(self.instance, "inicio", None))
        fim = attrs.get("fim", getattr(self.instance, "fim", None))
        if inicio and fim and fim <= inicio:
            raise serializers.ValidationError(
                {"fim": "O término deve ser depois do início."}
            )

        vagas = attrs.get("vagas", getattr(self.instance, "vagas", None))
        if self.instance and vagas is not None:
            ocupadas = self.instance.inscricoes.filter(
                status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE]
            ).count()
            if vagas < ocupadas:
                raise serializers.ValidationError(
                    {"vagas": "Não pode ser menor que o número de inscrições ativas."}
                )
        return attrs


class ParticipanteResumoSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="first_name", read_only=True)

    class Meta:
        model = User
        fields = ["id", "nome", "email"]


class InscricaoSerializer(serializers.ModelSerializer):
    atividade = serializers.PrimaryKeyRelatedField(
        queryset=Atividade.objects.all(),
        write_only=True,
        help_text="ID da atividade na qual o participante deseja se inscrever.",
    )
    atividade_resumo = AtividadeResumoSerializer(source="atividade", read_only=True)
    participante = ParticipanteResumoSerializer(read_only=True)

    class Meta:
        model = Inscricao
        fields = [
            "id",
            "participante",
            "atividade",
            "atividade_resumo",
            "status",
            "criado_em",
            "nota",
            "comentario",
        ]
        read_only_fields = [
            "id",
            "participante",
            "status",
            "criado_em",
            "nota",
            "comentario",
        ]

    def validate_atividade(self, atividade):
        if atividade.inicio <= timezone.now():
            raise serializers.ValidationError(
                "Não é possível se inscrever em uma atividade que já começou."
            )
        return atividade


class InscritoSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source="participante.first_name", read_only=True)
    email = serializers.EmailField(source="participante.email", read_only=True)

    class Meta:
        model = Inscricao
        fields = ["id", "nome", "email", "status", "criado_em"]


class AvaliacaoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Inscricao
        fields = ["nota", "comentario"]
        extra_kwargs = {
            "nota": {"required": True, "allow_null": False},
            "comentario": {"required": False, "allow_blank": True},
        }

    def validate(self, attrs):
        if self.instance.nota is not None:
            raise serializers.ValidationError("Esta inscrição já foi avaliada.")
        return attrs


class PresencaSerializer(serializers.Serializer):
    presente = serializers.BooleanField(help_text="true para presente; false para ausente.")
