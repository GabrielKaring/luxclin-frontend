# Licenças de terceiros

O código deste repositório é proprietário (ver [`LICENSE`](LICENSE) e [`AUTORIA.md`](AUTORIA.md)). Este documento lista o que vem de terceiros: as dependências diretas do npm, as licenças das dependências indiretas que pedem atenção e o código de terceiros versionado dentro do repositório.

## Dependências diretas

As 48 dependências declaradas no `package.json`, com a versão instalada pelo `package-lock.json` e a licença declarada pelo próprio pacote. A coluna "Uso" segue a seção do `package.json`: `dependencies` é produção, `devDependencies` é desenvolvimento (build, testes e lint, fora da aplicação publicada).

| Pacote | Versão | Licença | Uso |
|---|---|---|---|
| @hookform/resolvers | 5.2.2 | MIT | produção |
| @radix-ui/react-avatar | 1.1.11 | MIT | produção |
| @radix-ui/react-checkbox | 1.3.3 | MIT | produção |
| @radix-ui/react-dialog | 1.1.15 | MIT | produção |
| @radix-ui/react-dropdown-menu | 2.1.16 | MIT | produção |
| @radix-ui/react-label | 2.1.8 | MIT | produção |
| @radix-ui/react-popover | 1.1.15 | MIT | produção |
| @radix-ui/react-select | 2.2.6 | MIT | produção |
| @radix-ui/react-separator | 1.1.8 | MIT | produção |
| @radix-ui/react-slot | 1.2.4 | MIT | produção |
| @radix-ui/react-tabs | 1.1.13 | MIT | produção |
| @radix-ui/react-toast | 1.2.15 | MIT | produção |
| @radix-ui/react-tooltip | 1.2.8 | MIT | produção |
| @sentry/nextjs | 11.8.0 | MIT | produção |
| @tanstack/react-query | 5.100.11 | MIT | produção |
| class-variance-authority | 0.7.1 | Apache-2.0 | produção |
| clsx | 2.1.1 | MIT | produção |
| driver.js | 1.8.0 | MIT | produção |
| laravel-echo | 2.6.1 | MIT | produção |
| lucide-react | 0.487.0 | ISC | produção |
| next | 15.5.28 | MIT | produção |
| next-themes | 0.4.6 | MIT | produção |
| pusher-js | 8.6.0 | MIT | produção |
| react | 19.2.6 | MIT | produção |
| react-day-picker | 9.14.0 | MIT | produção |
| react-dom | 19.2.6 | MIT | produção |
| react-hook-form | 7.76.0 | MIT | produção |
| recharts | 3.10.1 | MIT | produção |
| server-only | 0.0.1 | MIT | produção |
| sonner | 2.0.7 | MIT | produção |
| tailwind-merge | 3.6.0 | MIT | produção |
| zod | 3.25.76 | MIT | produção |
| @tailwindcss/postcss | 4.3.0 | MIT | desenvolvimento |
| @testing-library/dom | 10.4.2 | MIT | desenvolvimento |
| @testing-library/jest-dom | 7.0.1 | MIT | desenvolvimento |
| @testing-library/react | 16.3.3 | MIT | desenvolvimento |
| @testing-library/user-event | 14.6.7 | MIT | desenvolvimento |
| @types/jest | 30.0.0 | MIT | desenvolvimento |
| @types/node | 20.19.41 | MIT | desenvolvimento |
| @types/react | 19.2.14 | MIT | desenvolvimento |
| @types/react-dom | 19.2.3 | MIT | desenvolvimento |
| eslint | 9.39.4 | MIT | desenvolvimento |
| eslint-config-next | 15.5.28 | MIT | desenvolvimento |
| jest | 30.5.2 | MIT | desenvolvimento |
| jest-environment-jsdom | 30.5.2 | MIT | desenvolvimento |
| postcss | 8.5.14 | MIT | desenvolvimento |
| tailwindcss | 4.3.0 | MIT | desenvolvimento |
| typescript | 5.9.3 | Apache-2.0 | desenvolvimento |

São 45 pacotes sob MIT, 2 sob Apache-2.0 (`class-variance-authority` e `typescript`) e 1 sob ISC (`lucide-react`). Todas são licenças permissivas: permitem o uso num produto proprietário, pedindo a preservação do aviso de copyright e do texto da licença, que acompanham cada pacote em `node_modules`.

## Como regenerar a lista

Com as dependências instaladas (`npm ci`), na raiz do repositório, com `npm` 8.16 ou mais novo (a versão que trouxe o `npm query`) e `jq`:

```bash
npm query ':root > *' \
  | jq -r --slurpfile pkg package.json '
      ($pkg[0].dependencies | keys) as $prod
      | map({uso: (if (.name | IN($prod[])) then "produção" else "desenvolvimento" end), name, version, license})
      | sort_by(.uso != "produção", .name)[]
      | "| \(.name) | \(.version) | \(.license // "não declarada") | \(.uso) |"'
```

O comando imprime as linhas da tabela acima, já ordenadas. Ele lê a licença que cada pacote instalado declara e classifica pelo `package.json`, e não pela marca `dev` do `npm query`: o npm marca como `dev` pacotes de produção que também aparecem na árvore de desenvolvimento (como `react` e `react-dom`), o que trocaria a coluna "Uso".

Para conferir as licenças das dependências indiretas, a fonte é o próprio `package-lock.json`:

```bash
jq -r '.packages | to_entries[] | select(.key != "") | .value.license // "não declarada"' package-lock.json | sort | uniq -c | sort -rn
```

## Licenças que pedem atenção

Nenhuma dependência direta tem licença restritiva. Entre as indiretas, a grande maioria é MIT, ISC, Apache-2.0 ou BSD, sozinhas ou combinadas entre si (como `victory-vendor`, sob `MIT AND ISC`); toda indireta com alguma licença fora dessas quatro está na tabela abaixo e estão registradas com o motivo de serem compatíveis com o uso do projeto. O Luxclin é oferecido como serviço (SaaS): o código e a imagem de produção não são entregues a terceiros, e nenhuma destas bibliotecas teve o código modificado.

| Licença | Pacotes | Chega por | Por que é compatível |
|---|---|---|---|
| LGPL-3.0-or-later (sozinha ou com Apache-2.0 e MIT) | `@img/sharp-libvips-*` (LGPL-3.0-or-later), `@img/sharp-win32-*` (Apache-2.0 AND LGPL-3.0-or-later) e `@img/sharp-wasm32` (Apache-2.0 AND LGPL-3.0-or-later AND MIT); opcionais, só o da plataforma é instalado | `next`, pelo `sharp`, para otimizar imagens no servidor | A libvips é uma biblioteca carregada dinamicamente pelo `sharp`, sem modificação e substituível; a LGPL permite esse uso em software proprietário. |
| FSL-1.1-Apache-2.0 | `sentry` (a CLI do Sentry) | `@sentry/nextjs`, pelos plugins de build | Roda só no build, para enviar os source maps ao Sentry; não vai para a aplicação publicada, e a FSL só restringe oferecer um produto concorrente ao do Sentry. |
| MPL-2.0 | `lightningcss` e os binários `lightningcss-*` | `@tailwindcss/postcss` (desenvolvimento e build do CSS) | Usado como ferramenta, sem modificação; a MPL só pede o código-fonte de arquivos dela que forem modificados e distribuídos. |
| MPL-2.0 | `axe-core` | `eslint-config-next` (desenvolvimento) | Só no lint, fora da aplicação publicada. |
| CC-BY-4.0 | `caniuse-lite` | `next`, diretamente, e as ferramentas de build pelo `browserslist` | São dados de compatibilidade de navegadores, usados no build; a licença pede atribuição, que fica neste registro. |
| BlueOak-1.0.0 | `glob`, `minimatch`, `minipass`, `path-scurry`, `lru-cache`, `jackspeak`, `package-json-from-dist` | `@sentry/nextjs` (build), `jest` e `eslint-config-next`, este pelo `@typescript-eslint/typescript-estree` (desenvolvimento) | Licença permissiva, equivalente à MIT. |
| Python-2.0 | `argparse` | `eslint` (desenvolvimento) | Licença permissiva; só no lint. |
| Unlicense | `tweetnacl` | `pusher-js`, no aviso em tempo real | Domínio público. |
| 0BSD | `tslib` | `next` (pelo `@swc/helpers`) e os componentes Radix (como `react-remove-scroll` e `aria-hidden`) | Permissiva, sem exigência de atribuição. |
| CC0-1.0, MIT-0, `(MIT OR CC0-1.0)` | `language-subtag-registry`, `@csstools/color-helpers`, `type-fest` | `eslint-config-next` e `jest-environment-jsdom` (desenvolvimento); `type-fest` pelo `@sentry/nextjs` (produção) e pelo `jest` (desenvolvimento) | Domínio público ou permissivas sem atribuição. |

## Código de terceiros dentro do repositório

| O quê | Onde | Licença | Origem |
|---|---|---|---|
| Primitivos de interface (`avatar`, `button`, `card`, `checkbox`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `select`, `separator`, `sheet`, `tabs`, `textarea`) | `src/shared/ui/primitives`, os arquivos listados (`<nome>.tsx`) | MIT | [shadcn/ui](https://ui.shadcn.com), adaptados ao design system do Luxclin |
| Fonte Plus Jakarta Sans (subconjunto latino) | `src/app/fonts/plus-jakarta-sans-latin.woff2` | SIL Open Font License 1.1 | [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) |

A MIT do shadcn/ui permite uso, modificação e redistribuição, inclusive em software proprietário. A SIL OFL 1.1 permite embutir a fonte na aplicação; o que ela proíbe é vender a fonte sozinha.
