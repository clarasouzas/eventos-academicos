import django_filters
from django.db.models import Count, F, Q
from django_filters.rest_framework import FilterSet

from .models import Atividade, Inscricao


class AtividadeFilter(FilterSet):
    data = django_filters.DateFilter(field_name="inicio", lookup_expr="date")
    palestrante = django_filters.NumberFilter(field_name="palestrantes__id")
    com_vagas = django_filters.BooleanFilter(method="filtrar_com_vagas")

    class Meta:
        model = Atividade
        fields = ["tipo", "data", "palestrante", "com_vagas"]

    def filtrar_com_vagas(self, queryset, name, value):
        if value:
            return queryset.annotate(
                inscricoes_ativas=Count(
                    "inscricoes",
                    filter=Q(inscricoes__status__in=["inscrito", "presente"]),
                )
            ).filter(inscricoes_ativas__lt=F("vagas"))
        return queryset


class InscricaoFilter(FilterSet):
    class Meta:
        model = Inscricao
        fields = ["status", "atividade"]
