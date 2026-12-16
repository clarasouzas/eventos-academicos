from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Count, F, Q


class User(AbstractUser):
    email = models.EmailField(unique=True)

    def __str__(self):
        return self.email


class Palestrante(models.Model):
    nome = models.CharField(max_length=100)
    minibio = models.TextField(blank=True)
    foto = models.ImageField(upload_to="palestrantes/", blank=True)
    instituicao = models.CharField(max_length=100, blank=True)

    class Meta:
        ordering = ["nome"]

    def __str__(self):
        return self.nome

    @staticmethod
    def atividades_sem_palestrantes(palestrante_ids):
        return (
            Atividade.objects.annotate(
                total_palestrantes=Count("palestrantes", distinct=True),
                palestrantes_excluidos=Count(
                    "palestrantes",
                    filter=Q(palestrantes__in=palestrante_ids),
                    distinct=True,
                ),
            )
            .filter(
                palestrantes_excluidos__gt=0,
                total_palestrantes=F("palestrantes_excluidos"),
            )
        )


class Atividade(models.Model):
    class Tipo(models.TextChoices):
        PALESTRA = "palestra", "Palestra"
        MINICURSO = "minicurso", "Minicurso"
        OFICINA = "oficina", "Oficina"
        MESA_REDONDA = "mesa_redonda", "Mesa-redonda"

    titulo = models.CharField(max_length=200)
    descricao = models.TextField(blank=True)
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    palestrantes = models.ManyToManyField(
        Palestrante,
        related_name="atividades",
    )
    local = models.CharField(max_length=100)
    inicio = models.DateTimeField()
    fim = models.DateTimeField()
    vagas = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    imagem = models.ImageField(upload_to="atividades/", blank=True)

    class Meta:
        ordering = ["inicio", "titulo"]

    def __str__(self):
        return self.titulo

    @property
    def carga_horaria(self):
        return (self.fim - self.inicio).total_seconds() / 3600

    @property
    def vagas_restantes(self):
        ocupadas = self.inscricoes.filter(
            status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE]
        ).count()
        return max(0, self.vagas - ocupadas)


class Inscricao(models.Model):
    class Status(models.TextChoices):
        INSCRITO = "inscrito", "Inscrito"
        PRESENTE = "presente", "Presente"
        AUSENTE = "ausente", "Ausente"
        CANCELADO = "cancelado", "Cancelado"

    participante = models.ForeignKey(
        "api.User",
        on_delete=models.CASCADE,
        related_name="inscricoes",
    )
    atividade = models.ForeignKey(
        Atividade,
        on_delete=models.PROTECT,
        related_name="inscricoes",
    )
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.INSCRITO,
    )
    criado_em = models.DateTimeField(auto_now_add=True)
    nota = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comentario = models.TextField(blank=True)

    class Meta:
        ordering = ["atividade__inicio"]
        constraints = [
            models.UniqueConstraint(
                fields=["participante", "atividade"],
                condition=models.Q(status__in=["inscrito", "presente"]),
                name="inscricao_ativa_unica_por_participante",
            ),
        ]

    def __str__(self):
        return f"{self.participante} - {self.atividade}"
