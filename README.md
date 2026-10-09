# death-tesudo · 1984.net

Cliente desktop, painel no navegador e terminal para gerenciar servidores Discord com um
**token de bot**. Permite acompanhar mensagens, organizar canais e executar
ações de moderação.

## Cliente próprio para Windows

O **1984 Central** abre em uma janela própria, com o olho e o letreiro originais
em ASCII, com a íris em destaque, sombras no letreiro e uma varredura sutil
de tela. A abertura tem entrada suave, brilho discreto e transição para o
painel depois que os dados iniciais estão prontos. Ao fechar a janela, o cliente desconecta o bot e encerra o serviço
local. O painel usa a identidade visual 1984: tipografia própria, tons de verde,
contraste nas ações e um ícone de olho no aplicativo e no executável. As fontes
e os ícones acompanham o programa e não precisam de serviços externos.
A janela abre em tamanho compacto (960 × 680), e você pode minimizar,
maximizar ou redimensionar normalmente, até o mínimo de 640 × 480.

Para usar o executável, sem instalar Python:

1. Abra a última execução concluída de [Desktop Windows](https://github.com/PietroPasqual/death-tesudo/actions/workflows/desktop-windows.yml).
2. Baixe **1984-Central-Windows** na seção **Artifacts** (é necessário estar conectado ao GitHub).
3. Extraia o ZIP para uma pasta do seu computador.
4. Dê dois cliques em **1984-Central.exe** e escolha **Conectar meu bot** ou **Explorar demonstração**.

O executável atual inclui suas bibliotecas em um único arquivo; a pasta
`_internal` das versões anteriores deixou de ser necessária. Esse formato
corrige a falha `RuntimeError` no carregamento de `Python.Runtime.dll` quando
as bibliotecas extraídas do ZIP recebem a marca de download do Windows.
Ao atualizar, extraia o novo pacote em uma pasta separada e abra o novo executável.
Se ainda ocorrer um erro, a mensagem mostra o detalhe e indica o diagnóstico em
`%LOCALAPPDATA%\1984.net\desktop-error.log`.

A interface usa o Microsoft Edge WebView2 integrado ao Windows. Se o aplicativo
informar que esse componente está ausente, instale o
[WebView2 Runtime oficial](https://developer.microsoft.com/microsoft-edge/webview2/).

Para executar o cliente a partir do código, com Python:

```sh
python -m pip install -r requirements-desktop.txt
python desktop.py
```

No Windows, também existe **`abrir_cliente.bat`**. A opção `--demo` abre dados
fictícios e `--no-animation` pula a introdução. Durante a animação, use
**Pular abertura** ou **Esc**; o app também respeita a preferência do sistema
por movimento reduzido.

## Instalação

Requer **Python 3.10 ou mais recente**.

Extraia o ZIP e abra a pasta que contém `dashboard.py` e `requirements.txt`.
No Windows, a extração pode criar outra pasta com o mesmo nome dentro da primeira.

```sh
python -m venv .venv
```

Ative o ambiente:

```sh
# Linux/macOS
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1
```

```sh
python -m pip install -r requirements.txt
python dashboard.py
```

Ao iniciar, a animação original do olho e do **1984.net** aparece no terminal
por cerca de seis segundos; em seguida, o painel abre no navegador.
Clique em **Conectar bot** e informe seu token.
No Discord Developer Portal, habilite
**Server Members Intent** e **Message Content Intent** na configuração do bot.
Convide o bot ao servidor com as permissões necessárias às ações desejadas;
a API do Discord aplica as permissões e a hierarquia de cargos.

Depois da instalação, no Windows, dê dois cliques em **`abrir_painel.bat`**
para iniciar a animação e abrir o painel no navegador padrão. O atalho usa o
Python da pasta `.venv`, quando disponível, e funciona mesmo quando aberto de
outra pasta. Mantenha a janela do terminal aberta enquanto usa o painel.
Você também pode iniciá-lo no PowerShell com `.\abrir_painel.bat`.

## Painel no navegador

![Painel do Discord com servidores, canais e conversa em modo de demonstração](docs/painel.png)

Para experimentar sem uma credencial e sem acessar o Discord:

```sh
python dashboard.py --demo
```

A demonstração usa dados fictícios em memória. Mensagens, canais e moderações
podem ser testados; reiniciar a demonstração restaura os dados.

- Alterne servidores e canais pela navegação lateral.
- Na conversa, envie mensagens com **Enter** e quebre a linha com
  **Shift+Enter**. Consulte o histórico, responda e exclua mensagens.
- Busque membros e gerencie apelidos, cargos, tempo limite e banimentos.
- Crie e edite canais; exclusões e ações de moderação pedem confirmação.
- Consulte **Atividade** para ver as ações concluídas nesta sessão do painel.

O bot só acessa servidores e canais permitidos pelas suas permissões.
Canais de voz e fóruns são exibidos para organização; o painel não transmite
áudio. Menções nas mensagens enviadas pelo painel não geram notificações.
Banir um membro preserva suas mensagens. O bot precisa de um cargo acima do
membro/cargo que deseja gerenciar.

O serviço escuta apenas em `127.0.0.1`, na porta `8765`. Cada inicialização
gera um link privado de acesso, exibido no terminal. Use esse link se a aba
não abrir automaticamente. Não compartilhe o link enquanto o painel estiver
rodando: ele concede acesso ao bot. O token não é persistido no navegador;
salvar no computador é uma opção explícita. **Ctrl+C** encerra o painel e a
conexão com o bot. Para escolher outra porta ou não abrir uma aba:

```sh
python dashboard.py --port 8766 --no-browser
```

Para abrir sem movimento na introdução, use `python dashboard.py --no-animation`
ou `NO_ANIMATION=1`. Em terminais pequenos, sem cores ou com saída redirecionada,
a abertura aparece como um quadro estático, sem espera.

Para continuar usando o terminal:

```sh
python attack_panel_cyber.py
```

O cliente de terminal solicita o token sem exibi-lo.

## Prévia local

```sh
python attack_panel_cyber.py --preview
python attack_panel_cyber.py --preview --loop
python attack_panel_cyber.py --preview --no-animation
```

A prévia não conecta ao Discord nem lê o token. Para usar apenas a prévia,
basta instalar `wcwidth` com `python -m pip install 'wcwidth>=0.8.2,<0.9'`.
Essa biblioteca mede emojis e outros grafemas no terminal.

`NO_COLOR=1` desativa cores; `NO_ANIMATION=1` ou `--no-animation` desativa
movimento. Em pipes ou terminais pequenos o painel é estático. Redimensionar
durante a abertura imprime o quadro final adaptado ao novo tamanho.

## Comandos e seleção

Digite `/ajuda` para ver todos os comandos. Sem um canal selecionado, um número
da lista ou nome seleciona o canal. Dentro de um canal, texto comum é enviado
como mensagem; `//texto` envia `/texto` e `/voltar` retorna à lista.

- `/servidor` e `/usar` aceitam índices das respectivas listas ou IDs. Um ID
  existente tem precedência sobre o índice.
- Nos demais comandos, um argumento numérico identifica um ID exato. Um ID
  inexistente nunca é usado como trecho de um nome.
- Nomes ambíguos são recusados. Use os IDs exibidos nas listas e mensagens de
  erro para selecionar o servidor, canal, categoria, membro ou cargo exato.
- Nomes com espaços aceitam aspas, por exemplo:
  `/msgem "Sala Geral" Olá, equipe!` e `/cargo-dar "Fulano" "Cargo VIP"`.
- `/ban <membro|id> [motivo]` **preserva as mensagens** do usuário. Exclusão de
  mensagens é feita pelos comandos próprios, como `/apagar-msg` e `/limpar`.
- `/sair`, EOF e Ctrl+C encerram a sessão.

## Credencial

A prioridade é: variável `DISCORD_TOKEN`, argumento de linha de comando,
arquivo salvo e solicitação interativa. Prefira a solicitação interativa ou uma
variável configurada pelo seu ambiente; um token passado como argumento fica
visível no histórico do shell e na lista de processos.

Essa prioridade se aplica ao cliente de terminal. No painel, você escolhe
entre informar um token ou usar o arquivo salvo. A opção de salvar só grava
a credencial depois que o bot conecta; **Esquecer token salvo** também cancela
um salvamento pendente de uma conexão em andamento.

Se você aceitar salvar, o token é gravado somente após o login, em
`.discord_cli/token` **no diretório de execução**. O arquivo contém texto puro.
Em POSIX, a pasta usa permissões `0700` e os arquivos `0600`; no Windows,
a proteção depende das permissões da conta e do diretório. Ocultar a pasta
não é criptografia.

No executável Windows, o token fica em
`%LOCALAPPDATA%\1984.net\.discord_cli\token`, permitindo atualizar ou mover a
pasta do aplicativo. Para apagá-lo, use **Conexão → Esquecer token salvo**.
As credenciais de sessão da janela são temporárias.

```sh
python attack_panel_cyber.py --esquecer-token
```

Também existe `/esquecer-token` dentro da sessão. Uma falha de exclusão é
informada como erro; o programa só anuncia sucesso após remover o arquivo.
Excluir o arquivo local não revoga o token no Discord nem remove uma variável
de ambiente. Para revogá-lo, use o Developer Portal.

## Desenvolvimento e testes

```sh
python -m pip install -r requirements-dev.txt
python -m ruff check .
python -m unittest discover -s tests -v
```

Os testes usam dados fictícios, mocks e parsers locais de `discord.py`; não
enviam mensagens nem executam moderação em servidores reais. A CI executa
as verificações em Python 3.10, 3.12 e 3.14 no Linux.

Os testes de navegador usam Node.js 18+ e Playwright (necessários apenas para
desenvolvimento). Iniciam e encerram seu próprio painel em modo de demonstração:

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

Ative o ambiente Python antes de executar. Alternativamente, `PANEL_PYTHON`
pode indicar o executável Python; `PANEL_CHROMIUM` pode indicar um Chromium
instalado e `PANEL_SCREENSHOTS` uma pasta para salvar capturas dos testes.
A CI também executa os fluxos de navegador em Chromium.

O workflow **Desktop Windows** gera o executável único com PyInstaller, aplica
a marca de arquivo baixado da Internet e abre a janela compilada na tela
de conexão, na demonstração e com a animação completa. Assim, confere o início da sessão e o
carregamento da interface nas condições de um download no Windows.
As dependências de empacotamento estão em `requirements-build.txt`.
