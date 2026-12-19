from django.test import TestCase

# Create your tests here.
from datetime import timedelta
from django.contrib.auth.models import User
from django.utils import timezone
import tempfile
from django.test import override_settings
from rest_framework.test import APITestCase
from .models import Bairro, Imovel, Visita

def proximo_dia_util(dias=1):
    d = timezone.localtime().replace(minute=0, second=0, microsecond=0) + timedelta(days=dias)
    while d.weekday() == 6:
        d += timedelta(days=1)
    return d

class BaseTest(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user('a@a.com', 'a@a.com', 'Senha@12345', is_staff=True)
        self.maria = User.objects.create_user('m@m.com', 'm@m.com', 'Senha@12345', first_name='Maria')
        self.joao = User.objects.create_user('j@j.com', 'j@j.com', 'Senha@12345', first_name='João')
        self.bairro = Bairro.objects.create(nome='Centro')
        self.im = self.novo_imovel('Casa A', 1000)

    def novo_imovel(self, titulo, aluguel, **kw):
        return Imovel.objects.create(titulo=titulo, tipo='casa', bairro=self.bairro, endereco='Rua X, 1', quartos=2,
                                     banheiros=1, area=50, aluguel=aluguel, condominio=100, descricao='d', **kw)

    def dados_visita(self, dt, imovel=None):
        return {'imovel': (imovel or self.im).id, 'data_hora': dt.isoformat(), 'telefone': '84999', 'mensagem': ''}

class AuthTests(BaseTest):
    def test_cadastro_e_login(self):
        r = self.client.post('/api/auth/cadastro/', {'nome': 'Ana', 'email': 'Ana@x.com', 'senha': 'Senha@12345'})
        self.assertEqual(r.status_code, 201)
        self.assertFalse(r.data['is_staff'])
        r = self.client.post('/api/auth/login/', {'username': 'ana@x.com', 'password': 'Senha@12345'})
        self.assertIn('access', r.data)
        self.assertIn('refresh', r.data)

    def test_cadastro_email_duplicado_e_senha_fraca(self):
        r = self.client.post('/api/auth/cadastro/', {'nome': 'X', 'email': 'm@m.com', 'senha': 'Senha@12345'})
        self.assertIn('email', r.data)
        r = self.client.post('/api/auth/cadastro/', {'nome': 'X', 'email': 'n@n.com', 'senha': '123'})
        self.assertIn('senha', r.data)

    def test_perfil_e_alterar_senha(self):
        self.client.force_authenticate(self.maria)
        self.assertEqual(self.client.get('/api/auth/eu/').data['nome'], 'Maria')
        self.assertEqual(self.client.patch('/api/auth/eu/', {'nome': 'Maria S.'}).data['nome'], 'Maria S.')
        r = self.client.post('/api/auth/alterar-senha/', {'senha_atual': 'errada', 'nova_senha': 'Outra@12345'})
        self.assertEqual(r.status_code, 400)
        r = self.client.post('/api/auth/alterar-senha/', {'senha_atual': 'Senha@12345', 'nova_senha': 'Outra@12345'})
        self.assertEqual(r.status_code, 204)

@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class ImovelTests(BaseTest):
    def test_publico_ve_so_disponiveis_e_sem_endereco(self):
        self.novo_imovel('Casa B', 2000, disponivel=False)
        r = self.client.get('/api/imoveis/')
        self.assertEqual(r.data['count'], 1)
        self.assertIsNone(r.data['results'][0]['endereco'])
        self.assertEqual(r.data['results'][0]['valor_total'], '1100.00')

    def test_admin_ve_todos_e_endereco(self):
        self.novo_imovel('Casa B', 2000, disponivel=False)
        self.client.force_authenticate(self.admin)
        r = self.client.get('/api/imoveis/')
        self.assertEqual(r.data['count'], 2)
        self.assertEqual(r.data['results'][0]['endereco'], 'Rua X, 1')

    def test_filtros_e_ordenacao(self):
        self.novo_imovel('Casa B', 3000, mobiliado=True)
        r = self.client.get('/api/imoveis/?aluguel_min=2000')
        self.assertEqual([i['titulo'] for i in r.data['results']], ['Casa B'])
        r = self.client.get('/api/imoveis/?ordering=-aluguel')
        self.assertEqual(r.data['results'][0]['titulo'], 'Casa B')
        self.assertEqual(self.client.get('/api/imoveis/?search=B').data['count'], 1)

    def test_somente_admin_escreve(self):
        corpo = {'titulo': 'N', 'tipo': 'casa', 'bairro': self.bairro.id, 'endereco': 'R', 'banheiros': 1,
                 'area': 10, 'aluguel': '500', 'descricao': 'd'}
        self.assertEqual(self.client.post('/api/imoveis/', corpo).status_code, 401)
        self.client.force_authenticate(self.maria)
        self.assertEqual(self.client.post('/api/imoveis/', corpo).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post('/api/imoveis/', corpo).status_code, 201)

    def test_upload_de_foto_e_capa(self):
        import io
        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image
        buf = io.BytesIO(); Image.new('RGB', (10, 10)).save(buf, 'PNG')
        self.client.force_authenticate(self.admin)
        for ordem in (2, 1):
            arq = SimpleUploadedFile(f'f{ordem}.png', buf.getvalue(), content_type='image/png')
            r = self.client.post(f'/api/imoveis/{self.im.id}/fotos/', {'imagem': arq, 'ordem': ordem}, format='multipart')
            self.assertEqual(r.status_code, 201)
        d = self.client.get(f'/api/imoveis/{self.im.id}/').data
        self.assertEqual(len(d['fotos']), 2)
        self.assertTrue(d['foto_capa'].startswith('http'))
        self.assertEqual(d['foto_capa'], d['fotos'][0]['imagem'])

    def test_favoritar(self):
        self.client.force_authenticate(self.maria)
        self.assertEqual(self.client.post(f'/api/imoveis/{self.im.id}/favoritar/').status_code, 204)
        self.assertEqual(self.client.get('/api/imoveis/favoritos/').data['count'], 1)
        self.assertTrue(self.client.get(f'/api/imoveis/{self.im.id}/').data['favoritado'])
        self.assertEqual(self.client.delete(f'/api/imoveis/{self.im.id}/favoritar/').status_code, 204)
        self.assertEqual(self.client.get('/api/imoveis/favoritos/').data['count'], 0)

    def test_bairro_com_imoveis_nao_exclui(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(f'/api/bairros/{self.bairro.id}/').status_code, 400)

    def test_indisponivel_cancela_solicitadas(self):
        v = Visita.objects.create(interessado=self.maria, imovel=self.im, data_hora=proximo_dia_util().replace(hour=9),
                                  telefone='1', status='solicitada')
        self.client.force_authenticate(self.admin)
        self.client.patch(f'/api/imoveis/{self.im.id}/', {'disponivel': False})
        v.refresh_from_db()
        self.assertEqual(v.status, 'cancelada')

class VisitaTests(BaseTest):
    def criar(self, dt, user=None, imovel=None):
        self.client.force_authenticate(user or self.maria)
        return self.client.post('/api/visitas/', self.dados_visita(dt, imovel))

    def test_criar_visita_valida(self):
        r = self.criar(proximo_dia_util().replace(hour=9))
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['status'], 'solicitada')
        self.assertEqual(r.data['interessado']['email'], 'm@m.com')

    def test_regras_de_horario(self):
        d = proximo_dia_util()
        self.assertEqual(self.criar(d.replace(hour=7)).status_code, 400)
        self.assertEqual(self.criar(d.replace(hour=18)).status_code, 400)
        self.assertEqual(self.criar(d.replace(hour=9, minute=30)).status_code, 400)
        hoje = timezone.localtime().replace(hour=9, minute=0, second=0, microsecond=0)
        self.assertEqual(self.criar(hoje).status_code, 400)
        domingo = d + timedelta(days=(6 - d.weekday()) % 7 or 7)
        self.assertEqual(self.criar(domingo.replace(hour=9)).status_code, 400)

    def test_horario_ocupado_e_visita_repetida(self):
        d = proximo_dia_util().replace(hour=9)
        self.assertEqual(self.criar(d).status_code, 201)
        outro = self.novo_imovel('Casa B', 900)
        self.assertEqual(self.criar(d, self.joao, outro).status_code, 400)       # agenda do corretor
        self.assertEqual(self.criar(d.replace(hour=10)).status_code, 400)         # mesmo imóvel
        dia = d.strftime('%Y-%m-%d')
        self.assertEqual(self.client.get(f'/api/visitas/horarios-ocupados/?data={dia}').data, ['09:00'])

    def test_imovel_indisponivel_nao_recebe_visita(self):
        im = self.novo_imovel('Casa B', 900, disponivel=False)
        self.assertEqual(self.criar(proximo_dia_util().replace(hour=9), imovel=im).status_code, 400)

    def test_interessado_so_ve_as_proprias(self):
        self.criar(proximo_dia_util().replace(hour=9))
        self.client.force_authenticate(self.joao)
        self.assertEqual(self.client.get('/api/visitas/').data['count'], 0)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get('/api/visitas/').data['count'], 1)

    def test_ciclo_de_vida_e_endereco(self):
        vid = self.criar(proximo_dia_util().replace(hour=9)).data['id']
        self.assertIsNone(self.client.get(f'/api/imoveis/{self.im.id}/').data['endereco'])
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/confirmar/').status_code, 403)   # maria não é admin
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/confirmar/').data['status'], 'confirmada')
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/confirmar/').status_code, 400)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/concluir/').status_code, 400)    # antes do horário
        Visita.objects.filter(id=vid).update(data_hora=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/concluir/').data['status'], 'realizada')
        self.client.force_authenticate(self.maria)
        r = self.client.post(f'/api/visitas/{vid}/avaliar/', {'nota': 6})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/avaliar/', {'nota': 5}).data['nota'], 5)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/avaliar/', {'nota': 4}).status_code, 400)

    def test_endereco_liberado_com_visita_confirmada(self):
        vid = self.criar(proximo_dia_util().replace(hour=9)).data['id']
        Visita.objects.filter(id=vid).update(status='confirmada')
        self.assertEqual(self.client.get(f'/api/imoveis/{self.im.id}/').data['endereco'], 'Rua X, 1')

    def test_cancelar_so_dono(self):
        vid = self.criar(proximo_dia_util().replace(hour=9)).data['id']
        self.client.force_authenticate(self.joao)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/cancelar/').status_code, 404)
        self.client.force_authenticate(self.maria)
        self.assertEqual(self.client.post(f'/api/visitas/{vid}/cancelar/').data['status'], 'cancelada')