from django.contrib import admin
from .models import Bairro, Favorito, Foto, Imovel, Visita

# Register your models here.
class FotoInline(admin.TabularInline):
    model = Foto
    extra = 0

@admin.register(Imovel)
class ImovelAdmin(admin.ModelAdmin):
    list_display = ['titulo', 'tipo', 'bairro', 'aluguel', 'disponivel']
    list_filter = ['tipo', 'bairro', 'disponivel']
    search_fields = ['titulo']
    inlines = [FotoInline]

@admin.register(Visita)
class VisitaAdmin(admin.ModelAdmin):
    list_display = ['imovel', 'interessado', 'data_hora', 'status', 'nota']
    list_filter = ['status']

admin.site.register([Bairro, Foto, Favorito])