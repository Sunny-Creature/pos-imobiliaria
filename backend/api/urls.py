from rest_framework.routers import DefaultRouter
from .views import BairroViewSet, ImovelViewSet, FotoViewSet, VisitaViewSet, FavoritoViewSet

router = DefaultRouter()

router.register(
    r'bairros',
    BairroViewSet,
    basename='bairro'
)

router.register(
    r'imoveis',
    ImovelViewSet,
    basename='imovel'
)

router.register(
    r'fotos',
    FotoViewSet,
    basename='foto'
)

router.register(
    r'visitas',
    VisitaViewSet,
    basename='visita'
)

router.register(
    r'favoritos',
    FavoritoViewSet,
    basename='favorito'
)

urlpatterns = router.urls