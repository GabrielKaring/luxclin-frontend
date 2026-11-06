# Autoria

## Autor

Gabriel Karing.

## Contexto acadêmico

O Luxclin é um projeto acadêmico desenvolvido na Disciplina de Portfólio da Católica SC, em 2026. Este repositório é a aplicação web do sistema; a API e o serviço de ML estão nos repositórios [luxclin-backend](https://github.com/GabrielKaring/luxclin-backend) e [luxclin-ml-service](https://github.com/GabrielKaring/luxclin-ml-service).

## Originalidade

O código deste repositório é original, escrito para o Luxclin, com exceção das dependências declaradas em [`LICENCAS-TERCEIROS.md`](LICENCAS-TERCEIROS.md) e do código de terceiros versionado aqui dentro:

- os primitivos de interface listados a seguir, em `src/shared/ui/primitives` (`<nome>.tsx`): `avatar`, `button`, `card`, `checkbox`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `select`, `separator`, `sheet`, `tabs` e `textarea`. Eles partiram dos componentes do [shadcn/ui](https://ui.shadcn.com), sob a licença MIT, e foram adaptados ao design system do Luxclin; os componentes `lux-*` da mesma pasta são do projeto;
- a fonte `src/app/fonts/plus-jakarta-sans-latin.woff2` é a Plus Jakarta Sans, sob a SIL Open Font License 1.1.

## Uso de assistente de IA

O desenvolvimento usou o assistente Claude, da Anthropic, pelo Claude Code, com o plugin luxclin, que organiza o trabalho em agentes com papéis separados:

- **refino de cards:** o agente propõe e refina o texto do card e dos critérios de aceite, que só vai para o Jira depois do OK do autor; o assistente também escreve no Jira descrições e comentários de fechamento;
- **planejamento:** a partir do card, o agente investiga o código e propõe o plano, com os comportamentos a entregar e como cada um se prova;
- **implementação:** o agente escreve o código do plano, seguindo a arquitetura e as convenções documentadas no repositório;
- **review:** outro agente lê o diff contra o plano, as convenções e os critérios de aceite, e aponta os achados;
- **QA:** outro agente escreve e roda os testes, e confere cada critério de aceite contra o código.

Ficou com o autor: aprovar o card e os critérios de aceite, aprovar o plano, tomar as decisões de produto, revisar o diff, fazer os commits e fazer o merge. Nenhuma mudança entra no repositório sem passar por ele.

## Licença

Licença proprietária, todos os direitos reservados; ver [LICENSE](LICENSE).

## Metodologia

A metodologia de desenvolvimento do sistema inteiro está documentada no repositório do backend: [`docs/metodologia.md`](https://github.com/GabrielKaring/luxclin-backend/blob/main/docs/metodologia.md).
