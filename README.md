# Kabin

Um canto só seu para apps, links e rotinas, **100% local**: sem conta, sem servidor e sem telemetria.
Os dados ficam no IndexedDB do navegador. Especificação em
[`docs/superpowers/specs`](docs/superpowers/specs/2026-12-27-hub-web-design.md).

## Rodar

Requer Node.js 22.

```sh
npm ci
npm run dev        # desenvolvimento
npm run build      # build em dist/
npm run preview    # serve o build (PWA instalável e offline)
```

Para publicar, envie `dist/` a qualquer hospedagem estática com HTTPS (ex.: Cloudflare Pages,
comando `npm run build`, pasta `dist`).

## Extensão (nova aba)

`npm run build:ext` gera `dist-extension/`. Em `chrome://extensions`, ative o modo de desenvolvedor
e use **Carregar sem compactação**. A extensão tem armazenamento próprio, separado do site:
para levar os dados, exporte de um e importe no outro.

## Uso

| Atalho | Ação |
| --- | --- |
| `Ctrl/⌘ + K` ou `/` | Buscar |
| `E` | Modo de edição (arrastar, redimensionar, excluir) |
| `1`–`9` | Trocar de workspace |

Clique na frente de uma gaveta para abrir ou fechar o grupo.

Na busca: `!gh termo` (bangs), `> ação`, `= 1450 * 1.12` (calculadora).
- **Personalizar** (pincel no topo): cores (também tiradas de uma foto), material do móvel, puxadores, letra,
  formato dos ícones, relógio, placa com seu nome, estampa na parede, e peças próprias por gaveta. Vale para todos os workspaces
  ou só um, e pode trocar sozinho de dia e de noite. Dá para guardar visuais e mandar um por link; o link
  não leva a placa, os enfeites, as gavetas nem a imagem de fundo.
- **Entrada**: na primeira visita, cada gaveta escolhida acende uma janela da cabana, e a porta se abre para entrar. O desenho
  segue a xilogravura de cordel: tinta chapada e corte de faca, gerados em `src/features/vista/gravura.ts`.
- **Texturas entalhadas**: madeira, aço, linho e ripas são vetores feitos por `scripts/veios.mjs`, na mesma goiva
  da cabana; metais e sombras são tinta chapada, sem degradê.
- **Letra Kabin Entalhada**: alfabeto próprio, gerado por `scripts/letra-entalhada.py`; está na marca e entre as
  letras que cada pessoa pode usar nas gavetas.
- **Aparência**: o hub é um móvel de arquivo. As gavetas abrem com profundidade, as janelas levam etiqueta, e notas,
  checklist e avisos são folhas na cor e no metal que a pessoa escolheu.
- **Paisagem**: em Personalizar, Peças, cada pessoa escolhe o que há atrás das abas: nada, pinheiros, cabana,
  montanhas, mar ou cidade. Começa sem nenhuma, usa as cores do móvel e muda com a hora e a fase da lua.
- **Me surpreenda**: sorteia um ambiente inteiro (Biblioteca antiga, Fliperama, Estufa e outros onze), com cores,
  peças, enfeites e parede que combinam. Dá para escolher o que ele pode mudar, e o que foi feito à mão fica.
- **Enfeites**: um nicho no móvel com objetos (a luminária acende à noite, a planta cresce com o uso) e adesivos
  nas gavetas, com fita rotuladora ou imagem sua. Tudo se arrasta no próprio móvel.

## Dados e backup

- **Configurações → Portabilidade & Vault**: exportar/importar JSON, importar favoritos (`.html`)
  e criptografar com senha (`.hub.enc`, AES-256-GCM). Sem a senha, o arquivo não pode ser recuperado.
- **Vault** (só Chromium): grava automaticamente em um arquivo no disco. Se o arquivo mudar por
  fora (Syncthing, Drive), a Kabin pergunta qual versão vale.
- Limpar os dados do site no navegador apaga a Kabin. Mantenha um backup.

## Testes

```sh
npm test           # lógica e armazenamento
npm run test:e2e   # fluxos no Chromium (PWA, offline, duas abas, extensão)
npm run size       # bundle inicial < 160 KB gzip
```

O e2e precisa do Chromium do Playwright (`npx playwright install chromium`).
