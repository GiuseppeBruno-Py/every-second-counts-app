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
