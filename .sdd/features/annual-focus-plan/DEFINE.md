# Plano anual com limite de WIP
## Necessidade
Concentrar Frentes, Hoje e planejamento semanal em um plano importado; estabelecer limite por frente e total; respeitar prazos sem perder histórico. Nenhum conteúdo pessoal no repositório.
## Aceitação
- Sem plano: comportamento anterior preservado.
- Importação JSON separada de restauração; valida tudo antes de modificar; mantém os dados existentes e os vínculos; identifica pelo ID do plano, chave do item ou título/alias inequívoco.
- Fora do plano: itens continuam acessíveis em Histórico; atividades não planejadas deixam de ser ativas.
- Cada lane tem capacidade definida, mais um teto global; ativação, reabertura e progresso não criam excesso de WIP. A conclusão libera vaga.
- Mostrar limites, prazo, início sugerido, validade; opção de reimportar e excluir apenas o modo de foco sem apagar registros.
- Plano e progresso continuam locais, em backup JSON e no fluxo normal de estado; testar modelo, composição e regressões.

## Revisão 2 · 2026-12-28

Mudança: tornar o plano acessível em Frentes, corrigir os cartões que cortam conteúdo em telas estreitas e manter a biblioteca anterior utilizável durante a troca de plano. Esta revisão atualiza os critérios de importação e apresentação. A evidência anterior continua registrada e não testa estes novos caminhos.

- AC1. Em Frentes, importar o JSON local por seletor de arquivo, revisar a quantidade de itens e confirmar ou cancelar. Arquivo inválido, cancelamento e falha de gravação preservam o estado durável anterior.
- AC2. Validar o plano pessoal de 36 itens e sete trilhas por importação real em perfil isolado. Prazos, validade, instruções descritivas e limites devem estar disponíveis. Reimportação mantém progresso e vínculos, sem criar cópias.
- AC3. Ao ativar o plano, manter a biblioteca de leituras acessível e utilizável. Estudos e metas fora do plano ficam acessíveis por Histórico e deixam de ocupar espaço nas listas padrão e no planejamento. Esta é a opção reversível da limpeza.
- AC4. Em 320, 360, 768 e 1280 px, manter ações e progresso dentro dos cartões, sem truncar informações de progresso e sem rolagem horizontal da página. No celular, a navegação usa as três áreas disponíveis.
- AC5. Validar o fluxo local-first, incluindo atualização e abertura offline em Chromium. O plano pessoal fica fora do repositório.

Clareza: 15/15. Usuário, contexto, objetivo, escopo e resultados verificáveis estão definidos. Uma exclusão permanente de dados reais fica condicionada à confirmação do recorte.

## Revisão 3 · 2026-12-28

O teste de largura anterior cobria a apresentação inicial. A imagem enviada mostra que as ações voltam a disputar uma única linha após a reconstrução da grade.

- AC4.1. Em Leituras, Estudos e Metas, alterar busca ou filtros preserva as ações principais e o menu Mais opções. Comparar limites das ações com as bordas de cada cartão, inclusive quando a página não apresenta rolagem horizontal.
- AC4.2. Confirmar no tema escuro e em largura de celular, tablet e desktop que o menu continua legível e dá acesso às ações do plano e ao histórico por teclado e ponteiro.
