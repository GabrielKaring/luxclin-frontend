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

O desenvolvimento usa o Claude Code, assistente de programação da Anthropic, conduzido por um conjunto de agentes e travas mantido pelo autor (o processo está em [docs/metodologia.md](https://github.com/GabrielKaring/luxclin-backend/blob/main/docs/metodologia.md), no repositório do backend).

**O que o assistente faz:**

- lê o card e o código e monta o plano da tarefa, com os checkpoints;
- escreve o código de produção e os testes, em agentes separados;
- revisa o diff e roda os testes, em agentes que dão o veredito de cada checkpoint;
- sugere a mensagem de commit;
- abre o PR e redige a descrição quando o autor pede.

**O que fica com o autor:**

- escrever e aprovar o card no Jira e os critérios de aceite;
- aprovar o plano antes de qualquer código;
- decidir produto, escopo e exceções, inclusive quando o assistente para com uma pergunta;
- revisar o diff de cada checkpoint;
- fazer todo commit e push, decidir quando abrir o PR e fazer o merge.

O assistente não roda git de escrita. O autor responde por cada linha deste repositório.

Os commits não levam marca de coautoria do assistente, por regra do próprio processo: esta seção é o lugar onde o uso é declarado.

## Licença

Licença proprietária, todos os direitos reservados; ver [LICENSE](LICENSE).

## Metodologia

A metodologia de desenvolvimento do sistema inteiro está documentada no repositório do backend: [`docs/metodologia.md`](https://github.com/GabrielKaring/luxclin-backend/blob/main/docs/metodologia.md).
