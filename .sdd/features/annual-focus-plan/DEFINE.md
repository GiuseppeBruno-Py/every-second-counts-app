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
