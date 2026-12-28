# Relatório de Build — plano anual
Base remota: main, commit 0f67e860dc738bb0ff0c50d6eb3e71c9ac237054; cópia de fontes de texto obtida via GitHub, não checkout completo. Binários e arquivos SDD arquivados não foram recuperados. Sem CodeGraph disponível na árvore consultada.
- `npm test`: antes 282/282; depois 288/288, exit 0. Seis novos testes modelam importação, preservação, WIP, reimportação, inconsistências, sem plano e datas futuras.
- `npm run build:test`: exit 0; composição e sintaxe da fixture.
- `npm run test:browser`: não executou as asserções; CLI disponível não oferece comando test (exit não zero; error: unknown command 'test').
- Smoke Chromium via Playwright Python: não iniciou o navegador (binário /usr/lib/chromium/chromium ausente). Nenhuma inspeção visual ou PWA instalada confirmada.
- Plano pessoal JSON separado: validado pelo modelo, 36 itens em 7 frentes. Não incluir em commit público.
- Contrato de estado v3 permanece; metadados opcionais do plano e itens, sem limpeza de armazenamento ou migração destrutiva. Exportação JSON mantém as propriedades. A aplicação no navegador, sincronização entre dispositivos, restauração real e lifecycle físico ainda precisam de validação.
- Cache v109 derivado do manifesto. Sem troca de worker do aplicativo real.
## Ship
Pendente: aplicar patch ao checkout atual, revisar diff com alterações locais, executar testes Node e navegador, validar importação num perfil descartável e PWA offline e só depois obter autorização de commit/push/deploy. Nenhuma ação Git remota realizada.

## Revisão 2 · 2026-12-28

Implementação local em `codex/plano-2027-responsivo`, baseada em `04d2f8a` (main). O checkout de origem já tinha alterações e 2 commits locais, por isso foi mantido separado. O índice CodeGraph disponível foi consultado no checkout anterior. A nova árvore não tinha índice e foi lida diretamente, junto com AGENTS.md, README, documentação de armazenamento e de design, manifesto, composição e testes.

- AC1. O plano agora é carregado em Frentes. A rota anterior enviava o usuário para Hoje e deixava o painel em uma tela invisível. O seletor local e o diálogo mostram a prévia, cancelam sem gravar, distinguem falha e permitem nova tentativa. A gravação usa a barreira de substituição já existente do armazenamento.
- AC2. JSON real importado por seletor de arquivo em Chromium, com 36 itens em sete trilhas, três provas e limite total sete. No relógio do teste, dois itens foram iniciados. O JSON pessoal ficou no arquivo de origem. O cenário genérico confirma a reimportação sem duplicatas, notas separadas do plano e preservação de progresso.
- AC3. As leituras antigas continuam visíveis e disponíveis para sessões. Ficam fora da contagem e das sugestões do plano quando não estão vinculadas. Estudos e metas anteriores aparecem ao incluir o histórico da respectiva seção. Na prévia, usei esta limpeza reversível enquanto a exclusão definitiva aguarda definição do escopo. Nenhum dado real foi apagado.
- AC4. Corrigidos o tamanho mínimo do grid interno, a quebra do progresso, o grid móvel da navegação com três áreas e a posição do toast. Geometria testada em 320, 360, 390, 768 e 1280 px. Inspeção visual em Chromium de Frentes em 360 e 1280 px, Estudos e diálogo em 360 px.
- AC5. Manifesto v110. Teste da fonte de produção, no loopback, confirmou geração v110 do documento e do service worker, importação do plano e reabertura de Frentes em outra aba com rede offline. O formato de backup e os stores não mudaram. A abertura física do aplicativo instalado não foi testada.

### Validação

- `npm test`, 290 passaram, exit 0.
- `npm run build:test`, composição passou, exit 0.
- `npx playwright test tests/browser/focus-plan-flows.spec.js --retries=0 --workers=2 --reporter=list`, 6 passaram em Chromium desktop e mobile, exit 0, com APP_URL local.
- `npx playwright test tests/browser/focus-plan-flows.spec.js tests/browser/pwa-lifecycle-flows.spec.js --retries=0 --workers=1 --reporter=list`, 15 passaram, 11 skips previstos pelo perfil, 2 falharam, exit 1. Ambos os timeouts procuram a subvisão Capacidades sem ativar o modo Avançado. O mesmo comando filtrado para esses dois casos contra a árvore-base em `04d2f8a` reproduziu os dois timeouts no mesmo seletor. A validação direta do plano offline passou separadamente.
- `git diff --check`, exit 0. A prévia foi aberta no perfil Chrome, com o plano importado localmente e as sete trilhas visíveis. O aplicativo publicado estava com uma sessão de leitura em andamento e não recebeu alterações.

### Fechamento

A implementação e seus cenários passam nos testes focados. Ship formal permanece pendente enquanto os dois cenários legados de PWA falharem. A exclusão definitiva e a aplicação no PWA publicado aguardam decisão do usuário. Foi feito fetch de main e criado um worktree local de implementação e um de comparação da base, removido ao terminar os testes. Nenhum commit, push ou deploy nesta revisão.

## Revisão 3 · 2026-12-28

Busca, status e formato redesenhavam o grid sem o agrupamento feito em afterRender. O teste de regressão falhou antes do ajuste porque Focar desaparecia após buscar. A consolidação passou para afterGrid, depois da adição de ações. O modo da interface permanece em afterRender. As três ações visíveis cabem em uma linha em telas estreitas e o menu móvel abre acima da navegação, com itens de 44 px e retorno de foco com Escape. A geração v111 permite atualizar a prévia v110.

- `npm test`, 290 passaram, exit 0. `npm run build:test`, exit 0. `git diff --check`, exit 0.
- `npx playwright test tests/browser/focus-plan-flows.spec.js --retries=0 --workers=2 --reporter=list`, 8 passaram, exit 0, executados no servidor local com a composição da PWA. O novo cenário cobriu 320, 360, 765, 768, 1280 e 1536 px em tema escuro, busca nos três domínios, filtros e menu por teclado e ponteiro.
- `npx playwright test tests/browser/design-system-flows.spec.js --grep 'contrato central|estados de carregamento' --retries=0 --workers=2 --output=test-results/design-targeted --reporter=list`, 4 passaram, exit 0.
- Verificação local com o JSON pessoal, 29 cartões de leituras planejadas após os filtros, 29 menus presentes e nenhum controle sobreposto em 1450 px. Em 360 px, a primeira ação do menu recebeu foco e ponteiro sem obstrução. Após abertura offline, o plano manteve os 36 itens e a geração do documento coincidiu com a do service worker v111.
- Os dois timeouts legados da PWA documentados na revisão 2 foram reproduzidos na base sem estas mudanças. A verificação offline do plano passou separadamente. O usuário autorizou commit, push e abertura de PR a partir da branch local. O JSON pessoal e as capturas são externos ao commit.
