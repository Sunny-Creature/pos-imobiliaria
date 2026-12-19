from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (AlterarSenhaView, BairroViewSet, CadastroView, FotoViewSet, ImovelViewSet, PerfilView, VisitaViewSet)

router = DefaultRouter()
router.register('bairros', BairroViewSet, basename='bairro')
router.register('imoveis', ImovelViewSet, basename='imovel')
router.register('fotos', FotoViewSet, basename='foto')
router.register('visitas', VisitaViewSet, basename='visita')

urlpatterns = [
    path('auth/cadastro/', CadastroView.as_view()),
    path('auth/login/', TokenObtainPairView.as_view()),
    path('auth/renovar/', TokenRefreshView.as_view()),
    path('auth/eu/', PerfilView.as_view()),
    path('auth/alterar-senha/', AlterarSenhaView.as_view()),
] + router.urls