# Especificação Completa de Software (SRS) — Hub Web Personalizável 100% Local (v4.0)

**Status:** Pronto para implementação (v4.0)  
**Nome provisório:** `[Nome do Projeto]`  
**Arquitetura:** Static Web App / PWA 100% Client-Side (Zero Supabase, Zero Backend, Zero Conta, Zero Telemetria)  
**Última atualização:** 27/12/2026

---

## 1. Visão Geral e Escopo do Produto

### 1.1 Objetivo
Construir um **Hub Web altamente personalizável** que centraliza aplicações, ferramentas web, rotinas e micro-utilitários do usuário em um único ambiente rápido e **100% privado**, operando exclusivamente com banco de dados local no dispositivo (`IndexedDB` + opção de **Vault em arquivo local** no computador), sem integração com Supabase ou qualquer servidor remoto.

### 1.2 Limites de Escopo (O que entra vs. O que não entra)

| Dentro do Escopo | Fora do Escopo (Decisão Arquitetural) |
| :--- | :--- |
| Persistência 100% local (`IndexedDB` via Dexie.js + `BroadcastChannel`). | Integração com Supabase, bancos online, login ou cadastro de contas. |
| Vault em arquivo local (File System Access API) e Backup/Restore JSON. | Proxy remoto de favicons ou envio de URLs do usuário para terceiros. |
| Workspaces, Dock Global, Grupos, Tiles inteligentes (sub-rotas e ambientes). | Promessa de rodar qualquer SaaS dentro de `<iframe>` (bloqueado por `X-Frame-Options`). |
| Command Palette (`Ctrl+K`) offline com frecency, bangs e calculadora segura. | Telemetria, analytics de terceiros ou rastreamento externo de cliques. |
| Micro-widgets 100% offline e extensão Manifest V3 local (Fase 2). | Backend dedicado, servidor de sync proprietário ou mensageria em nuvem. |

---

## 2. Requisitos Funcionais (RF)

Prioridade baseada em MoSCoW: **Must** (MVP v1.0), **Should** (Fase 2 — v1.5), **Could** (Fase 3 — v2.0).

### 2.1 Armazenamento Local, Privacidade e Portabilidade

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-01** | O sistema deve persistir todas as configurações, workspaces, grupos, tiles, notas e assets no banco local (`IndexedDB` via Dexie.js) atrás de uma interface `StorageAdapter`. | Must | Recarregar o navegador ou abrir offline preserva 100% do estado sem perda de dados. |
| **RF-02** | O sistema deve solicitar `navigator.storage.persist()` e exibir nas configurações o status da persistência e o espaço local ocupado. | Must | Usuário visualiza claramente se o armazenamento persistente está ativo e o tamanho atual do banco. |
| **RF-03** | O sistema deve sincronizar alterações em tempo real entre múltiplas abas abertas do mesmo navegador via `BroadcastChannel`. | Must | Editar ou adicionar um tile na Aba A reflete na Aba B em `< 200ms` sem recarregar. |
| **RF-04** | O sistema deve permitir exportar todo o hub em arquivo `.json` versionado (`schemaVersion`), com opção de incluir ou omitir wallpapers/ícones em Base64. | Must | Arquivo exportado passa na validação Zod e restaura integralmente workspaces, grupos, tiles e temas. |
| **RF-05** | O sistema deve permitir importar backups `.json` (com opção de *substituir* ou *mesclar*) e arquivos de **Bookmarks HTML** (Chrome, Firefox, Edge, Brave), convertendo pastas em grupos. | Must | Favoritos importados geram grupos e tiles válidos, descartando URLs inválidas ou inseguras. |
| **RF-06** | O sistema deve oferecer **Modo Vault Local** (via File System Access API em navegadores Chromium) para vincular e salvar automaticamente em um arquivo `.json` no disco do usuário. | Should | Alterações gravam no arquivo vinculado com debounce (1s), permitindo sync privado via Syncthing/Drive do usuário. |
| **RF-07** | O sistema deve permitir criptografar/descriptografar arquivos de backup ou Vault localmente usando senha (`AES-256-GCM` + `PBKDF2` via Web Crypto API). | Could | Arquivo `.hub.enc` não expõe títulos ou URLs em texto claro e só abre com a senha correta. |

### 2.2 Workspaces, Dock Global e Organização

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-08** | O sistema deve permitir criar, renomear, reordenar, definir padrão e excluir **Workspaces**, alternáveis via barra superior ou teclas `1`–`9`. | Must | Trocar de workspace atualiza grupos, tiles e overrides de tema sem reload. |
| **RF-09** | Cada Workspace deve suportar modo de visualização independente: **Bento Grid**, **Colunas (Diretório)** ou **Modo Foco (Minimalista)**. | Must | Alternar o modo altera o layout apenas do workspace ativo e persiste no banco local. |
| **RF-10** | O sistema deve exibir um **Dock Global Fixo** persistente entre todos os workspaces, permitindo fixar/desafixar qualquer tile. | Must | Um app fixado no Dock permanece acessível em todos os workspaces sem duplicação. |
| **RF-11** | O sistema deve permitir criar, renomear, recolher (*collapse*), reordenar e excluir **Grupos** dentro de cada workspace. | Must | Recolher um grupo oculta seus tiles e mantém o estado salvo após recarregar. |
| **RF-12** | Qualquer Grupo pode ser marcado como **Rotina**, exibindo um botão para abrir todos os links daquele grupo em lote. | Should | Clicar em "Abrir rotina" dispara abertura dos links do grupo e avisa caso o navegador bloqueie pop-ups. |

### 2.3 Tiles Inteligentes e Modo de Edição

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-13** | O sistema deve permitir criar, editar, duplicar e excluir **Tiles** do tipo `link` com título, URL principal, tamanho (`1x1`, `2x1`, `2x2`), nota curta e tags. | Must | Tile criado aparece imediatamente no grupo escolhido e abre a URL sanitizada ao clicar. |
| **RF-14** | Cada Tile deve suportar **Sub-rotas (Deep Links)** (lista de rótulo + URL) acessíveis por chips no card, clique direito ou Command Palette. | Must | Clicar em uma sub-rota abre o endereço específico sem alterar a URL principal do card. |
| **RF-15** | Cada Tile deve suportar **Ambientes alternativos** (ex.: `Prod`, `Staging`, `Localhost`) selecionáveis diretamente no card ou via menu de contexto. | Must | Usuário abre o mesmo app em ambientes diferentes sem criar cards duplicados. |
| **RF-16** | O sistema deve separar explicitamente o **Modo de Uso** (travado) do **Modo de Edição** (`E`), habilitando drag-and-drop, troca de tamanho e botões de exclusão apenas no modo edição. | Must | Fora do modo edição, arrastar um card não altera o layout. |
| **RF-17** | Toda exclusão de Tile ou Grupo deve ser removida imediatamente da tela e oferecer um **Toast com Desfazer (Undo)** por 5 segundos antes da perda definitiva. | Must | Clicar em "Desfazer" restaura o item (e seus tiles, no caso de grupo) na posição original. |

### 2.4 Command Palette (`Ctrl+K`)

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-18** | O sistema deve abrir uma **Command Palette** global via `Ctrl+K` / `Cmd+K` ou `/`, com navegação completa por setas, `Enter` e `Esc`. | Must | Usuário localiza e abre qualquer app sem tirar as mãos do teclado. |
| **RF-19** | A busca deve ranquear resultados por **Frecency** (fuzzy match + frequência + uso recente) cobrindo Apps, Sub-rotas, Ambientes, Workspaces, Tags e Notas. | Must | Digitar `gh pr` prioriza a sub-rota *PRs* do GitHub; itens mais usados sobem no ranking. |
| **RF-20** | A Command Palette deve suportar **Bangs** configuráveis (`!gh`, `!mdn`, `!yt`, `!g`), **Ações rápidas** (`> novo app`, `> editar`, `> exportar`) e **Calculadora inline** (`= 1450 * 1.12`). | Must | Digitar `= 100 * 1.15` exibe `115` e copia o resultado ao pressionar `Enter` (sem usar `eval`). |

### 2.5 Personalização Visual e Ícones Offline

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-21** | O sistema deve oferecer presets visuais (Dark Graphite, OLED Pitch, Nordic Slate, Paper Light, Warm Editorial) e ajustes granulares de cor de destaque, raio de borda, densidade e superfície. | Must | Alterações aplicam instantaneamente via CSS Variables sem FOUC ao recarregar. |
| **RF-22** | O sistema deve resolver ícones **100% offline** em 3 níveis: catálogo local de SVGs por domínio, upload local salvo como `Blob` no `IndexedDB`, ou monograma tipográfico gerado localmente. | Must | Criar um tile offline nunca gera imagem quebrada e nunca faz requisição externa. |
| **RF-23** | O usuário deve poder escolher o estilo global (ou por workspace) dos ícones: *Colorido*, *Monocromático Adaptativo* ou *Monograma*. | Must | Alterar o estilo uniformiza imediatamente todos os tiles e o Dock. |
| **RF-24** | O usuário deve poder definir wallpaper local (cor, gradiente ou imagem salva como `Blob` no `IndexedDB`) com controles de blur e *scrim* de contraste. | Should | Wallpaper carrega offline e mantém texto legível sobre qualquer imagem. |

### 2.6 Micro-Widgets Offline e Integrações Locais (Fase 2)

| ID | Requisito Funcional | Prioridade | Critério de Aceite |
| :--- | :--- | :---: | :--- |
| **RF-25** | O sistema deve oferecer **Scratchpad Markdown** com auto-save local no `IndexedDB` e botão de cópia rápida. | Should | Texto digitado persiste automaticamente e aparece nas buscas da Command Palette. |
| **RF-26** | O sistema deve oferecer **Inbox de Links** para captura rápida de URLs temporárias e promoção em 1 clique para um grupo do workspace ativo. | Should | Colar URL salva na Inbox; clicar em "+ Grid" cria o tile e remove da Inbox. |
| **RF-27** | O sistema deve oferecer **Pomodoro Offline**, **Relógio/Fusos** e **Checklist Rápido** operando sem rede. | Should | Pomodoro atualiza o `<title>` da aba e limpa intervalos corretamente ao pausar/resetar. |
| **RF-28** | Uma **Extensão Manifest V3** opcional (100% local) deve permitir usar o hub como página de Nova Aba e integrar com abas abertas e favoritos nativos do navegador. | Should | `Ctrl+K` na extensão lista abas abertas e permite alternar de aba sem dados em nuvem. |

---

## 3. Requisitos Não Funcionais (RNF)

| ID | Categoria | Requisito Não Funcional | Métrica / Critério de Verificação |
| :--- | :--- | :--- | :--- |
| **RNF-01** | **Privacidade** | Zero envio de dados do usuário (URLs, títulos, notas, cliques) para servidores externos. | Aba *Network* do DevTools mostra `0` requisições externas após o carregamento do PWA. |
| **RNF-02** | **Performance** | Carregamento inicial instantâneo (Local-First) sem bloqueio de rede. | Primeiro paint útil `< 100ms` a partir do cache; LCP `< 800ms`; bundle inicial gzip `< 160 KB`. |
| **RNF-03** | **Estabilidade Visual** | Zero FOUC (*Flash of Unstyled Content*) ao abrir no tema escuro/claro. | Script síncrono inline no `<head>` aplica `data-theme` e `data-preset` antes do CSS. |
| **RNF-04** | **Segurança** | Proteção contra XSS em URLs, imports JSON/HTML e expressões da calculadora. | Apenas `http:`/`https:` aceitos; zero uso de `eval`/`new Function`; validação Zod obrigatória; CSP `script-src 'self'`. |
| **RNF-05** | **Acessibilidade** | Conformidade WCAG 2.1 nível AA em ambos os temas e sobre wallpapers. | Contraste mínimo `4.5:1` em texto normal, foco visível (`focus-visible`), navegação integral por teclado e respeito a `prefers-reduced-motion`. |
| **RNF-06** | **Responsividade** | Ergonomia real em desktop, tablet e mobile (PWA). | Alvos de toque `>= 44px` no mobile, `env(safe-area-inset-bottom)` no Dock/BottomNav, zero scroll horizontal e `viewport-fit=cover, interactive-widget=resizes-content`. |
| **RNF-07** | **Confiabilidade Offline** | Funcionamento completo sem conexão à internet após o primeiro acesso. | Service Worker (`vite-plugin-pwa`) faz precache do shell estático; todas as operações CRUD funcionam em modo Avião. |
| **RNF-08** | **Manutenibilidade** | Desacoplamento entre interface e motor de persistência. | Nenhum componente React importa `Dexie` diretamente; todo acesso passa pelo contrato `StorageAdapter`. |
| **RNF-09** | **Integridade de Dados** | Evolução segura do schema local sem quebrar dados antigos do usuário. | Migrations versionadas no Dexie (`db.version(n)`) e campo `schemaVersion` obrigatório em todo backup JSON. |

---

## 4. Regras de Negócio (RN)

- **RN-01 (Sanitização estrita de URLs):** Toda URL inserida manualmente ou importada deve ser normalizada (adicionando `https://` se o protocolo for omitido) e validada para aceitar apenas `http:` ou `https:`. Qualquer protocolo `javascript:`, `data:`, `file:` ou `vbscript:` deve ser rejeitado.
- **RN-02 (Precedência visual de tema):** Um workspace pode sobrescrever apenas parte do tema global (ex.: trocar somente a cor de destaque ou o modo de visualização). Campos não definidos no override do workspace herdam automaticamente de `settings.globalTheme`.
- **RN-03 (Unicidade de Dock Global):** Fixar um tile no Dock não duplica o registro; apenas marca `isDockPinned = true`. Editar o título ou URL do tile atualiza automaticamente tanto o card no workspace quanto o atalho no Dock.
- **RN-04 (Trava de exclusão destrutiva):** Ações reversíveis (excluir tile ou grupo) usam exclusão imediata + Toast com **Undo** (5s). Ações irreversíveis (ex.: resetar todo o banco local ou substituir dados na importação) exigem confirmação inline em 2 cliques (`ConfirmButton`, nunca `window.confirm()`).
- **RN-05 (Fallback de workspace ativo):** Sempre deve existir ao menos 1 workspace ativo. Não é permitido excluir o último workspace restante (o botão fica desabilitado com explicação).
- **RN-06 (Frecency local privado):** `clickCount` e `lastOpenedAt` só são incrementados se `behavior.trackFrecency` estiver ativado e nunca saem do dispositivo.
- **RN-07 (Lembrete preventivo de backup):** Como os dados vivem no navegador, se o usuário não tiver Vault ativo e passar `N` dias (padrão: 14 dias) desde `lastBackupAt` com alterações novas, um aviso discreto (não bloqueante) sugere exportar o JSON.

---

## 5. Fluxos Completos do Sistema

### 5.1 Fluxo 1 — Boot Local-First e Onboarding

```mermaid
flowchart TD
    A["Usuário abre o Hub (PWA / Navegador)"] --> B["Script inline no head aplica tema salvo (Zero FOUC)"]
    B --> C["StorageAdapter.load() lê IndexedDB (Dexie)"]
    C --> D{"Banco local possui dados?"}
    D -- "Sim" --> E["Hidrata Zustand + renderiza Workspace padrão (< 100ms)"]
    D -- "Não (1º acesso)" --> F["Exibe Onboarding rápido: Templates prontos ou Começar do zero"]
    F --> G["Popula estado inicial no IndexedDB"]
    G --> E
    E --> H["Solicita navigator.storage.persist() em background"]
    H --> I["Conecta BroadcastChannel para sync entre abas"]
```

### 5.2 Fluxo 2 — Criação, Edição e Reordenação de Tiles (Modo Uso vs. Modo Edição)

```mermaid
flowchart TD
    A["Usuário no Modo de Uso (Layout travado)"] --> B{"Ação do usuário"}
    B -- "Clique no Tile" --> C["Sanitiza URL + incrementa frecency local + abre link"]
    B -- "Clique direito ou menu ⋯" --> D["Abre ContextMenu: Sub-rotas, Ambientes, Fixar Dock, Editar, Remover"]
    B -- "Tecla E ou botão Editar" --> E["Ativa Modo de Edição"]
    E --> F["Habilita Drag-and-Drop (@dnd-kit), troca de tamanho e + App"]
    F --> G["Usuário move/edita/redimensiona item"]
    G --> H["Atualiza estado otimista -> grava IndexedDB -> dispara BroadcastChannel"]
    D -- "Remover" --> I["Remove da UI + abre Toast com Undo (5s)"]
    I --> J{"Usuário clicou Desfazer?"}
    J -- "Sim" --> K["Restaura item na posição original"]
    J -- "Não (5s expiram)" --> L["Confirma remoção no IndexedDB"]
```

### 5.3 Fluxo 3 — Command Palette (`Ctrl+K`)

```mermaid
flowchart TD
    A["Tecla Ctrl+K / Cmd+K ou /"] --> B["Abre Modal + foca input + lista itens por Frecency"]
    B --> C["Usuário digita texto (query)"]
    C --> D{"Classificador de prefixo"}
    D -- "Começa com =" --> E["Parser matemático seguro (sem eval) -> Enter copia resultado"]
    D -- "Começa com !bang + termo" --> F["Resolve template do motor local (!gh, !mdn, !yt, !g) -> Enter abre busca"]
    D -- "Começa com >" --> G["Filtra ações do sistema (Novo App, Modo Edição, Tema, Exportar)"]
    D -- "Texto livre" --> H["Fuzzy search local (fuse.js) em Apps, Sub-rotas, Ambientes, Workspaces, Tags e Scratchpad"]
    E & F & G & H --> I["Navegação por ↑ ↓ + Enter executa ação + fecha Palette"]
```

### 5.4 Fluxo 4 — Resolução de Ícones 100% Offline

```mermaid
flowchart LR
    A["Novo Tile (URL + Título)"] --> B{"Usuário enviou imagem?"}
    B -- "Sim" --> C["Otimiza no client (Canvas -> WebP) e salva Blob no IndexedDB"]
    B -- "Não" --> D{"Domínio existe no catálogo local?"}
    D -- "Sim" --> E["Usa SVG embutido (Simple Icons / Lucide)"]
    D -- "Não" --> F["Gera Monograma SVG local com iniciais + cor determinística do domínio"]
    C & E & F --> G["Aplica estilo escolhido: Colorido, Monocromático ou Monograma"]
```

### 5.5 Fluxo 5 — Privacidade, Vault Local e Backup/Restore

```mermaid
flowchart TD
    A["Configurações -> Portabilidade & Vault"] --> B{"Ação escolhida"}
    B -- "Exportar JSON" --> C["Serializa snapshot (schemaVersion: 3) + opção de incluir Blobs -> Download local"]
    B -- "Importar JSON / Bookmarks HTML" --> D["Lê arquivo no client -> Valida schema Zod + sanitiza URLs"]
    D --> E{"Modo de importação"}
    E -- "Mesclar" --> F["Adiciona novos grupos/tiles sem apagar existentes"]
    E -- "Substituir (ConfirmButton 2 cliques)" --> G["Substitui banco local + atualiza lastBackupAt"]
    B -- "Vincular Vault Local" --> H{"File System Access API suportada?"}
    H -- "Sim (Chromium)" --> I["Salva FileSystemFileHandle no IndexedDB -> Auto-save com debounce 1s"]
    H -- "Não (Firefox/Safari)" --> J["Fallback transparente para download JSON + lembrete de backup"]
```

### 5.6 Fluxo 6 — Captura Rápida (Inbox -> Grid)

```mermaid
flowchart LR
    A["Usuário cola URL na Inbox"] --> B["Valida e sanitiza URL localmente"]
    B --> C["Salva em inboxItems no IndexedDB"]
    C --> D{"Decisão posterior"}
    D -- "Promover (+ Grid)" --> E["Cria HubItem no grupo escolhido + remove da Inbox"]
    D -- "Abrir e descartar" --> F["Abre link + remove da Inbox"]
```

---

## 6. Modelo de Dados Local (`IndexedDB` / Dexie.js)

### 6.1 Entidades e Índices

| Tabela (`IndexedDB`) | Chave Primária | Índices | Responsabilidade |
| :--- | :--- | :--- | :--- |
| `settings` | `'singleton'` | — | Tema global, densidade, estilo de ícones, comportamento, `lastBackupAt`. |
| `workspaces` | `id` (UUID) | `slug`, `sortOrder` | Contextos do hub, `viewMode` (`bento`/`columns`/`focus`), `themeOverride`. |
| `groups` | `id` (UUID) | `workspaceId`, `[workspaceId+sortOrder]` | Seções dentro de um workspace, `isCollapsed`, `isRoutine`. |
| `items` | `id` (UUID) | `workspaceId`, `groupId`, `isDockPinned`, `[workspaceId+sortOrder]`, `*tags` | Tiles de apps (`subLinks`, `environments`, `size`, `note`, `iconConfig`, frecency) e widgets. |
| `inboxItems` | `id` (UUID) | `createdAt` | Links temporários aguardando triagem. |
| `scratchpads` | `id` (UUID) | `workspaceId`, `updatedAt` | Notas Markdown rápidas por workspace ou globais. |
| `searchEngines` | `id` (UUID) | `&prefix` (único) | Motores de busca para bangs (`!gh`, `!mdn`, `!yt`, `!g`, customizados). |
| `assets` | `id` (UUID) | `kind` (`icon` / `wallpaper`) | Imagens locais armazenadas como `Blob` (evita limite de 5 MB do `localStorage`). |

### 6.2 Contrato do `StorageAdapter`
Para manter a UI 100% desacoplada do mecanismo de persistência:

```ts
export interface StorageAdapter {
  readonly name: 'indexeddb' | 'file-vault';
  loadSnapshot(): Promise<HubSnapshot | null>;
  saveSnapshot(snapshot: HubSnapshot): Promise<void>;
  exportJSON(options: { includeAssets: boolean }): Promise<Blob>;
  importJSON(raw: unknown, mode: 'merge' | 'replace'): Promise<ImportReport>;
  getStorageUsage(): Promise<{ bytes: number; persistent: boolean }>;
}
```

---

## 7. Stack Recomendada e Estrutura de Pastas

### 7.1 Stack (100% Client-Side)
- **Core:** React 19 + Vite 6 + TypeScript (strict)
- **Estilos:** Tailwind CSS v4 + CSS Variables (escada de 4 superfícies + canais `*-rgb` + `--on-accent`)
- **Persistência Local:** Dexie.js (`IndexedDB`) + `BroadcastChannel` + File System Access API (Fase 2)
- **Estado & Busca:** Zustand + `useLiveQuery` + `cmdk` + `fuse.js` + Zod
- **Layout Interativo:** `@dnd-kit`
- **Ícones Offline:** conjunto próprio + subset local de `simple-icons` + gerador SVG de monogramas
- **Empacotamento & Deploy:** `vite-plugin-pwa` + Cloudflare Pages estático (custo zero)

### 7.2 Arquitetura de Diretórios

```text
src/
├── app/                    # Providers, boot anti-FOUC, BroadcastChannel e Persistent Storage
├── storage/
│   ├── adapter.ts          # Contrato StorageAdapter
│   ├── db.ts               # Schema Dexie.js + migrations versionadas
│   ├── indexeddb.ts        # Implementação padrão 100% local
│   ├── file-vault.ts       # (Fase 2) File System Access API (.json local)
│   └── crypto-backup.ts    # (Fase 3) AES-256-GCM via Web Crypto API
├── features/
│   ├── dock/               # Dock Global Fixo
│   ├── workspaces/         # Switcher, modos Bento/Colunas/Foco e CRUD
│   ├── grid/               # Tiles inteligentes, sub-rotas, ambientes e @dnd-kit
│   ├── command-palette/    # Ctrl+K, frecency, bangs e parser matemático seguro
│   ├── theming/            # Presets, tokens CSS, normalização de ícones e scrim
│   ├── import-export/      # Backup JSON, lembrete de backup e parser Bookmarks HTML
│   └── widgets/            # (Fase 2) Scratchpad, Inbox, Pomodoro, Relógio, Checklist
├── lib/
│   ├── icons-catalog.ts    # Mapeamento offline domínio -> SVG + gerador de monograma
│   ├── math-parser.ts      # Parser aritmético recursivo seguro (zero eval)
│   ├── validators.ts       # Schemas Zod compartilhados
│   └── url-guard.ts        # Normalização e sanitização de URLs
└── components/ui/          # DetailDrawer, ConfirmButton, ToastStack, ContextMenu
```

---

## 8. Plano de Implementação por Milestones

| Milestone | Requisitos Cobertos | Critério de Pronto (DoD) |
| :--- | :--- | :--- |
| **M1 — Fundação Local-First & Design System** | RF-01, RF-02, RF-03, RF-21, RF-22, RF-23, RNF-01..06 | App abre em `< 100ms` sem FOUC, troca presets/cores/densidade, persiste em `IndexedDB` e sincroniza entre 2 abas abertas. |
| **M2 — Workspaces, Dock & Tiles Inteligentes** | RF-08, RF-09, RF-10, RF-11, RF-13..17 | Usuário cria workspaces (*Bento* e *Colunas*), grupos e tiles com sub-rotas/ambientes, reordena no modo edição (`E`) e desfaz exclusões via Toast. |
| **M3 — Command Palette, Portabilidade & PWA** | RF-04, RF-05, RF-18..20, RNF-07 | `Ctrl+K` busca por frecency, executa bangs e calculadora segura; Export/Import JSON e Bookmarks HTML validados; PWA instalável offline. |
| **M4 — Vault Local, Widgets & Extensão (v1.5)** | RF-06, RF-12, RF-24..28 | Vínculo de arquivo Vault local funcionando, widgets offline ativos, rotinas em lote e extensão Manifest V3 para Nova Aba e abas abertas. |
| **M5 — Criptografia & Power User (v2.0)** | RF-07 | Exportação/importação `.hub.enc` com `AES-256-GCM` no navegador e templates prontos de workspace. |

---

## Anexo — Decisões de implementação (2026-12-27)

### Abordagens consideradas
1. Pasta `hub/` ao lado do painel do Discord: preserva os dois, mas mistura produtos.
2. Repositório novo: separação limpa, exige criar o repositório.
3. **Substituir o conteúdo deste repositório (escolhida por quem pediu).** O painel antigo fica no histórico do git.

### Decisões
- Anti-FOUC (RNF-03 × RNF-04): o script do `<head>` é externo e síncrono (`/boot.js`, em precache), não inline.
  Assim vale `script-src 'self'` puro, também na extensão MV3, que proíbe script inline.
- Zustand é a única fonte de leitura da UI; não usamos `useLiveQuery` (RNF-08).
- `saveSnapshot` grava apenas os registros alterados, para que abas não sobrescrevam dados umas das outras.
- Zod, Command Palette, ajustes e widgets ficam em chunks carregados sob demanda (RNF-02).
- Backups usam `schemaVersion: 3`, como no fluxo 5.5.
- Checklist e fusos do relógio ficam em `settings`.

### Identidade "Gaveta" (aprovada em 2026-12-27)
- Tema padrão `gaveta`: chumbo #161C1D, gaveta #222B2C, papel #E6E9E4, latão #D0A85C; verde #8DC3A0 só para o estado dos dados.
- IBM Plex Sans; Plex Mono para endereços. Fontes dentro do app.
- Plaqueta fixa com o estado real dos dados; ela também cumpre o lembrete de backup (RN-07).
- No Bento, `1x1` é uma linha e `2x1`/`2x2` são cards.
- Os cinco presets de RF-21 continuam disponíveis.

### Identidade "Gaveta", segunda fase (2026-12-27)
A primeira fase aplicou a paleta. Esta dá forma ao objeto: o hub é um arquivo de aço.
- **Grupo = gaveta.** Frente com porta-etiqueta de latão e puxador; clicar abre ou fecha. Fechada, mostra os ícones do que guarda.
- **Workspace = guia de fichário**, presa no topo do móvel e da tela ao rolar. Cada um tem uma cor (`--tab`): a guia ativa fica cheia, uma faixa separa as guias do móvel, e o móvel recebe 7% dela. A cor muda no menu ⋯ do workspace. O modo de visualização fica na mesma linha; no celular, só na edição.
- **App = pasta.** O ícone é uma pasta com aba na cor da marca (papel, se a marca for preta ou branca); `2x1` e `2x2` são a mesma pasta aberta, tingida com essa cor. `1x1` é uma linha sem caixa. Na interface: Pasta, Pasta grande e Linha.
- **Movimento** (`src/state/motion.ts` escolhe, `src/styles.css` anima): View Transitions nativas, sem biblioteca. Trocar de workspace desliza para o lado da guia; o que muda de lugar (visualização, tamanho, ordem, remover) desliza até a posição nova; telas saem pelo caminho por onde entraram. Até 280 ms, um clique no meio encerra a animação e chega ao botão, e sem suporte ou com `prefers-reduced-motion` a troca é imediata.
- **Pasta entreabre** com o cursor ou o foco e fecha ao clicar. É o único movimento decorativo.
- **Ícones da interface próprios** (`src/components/ui/icons.tsx`): grade de 24, contorno reto de 2 px e uma única peça cheia. Sem biblioteca de ícones; os símbolos das marcas continuam vindo do `simple-icons`.
- **Ambientes** são um seletor (só um vale por vez); **sub-rotas** são links (na interface, “atalhos”). Antes os dois tinham o mesmo desenho.
- **Adicionar no celular**: botão no rodapé, sem entrar na edição. O formulário sobe de baixo com endereço, nome e grupo; o resto fica em “Mais opções”. Dá para colar o link ou digitar o nome de um app conhecido.
- **Rodapé único**: estado dos dados e Dock, no lugar de duas barras sobrepostas ao conteúdo.
- **Edição**: renomear, rotina e excluir ficam no menu ⋯ do grupo e do workspace. Excluir workspace confirma na própria barra (RN-04).
- IBM Plex Sans Condensed nas etiquetas, guias, títulos e números. Plex Mono continua só nos endereços.
- O latão é a cor de destaque (`--accent`); papel e tinta são tokens de cada preset (`--paper`, `--ink`).
- O único movimento de marca é o da gaveta, sempre em resposta a um clique.
