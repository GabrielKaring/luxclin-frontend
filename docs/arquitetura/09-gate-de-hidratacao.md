# 9. Gate de hidratação

## O problema

Um `<form>` sem `action` submete **nativamente** enquanto o React ainda não ligou o `onSubmit`: o
navegador navega para a própria URL por GET e serializa os campos na query string. Numa tela de
senha isso põe a credencial na barra de endereço, no histórico do navegador e no log de acesso do
servidor. Não é hipótese: é o comportamento padrão do HTML na janela entre o HTML chegar e o
JavaScript hidratar.

## As duas barreiras

Todo formulário que **existe no HTML do servidor** leva as duas:

1. `method="post"` no `<form>`, para que a submissão nativa não vire query string.
2. O botão de submit `disabled` até hidratar, via `useHydrated` de `@/shared/hooks/useHydrated`.

O botão desabilitado também bloqueia o Enter, porque a submissão implícita não dispara em botão
default desabilitado.

## O critério é estar no HTML do servidor

Não é "ser um formulário". O que dispensa o gate:

- **Tudo que depende de dado de query** está ausente do SSR. É por isso que o "Novo Cliente" do
  cabeçalho de `ClientsPage` é gateado e o do `LuxEmptyState`, no mesmo arquivo, não.
- **Formulário dentro de `Dialog.Portal`**: o portal do Radix renderiza `null` no servidor.

E o que **não pode** ser gateado:

- **Formulário com `action={serverAction}`**. Ele funciona sem JavaScript de propósito, e travá-lo
  quebraria o logout da tela `session-unavailable`.

## Botão de ação imediata

Botão que existe no SSR e não é submit (exportar, abrir drawer) leva só o `disabled={!hydrated}`:
sem ele o clique é aceito e engolido em silêncio.

O preço é um botão desabilitado e **sem explicação** até hidratar. Em conexão lenta o usuário vê um
controle morto e mudo. Trocar isso por um estado visual próprio é decisão de produto, não da regra.

## A premissa que pode mudar

O critério acima depende de o projeto **não** usar `HydrationBoundary` nem `prefetchQuery`. Se um
dia entrar prefetch de query, o dado passa a existir no HTML do servidor e a regra muda junto: o
gate volta a ser necessário nos controles que hoje dispensam.
