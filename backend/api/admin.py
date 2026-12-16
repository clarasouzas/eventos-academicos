from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.db import transaction

from .models import Atividade, Inscricao, Palestrante, User


@admin.register(User)
class UsuarioAdmin(UserAdmin):
    list_display = ["username", "email", "first_name", "is_staff"]
    search_fields = ["username", "email", "first_name"]


@admin.register(Palestrante)
class PalestranteAdmin(admin.ModelAdmin):
    list_display = ["nome", "instituicao"]
    search_fields = ["nome", "instituicao"]

    @transaction.atomic
    def response_action(self, request, queryset):
        return super().response_action(request, queryset)

    def get_deleted_objects(self, objs, request):
        resultado = super().get_deleted_objects(objs, request)
        excluidos, contagem, permissoes, protegidos = resultado
        ids = [obj.pk for obj in objs]
        for atividade in Palestrante.atividades_sem_palestrantes(ids):
            protegidos.append(
                f"A atividade '{atividade.titulo}' ficaria sem palestrantes."
            )
        return excluidos, contagem, permissoes, protegidos


class InscricaoInline(admin.TabularInline):
    model = Inscricao
    extra = 0
    can_delete = False
    readonly_fields = ["participante", "status", "criado_em", "nota", "comentario"]

    def has_add_permission(self, request, obj=None):
        return False


class AtividadeAdminForm(forms.ModelForm):
    class Meta:
        model = Atividade
        fields = "__all__"

    def clean_vagas(self):
        vagas = self.cleaned_data["vagas"]
        if self.instance.pk:
            ocupadas = self.instance.inscricoes.filter(
                status__in=[Inscricao.Status.INSCRITO, Inscricao.Status.PRESENTE]
            ).count()
            if vagas < ocupadas:
                raise forms.ValidationError(
                    "Não pode ser menor que o número de inscrições ativas."
                )
        return vagas


@admin.register(Atividade)
class AtividadeAdmin(admin.ModelAdmin):
    form = AtividadeAdminForm
    list_display = ["titulo", "tipo", "inicio", "local", "vagas"]
    list_filter = ["tipo", "inicio"]
    search_fields = ["titulo", "local"]
    inlines = [InscricaoInline]


@admin.register(Inscricao)
class InscricaoAdmin(admin.ModelAdmin):
    list_display = ["participante", "atividade", "status", "nota"]
    list_filter = ["status"]
    search_fields = ["participante__email", "participante__first_name", "atividade__titulo"]
    readonly_fields = [
        "participante", "atividade", "status", "criado_em", "nota", "comentario"
    ]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
