# Notas técnicas do backend

## Concorrência no SQLite

O SQLite usa `transaction_mode=IMMEDIATE`: uma transação atômica obtém o bloqueio de escrita antes de ler vagas ou inscrições. Criação de inscrições, alteração de atividades, transições de status e exclusão administrativa de palestrantes são transacionais. A configuração vale para todas as transações `atomic` e pode aumentar a espera quando há muitas escritas simultâneas.

Na criação de inscrições, o banco aguarda o tempo configurado; se permanecer bloqueado, a API responde `503` com uma mensagem para tentar novamente. A restrição de unicidade de inscrições ativas continua no banco. O teste de concorrência em SQLite de arquivo verifica que duas requisições para a última vaga resultam em uma inscrição e uma rejeição.

Essas garantias se aplicam às operações da API e do Django Admin implementadas aqui, com o SQLite configurado. Alterações diretas pelo ORM, SQL ou outras ferramentas devem preservar as mesmas regras. A troca para outro banco exige revisar os bloqueios e executar novamente os testes concorrentes; `select_for_update` não funciona como bloqueio de linha no SQLite.

## Autenticação e administração

O login JWT continua recebendo `username` e `password`; o valor de `username` deve ser o e-mail. A API resolve esse e-mail para o usuário antes de autenticar, inclusive para administradores cujo nome de usuário seja diferente. O login próprio do Django Admin continua usando o nome de usuário do Django.

Inscrições são consultáveis no Django Admin, mas não podem ser criadas, excluídas ou alteradas ali. Use as ações da API para cancelamento, presença e avaliação. A exclusão de palestrantes é impedida quando deixaria uma atividade sem palestrante, inclusive na exclusão em lote do admin.
