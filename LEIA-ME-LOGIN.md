# Login do App Bronx — como instalar

Siga **nesta ordem**. Se publicar o app antes do passo 1, ele vai dar erro ao carregar os registros.

## 1. Banco de dados (painel do Supabase)
1. Abra o projeto no supabase.com → **SQL Editor** → **New query**.
2. Cole todo o conteúdo de `supabase/login_e_seguranca.sql` e clique em **Run**.
3. Vá em **Authentication → Sign In / Providers** e **desligue "Allow new users to sign up"**.
   (Assim só o administrador cria contas.)

## 2. Primeiro administrador
1. **Authentication → Users → Add user → Create new user**: seu e-mail, uma senha, e marque **Auto Confirm User**.
2. No **SQL Editor**, rode (trocando o nome e o e-mail):
   ```sql
   insert into public.perfis (id, nome, email, nivel)
   select id, 'Seu Nome', email, 'admin' from auth.users
   where email = 'seu.email@bronximper.com.br'
   on conflict (id) do update set nivel = 'admin', ativo = true;
   ```

## 3. Função de gestão de usuários
No computador, dentro da pasta do projeto (onde você já rodou `supabase link`):
```
supabase functions deploy admin-usuarios --no-verify-jwt
```

## 4. Publicar o app
Substitua/adicione os arquivos deste pacote no repositório e envie para o GitHub
(commit + push). A Vercel publica sozinha.

## 5. Testar
1. Abra o app → entre com o admin → card **Usuários** → **+ Novo usuário**.
2. Crie um usuário comum de teste, saia e entre com ele: não deve aparecer Histórico nem Usuários.
3. Faça uma saída e uma devolução com ele: depois da devolução, o app sai sozinho.

## Níveis de acesso
| | Comum | Conferente | Admin |
|---|---|---|---|
| Saída e devolução de veículos | ✓ | ✓ | ✓ |
| Pedir gás | ✓ | ✓ | ✓ |
| Ver veículos em campo | ✓ | ✓ | ✓ |
| Histórico de frota e de gás (e exportar) | | ✓ | ✓ |
| Marcar gás recebido/movimentado | | ✓ | ✓ |
| Excluir registros | | | ✓ |
| Saída em nome de outra pessoa | | | ✓ |
| Criar, excluir, desativar usuários e criar nova senha | | | ✓ |
| Sai do app depois da devolução | ✓ | ✓ | |
