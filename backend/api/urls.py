from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AlterarSenhaView,
    AtividadeViewSet,
    CadastroView,
    EuView,
    InscricaoViewSet,
    LoginView,
    PalestranteViewSet,
    RenovarView,
)

router = DefaultRouter()
router.register("palestrantes", PalestranteViewSet)
router.register("atividades", AtividadeViewSet)
router.register("inscricoes", InscricaoViewSet)

urlpatterns = [
    path("auth/cadastro/", CadastroView.as_view(), name="cadastro"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/renovar/", RenovarView.as_view(), name="renovar"),
    path("auth/eu/", EuView.as_view(), name="eu"),
    path("auth/alterar-senha/", AlterarSenhaView.as_view(), name="alterar-senha"),
    path("", include(router.urls)),
]
