from django.contrib.auth import password_validation
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import serializers
from .models import Bairro, Favorito, Foto, Imovel, Visita

# ---------- AUTENTICAÇÃO ----------
class CadastroSerializer(serializers.Serializer):
    nome = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True)

    def validate_email(self, valor):
        valor = valor.lower()
        if User.objects.filter(username__iexact=valor).exists() or User.objects.filter(email__iexact=valor).exists():
            raise serializers.ValidationError('Já existe um usuário com este e-mail.')
        return valor

    def validate(self, dados):
        usuario = User(username=dados['email'], email=dados['email'], first_name=dados['nome'])
        try:
            password_validation.validate_password(dados['senha'], usuario)
        except DjangoValidationError as e:
            raise serializers.ValidationError({'senha': list(e.messages)})
        return dados

    def create(self, dados):
        return User.objects.create_user(username=dados['email'], email=dados['email'],
                                        password=dados['senha'], first_name=dados['nome'])

class PerfilSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(source='first_name', max_length=150)
    class Meta:
        model = User
        fields = ['id', 'nome', 'email', 'is_staff']
        read_only_fields = ['id', 'email', 'is_staff']

class AlterarSenhaSerializer(serializers.Serializer):
    senha_atual = serializers.CharField(write_only=True)
    nova_senha = serializers.CharField(write_only=True)

    def validate_senha_atual(self, valor):
        if not self.context['request'].user.check_password(valor):
            raise serializers.ValidationError('Senha atual incorreta.')
        return valor

    def validate_nova_senha(self, valor):
        try:
            password_validation.validate_password(valor, self.context['request'].user)
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return valor

# - - - - CATÁLOGO - - - -
class BairroSerializer(serializers.ModelSerializer):
    qtd_imoveis = serializers.IntegerField(read_only=True)

    class Meta:
        model = Bairro
        fields = ['id', 'nome', 'qtd_imoveis']

class FotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Foto
        fields = ['id', 'imovel', 'imagem', 'ordem']
        read_only_fields = ['imovel']

def url_capa(imovel, request):
    capa = imovel.capa()
    return request.build_absolute_uri(capa.imagem.url) if capa else None

class ImovelSerializer(serializers.ModelSerializer):
    bairro_nome = serializers.CharField(source='bairro.nome', read_only=True)
    valor_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    foto_capa = serializers.SerializerMethodField()
    fotos = FotoSerializer(many=True, read_only=True)
    favoritado = serializers.SerializerMethodField()
    class Meta:
        model = Imovel
        fields = ['id', 'titulo', 'tipo', 'bairro', 'bairro_nome', 'endereco', 'quartos', 'banheiros',
                  'vagas_garagem', 'area', 'aluguel', 'condominio', 'valor_total', 'mobiliado',
                  'aceita_pets', 'descricao', 'disponivel', 'foto_capa', 'fotos', 'favoritado']

    def _ids(self, chave, consulta):
        """Calcula uma vez por requisição os ids do usuário (evita uma consulta por imóvel)."""
        cache = self.context.setdefault('_cache', {})
        if chave not in cache:
            usuario = self.context['request'].user
            cache[chave] = set(consulta(usuario)) if usuario.is_authenticated else set()
        return cache[chave]

    def get_foto_capa(self, imovel):
        return url_capa(imovel, self.context['request'])

    def get_favoritado(self, imovel):
        return imovel.id in self._ids('favs', lambda u: Favorito.objects.filter(usuario=u).values_list('imovel_id', flat=True))

    def to_representation(self, imovel):
        dados = super().to_representation(imovel)
        usuario = self.context['request'].user
        liberado = usuario.is_staff or imovel.id in self._ids(
            'confirmadas',
            lambda u: Visita.objects.filter(interessado=u, status='confirmada').values_list('imovel_id', flat=True))
        if not liberado:
            dados['endereco'] = None
        return dados

    def update(self, imovel, dados):
        ficou_indisponivel = imovel.disponivel and dados.get('disponivel') is False
        imovel = super().update(imovel, dados)
        if ficou_indisponivel:
            Visita.objects.filter(imovel=imovel, status='solicitada').update(status='cancelada')
        return imovel

# - - - - VISITAS - - - -
class VisitaSerializer(serializers.ModelSerializer):
    interessado = serializers.SerializerMethodField()
    imovel_info = serializers.SerializerMethodField()
    class Meta:
        model = Visita
        fields = ['id', 'interessado', 'imovel', 'imovel_info', 'data_hora', 'telefone', 'mensagem',
                  'status', 'nota', 'comentario']
        read_only_fields = ['status', 'nota', 'comentario']

    def get_interessado(self, v):
        return {'id': v.interessado_id, 'nome': v.interessado.first_name, 'email': v.interessado.email}

    def get_imovel_info(self, v):
        request = self.context['request']
        liberado = request.user.is_staff or v.status == 'confirmada'
        return {'id': v.imovel_id, 'titulo': v.imovel.titulo, 'bairro': v.imovel.bairro.nome,
                'foto_capa': url_capa(v.imovel, request), 'endereco': v.imovel.endereco if liberado else None}

    def validate_imovel(self, imovel):
        if not imovel.disponivel:
            raise serializers.ValidationError('Este imóvel não está disponível.')
        return imovel

    def validate_data_hora(self, valor):
        local = timezone.localtime(valor)
        if local.minute or local.second or local.microsecond:
            raise serializers.ValidationError('Use horas cheias (ex.: 09:00).')
        if local.weekday() == 6:
            raise serializers.ValidationError('Não atendemos aos domingos.')
        if not 8 <= local.hour <= 17:
            raise serializers.ValidationError('Atendimento das 8h às 18h (última visita às 17h).')
        if local.date() <= timezone.localdate():
            raise serializers.ValidationError('A visita deve ser agendada a partir do dia seguinte.')
        return valor
    
    def validate(self, dados):
        ativas = Visita.objects.filter(status__in=Visita.ATIVAS)
        if ativas.filter(data_hora=dados['data_hora']).exists():
            raise serializers.ValidationError({'data_hora': 'Este horário já está ocupado.'})
        usuario = self.context['request'].user
        if ativas.filter(interessado=usuario, imovel=dados['imovel']).exists():
            raise serializers.ValidationError({'imovel': 'Você já tem uma visita ativa neste imóvel.'})
        return dados

class AvaliacaoSerializer(serializers.Serializer):
    nota = serializers.IntegerField(min_value=1, max_value=5)
    comentario = serializers.CharField(required=False, allow_blank=True)