from django.contrib.auth.models import User
from django.db.models import Count, Q
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from django.utils.dateparse import parse_date
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.generics import CreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .filters import ImovelFilter, VisitaFilter
from .models import Bairro, Favorito, Foto, Imovel, Visita
from .permissions import SomenteAdminEscreve
from .serializers import (AlterarSenhaSerializer, AvaliacaoSerializer, BairroSerializer, CadastroSerializer, FotoSerializer, ImovelSerializer, PerfilSerializer, VisitaSerializer)

# - - - - AUTENTICAÇÃO - - - -
class CadastroView(CreateAPIView):
    queryset = User.objects.all()
    serializer_class = CadastroSerializer
    permission_classes = [AllowAny]
    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        usuario = s.save()
        return Response(PerfilSerializer(usuario).data, status=status.HTTP_201_CREATED)

class PerfilView(RetrieveUpdateAPIView):
    serializer_class = PerfilSerializer
    http_method_names = ['get', 'patch', 'head', 'options']
    def get_object(self):
        return self.request.user

class AlterarSenhaView(APIView):
    @extend_schema(request=AlterarSenhaSerializer, responses={204: None})
    def post(self, request):
        s = AlterarSenhaSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        request.user.set_password(s.validated_data['nova_senha'])
        request.user.save()
        return Response(status=status.HTTP_204_NO_CONTENT)

# - - - - CATÁLOGO - - - -
class BairroViewSet(viewsets.ModelViewSet):
    serializer_class = BairroSerializer
    permission_classes = [SomenteAdminEscreve]

    def get_queryset(self):
        return Bairro.objects.annotate(qtd_imoveis=Count('imoveis', filter=Q(imoveis__disponivel=True)))

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            raise serializers.ValidationError({'detail': 'Não é possível excluir um bairro que possui imóveis.'})

class ImovelViewSet(viewsets.ModelViewSet):
    serializer_class = ImovelSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = ImovelFilter
    search_fields = ['titulo', 'descricao']
    ordering_fields = ['aluguel', 'area', 'id']

    def get_queryset(self):
        qs = Imovel.objects.select_related('bairro').prefetch_related('fotos')
        return qs if self.request.user.is_staff else qs.filter(disponivel=True)

    def get_permissions(self):
        if self.action in ('favoritar', 'favoritos'):
            return [IsAuthenticated()]
        return [SomenteAdminEscreve()]

    @action(detail=True, methods=['post'], serializer_class=FotoSerializer)
    def fotos(self, request, pk=None):
        s = FotoSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        s.save(imovel=self.get_object())
        return Response(s.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post', 'delete'])
    def favoritar(self, request, pk=None):
        imovel = self.get_object()
        if request.method == 'POST':
            Favorito.objects.get_or_create(usuario=request.user, imovel=imovel)
        else:
            Favorito.objects.filter(usuario=request.user, imovel=imovel).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'])
    def favoritos(self, request):
        qs = self.get_queryset().filter(favoritos__usuario=request.user).order_by('-favoritos__id')
        pagina = self.paginate_queryset(qs)
        return self.get_paginated_response(self.get_serializer(pagina, many=True).data)

class FotoViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    queryset = Foto.objects.all()
    serializer_class = FotoSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['patch', 'delete', 'options']

# - - - - VISITAS - - - -
def erro(msg):
    return serializers.ValidationError({'detail': msg})

class VisitaViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = VisitaSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = VisitaFilter
    search_fields = ['interessado__first_name', 'interessado__email']
    ordering_fields = ['data_hora']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):   # geração do Swagger
            return Visita.objects.none()
        qs = Visita.objects.select_related('interessado', 'imovel__bairro').prefetch_related('imovel__fotos')
        return qs if self.request.user.is_staff else qs.filter(interessado=self.request.user)

    def perform_create(self, serializer):
        if self.request.user.is_staff:
            raise PermissionDenied('Administradores não agendam visitas.')
        serializer.save(interessado=self.request.user, status='solicitada')

    def _mudar(self, request, de, para, msg):
        visita = self.get_object()
        if visita.status not in de:
            raise erro(msg)
        visita.status = para
        visita.save()
        return Response(self.get_serializer(visita).data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def confirmar(self, request, pk=None):
        return self._mudar(request, ['solicitada'], 'confirmada', 'Só é possível confirmar visitas solicitadas.')

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    def concluir(self, request, pk=None):
        if self.get_object().data_hora > timezone.now():
            raise erro('A visita só pode ser concluída depois do horário marcado.')
        return self._mudar(request, ['confirmada'], 'realizada', 'Só é possível concluir visitas confirmadas.')

    @action(detail=True, methods=['post'])
    def cancelar(self, request, pk=None):
        return self._mudar(request, Visita.ATIVAS, 'cancelada', 'Só é possível cancelar visitas solicitadas ou confirmadas.')

    @action(detail=True, methods=['post'], serializer_class=AvaliacaoSerializer)
    def avaliar(self, request, pk=None):
        visita = self.get_object()
        if visita.interessado_id != request.user.id:
            raise PermissionDenied('Somente o interessado pode avaliar a visita.')
        if visita.status != 'realizada':
            raise erro('Só é possível avaliar visitas realizadas.')
        if visita.nota is not None:
            raise erro('Esta visita já foi avaliada.')
        s = AvaliacaoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        visita.nota = s.validated_data['nota']
        visita.comentario = s.validated_data.get('comentario', '')
        visita.save()
        return Response(VisitaSerializer(visita, context={'request': request}).data)

    @action(detail=False, methods=['get'], url_path='horarios-ocupados', filter_backends=[], pagination_class=None)
    def horarios_ocupados(self, request):
        dia = parse_date(request.query_params.get('data', ''))
        if not dia:
            raise serializers.ValidationError({'data': 'Informe a data no formato AAAA-MM-DD.'})
        datas = Visita.objects.filter(status__in=Visita.ATIVAS, data_hora__date=dia).values_list('data_hora', flat=True)
        return Response(sorted(timezone.localtime(d).strftime('%H:%M') for d in datas))