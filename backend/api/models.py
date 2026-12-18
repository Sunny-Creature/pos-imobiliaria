from django.db import models

# Create your models here.
class Bairro(models.Model):
    nome = models.CharField(max_length=100)

class Imovel(models.Model):
    bairro = models.ForeignKey(Bairro, on_delete=models.CASCADE)
    endereco = models.CharField(max_length=200)
    quartos = models.IntegerField()
    banheiros = models.IntegerField()
    vagas_garagem = models.IntegerField(default=0)
    area = models.IntegerField()
    aluguel = models.DecimalField(max_digits=10, decimal_places=2)
    condominio = models.DecimalField(max_digits=10, decimal_places=2)
    mobiliado = models.BooleanField(default=False)
    aceita_pets = models.BooleanField(default=False)
    descricao = models.TextField()
    disponivel = models.BooleanField(default=True)
    valor_total = models.DecimalField(max_digits=10, decimal_places=2)
    foto_capa = models.ImageField(upload_to='imoveis/fotos/', null=True)

class Foto(models.Model):
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE)
    imagem = models.ImageField(upload_to='imoveis/fotos/')
    ordem = models.IntegerField()

class Visita(models.Model):
    interessado = models.CharField(max_length=100)
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE)
    data_hora = models.DateTimeField()
    telefone = models.CharField(max_length=20)
    mensagem = models.TextField()
    status = models.CharField(max_length=20, choices=[('pendente', 'Pendente'), ('confirmada', 'Confirmada'), ('realizada', 'Realizada'), ('cancelada', 'Cancelada')])
    nota = models.IntegerField(null=True, blank=True)
    comentario = models.TextField(null=True, blank=True)

class Favorito(models.Model):
    usuario = models.CharField(max_length=100)
    imovel = models.ForeignKey(Imovel, on_delete=models.CASCADE)