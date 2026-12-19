from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

class Bairro(models.Model):
    nome = models.CharField(max_length=100, unique=True)
    class Meta:
        ordering = ['nome']
    def __str__(self):
        return self.nome


class Imovel(models.Model):
    TIPOS = [('casa', 'Casa'), ('apartamento', 'Apartamento'),
             ('kitnet', 'Kitnet'), ('sala_comercial', 'Sala comercial')]

    titulo = models.CharField(max_length=150)
    tipo = models.CharField(max_length=20, choices=TIPOS)
    bairro = models.ForeignKey(Bairro, on_delete=models.PROTECT, related_name='imoveis')
    endereco = models.CharField(max_length=200)
    quartos = models.PositiveIntegerField(default=0)
    banheiros = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    vagas_garagem = models.PositiveIntegerField(default=0)
    area = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    aluguel = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    condominio = models.DecimalField(max_digits=8, decimal_places=2, default=0, validators=[MinValueValidator(0)])
    mobiliado = models.BooleanField(default=False)
    aceita_pets = models.BooleanField(default=False)
    descricao = models.TextField()
    disponivel = models.BooleanField(default=True)

    class Meta:
        ordering = ['id']
        verbose_name_plural = 'imóveis'

    def __str__(self):
        return self.titulo

    @property
    def valor_total(self):
        return self.aluguel + self.condominio

    def capa(self):
        fotos = sorted(self.fotos.all(), key=lambda f: (f.ordem, f.id))
        return fotos[0] if fotos else None

class Foto(models.Model):
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE, related_name='fotos')
    imagem = models.ImageField(upload_to='imoveis/')
    ordem = models.IntegerField(default=0)
    class Meta:
        ordering = ['ordem', 'id']
    def __str__(self):
        return f'Foto {self.ordem} de {self.imovel}'

class Visita(models.Model):
    STATUS = [('solicitada', 'Solicitada'), ('confirmada', 'Confirmada'), ('realizada', 'Realizada'), ('cancelada', 'Cancelada')]
    ATIVAS = ('solicitada', 'confirmada')
    interessado = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='visitas')
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE, related_name='visitas')
    data_hora = models.DateTimeField()
    telefone = models.CharField(max_length=20)
    mensagem = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS, default='solicitada')
    nota = models.PositiveSmallIntegerField(null=True, blank=True)
    comentario = models.TextField(blank=True)

    class Meta:
        ordering = ['data_hora']
    def __str__(self):
        return f'{self.interessado} - {self.imovel} ({self.data_hora:%d/%m/%Y %H:%M})'


class Favorito(models.Model):
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='favoritos')
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE, related_name='favoritos')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['usuario', 'imovel'], name='favorito_unico')]
    def __str__(self):
        return f'{self.usuario} ♥ {self.imovel}'