# 7. Testes unitários com Jest

## A estratégia

A suíte do frontend é unitária: Jest com `next/jest`, ambiente jsdom e Testing Library. Ela roda sem
servidor, sem banco, sem build e sem porta aberta. O que se testa é o comportamento observável: o valor
que uma função devolve, a chamada HTTP que um hook dispara e o que ele faz com a resposta, o texto que
uma tela mostra em cada estado.

O alvo de cada teste é a regra, não o arquivo. As funções puras de `src/shared/lib`, `src/shared/api`
e `src/features/*/lib` concentram a maior parte das regras e rendem mais cobertura por linha. Hooks e
telas entram quando decidem algo que muda o que o usuário vê.

## Regra de volume

A meta é cobrir com teste que vale, não somar casos.

- Um caso por regra de comportamento.
- Dois casos que reprovam pelos mesmos motivos viram um.
- Não se testa o que o TypeScript já garante.
- Não se testa componente só para ver que renderiza.
- `test.each` só quando cada linha é uma regra diferente.

Caso redundante é achado de review.

## Onde ficam os testes

- **Testes:** ao lado do arquivo testado, em `src/`, com o sufixo `.test.ts` ou `.test.tsx`
  (`src/shared/lib/cpf.ts` e `src/shared/lib/cpf.test.ts`). O Jest só procura testes em `src/`.
- **Helpers:** fora de `src/`, em `tests/support/`.
  - `fetch.ts`: `mockFetch(routes)` troca o `fetch` global por um dublê que responde por método e
    caminho, devolve 404 para o que não foi declarado e registra as chamadas feitas.
  - `render.tsx`: `createTestQueryClient()` (sem retry), `queryWrapper(client)` para `renderHook` e
    `renderWithProviders(ui, { permissions, timezone })`, que monta a tela com TanStack Query, o fuso
    da clínica e as permissões.

O `jest.config.ts` fixa `TZ=UTC` antes de tudo, para que data e hora não dependam da máquina. O
`server-only` e o alias `@/` são resolvidos pelo próprio `next/jest`, sem mapper nem dublê.

## Cobertura mínima

O `jest.config.ts` exige **25% das linhas** de `src/` (`coverageThreshold`). Ficam fora da conta os
próprios testes, os `.d.ts` e `src/shared/types/**`. Abaixo do mínimo, `npm run test:coverage` termina
com erro mesmo com todos os testes verdes. O relatório sai em `coverage/lcov.info`, que é o mesmo
arquivo que o SonarCloud lê.

## Rodando local

```bash
npm test                                  # suíte inteira
npx jest src/shared/lib/cpf.test.ts       # um arquivo
npm run test:coverage                     # suíte inteira com cobertura e o mínimo de 25%
```

## Na CI (`.github/workflows/ci.yml`)

- **`Lint, Typecheck e Build`:** lint, typecheck e o build de produção.
- **`Testes unitários`:** `npm run test:coverage` e o upload do `coverage/lcov.info` como artifact.
  Reprova quando um teste falha ou quando a cobertura de linhas fica abaixo de 25%.
- **`SonarCloud Analysis`:** em pull request para a `develop` (fora de draft) e em push na `develop`,
  depois de `Testes unitários`. Baixa o `lcov` e roda o scan. No pull request, espera o quality gate
  (`sonar.qualitygate.wait=true`) e reprova quando ele reprova; o SonarCloud mostra a cobertura do
  código novo. No push da `develop`, o scan passa `-Dsonar.qualitygate.wait=false` e não espera o
  gate: a análise alimenta a visão geral do projeto com a cobertura total, e o job não fica vermelho
  pelo gate, porque o código já entrou. O plano gratuito só analisa a branch principal configurada no
  painel e os PRs para ela, por isso a branch principal no painel do SonarCloud tem de ser a `develop`
  (Administration > Branches and Pull Requests); se for a `main`, a análise do push na `develop` falha
  pelo plano gratuito. Pelo mesmo motivo, push na `main` e pull request para a `main` não rodam o
  Sonar: o PR de release só leva para a `main` o código que já passou pelo Sonar no PR para a
  `develop`.

Os três jobs são checks exigidos pela proteção da `develop` e da `main`. No pull request para a `main`,
o `SonarCloud Analysis` aparece como pulado, e job pulado conta como aprovado no check exigido.

No `sonar-project.properties`, fonte e teste ficam ambos em `src/`, separados pelo padrão
`src/**/*.test.ts` e `src/**/*.test.tsx`, e a cobertura ignora só os `.d.ts` e `src/shared/types/**`,
igual ao Jest.

## Quality gate do SonarCloud

O quality gate é o **Sonar way**, o padrão do SonarCloud. O plano gratuito não permite associar um gate
próprio ao projeto, então as condições são as dele e não se ajustam aqui.

O Sonar way olha só o código novo, e o que conta como novo depende do evento. No pull request, o gate
avalia o código novo do PR e bloqueia o merge quando reprova. No push na `develop`, avalia o código
novo da branch, pelo período de código novo configurado no painel, e só informa no painel: o job não
espera o resultado. O gate da `develop` pode reprovar por um acúmulo que nenhum PR isolado reprovaria:
PRs pequenos não são cobrados, a soma deles é.

Entre as condições, a que mais pesa no dia a dia é a de cobertura: **80% de cobertura no código
novo**, somando linhas e ramificações (o `lcov` do Jest leva os dois). Um PR pode reprovar pelos ramos
mesmo com todas as linhas novas cobertas. As demais
pedem nota A em segurança, confiabilidade e manutenibilidade no código novo, no máximo 3% de
duplicação nas linhas novas e todos os security hotspots revisados. PR com menos de 20 linhas novas
não é cobrado pelas condições de cobertura e de duplicação.

São duas contas diferentes:

| Mínimo | Sobre o quê | Quem cobra |
| --- | --- | --- |
| 25% | total de linhas de `src/` | `coverageThreshold` do `jest.config.ts`, no job `Testes unitários` |
| 80% | código novo (linhas e ramificações): do PR, que bloqueia o merge, e da `develop` no push, que só informa | quality gate Sonar way, no job `SonarCloud Analysis` |

Na prática, PR que muda código de produção traz teste cobrindo as linhas novas. Isso convive com a
regra de volume: a cobertura vem de um caso por regra, não de casos repetidos para somar linha.

## O que a suíte não cobre

- **Integração com o backend:** o `fetch` é sempre um dublê. A forma das respostas da API real não é
  verificada aqui.
- **Fluxo de ponta a ponta:** o caminho real entre o navegador, o middleware, os server components e
  as server actions do Next não é exercitado; cada parte só é testada isolada, quando é.
- **Regressão visual.**
