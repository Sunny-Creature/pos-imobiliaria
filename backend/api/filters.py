import django_filters as df

from .models import Imovel, Visita

class ImovelFilter(df.FilterSet):
    aluguel_min = df.NumberFilter(field_name='aluguel', lookup_expr='gte')
    aluguel_max = df.NumberFilter(field_name='aluguel', lookup_expr='lte')
    quartos_min = df.NumberFilter(field_name='quartos', lookup_expr='gte')

    class Meta:
        model = Imovel
        fields = ['tipo', 'bairro', 'mobiliado', 'aceita_pets', 'disponivel']


class VisitaFilter(df.FilterSet):
    data = df.DateFilter(field_name='data_hora', lookup_expr='date')

    class Meta:
        model = Visita
        fields = ['status', 'imovel', 'data']