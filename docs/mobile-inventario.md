# Inventário mobile das telas

Levantamento das 32 rotas do app a 320, 375 e 768px, com o que quebra em cada uma e o card que fica com a correção. As medições saíram do Chrome com emulação de celular (`isMobile` e `hasTouch`, `pointer: coarse` ativo), com 320x568, 375x667 e 768x1024. A 390x844 também foi medida a rolagem até o fim do conteúdo.

Fim do conteúdo, a 320, 375 e 390px: no painel, o `main` termina na altura da área visível (568, 667 e 844) e, rolado até o fim, o último conteúdo fica a 16px da borda de baixo (552, 651 e 828). Nas telas públicas, o documento rola até o fim do conteúdo. No portal, o fim fica acima da barra fixa do rodapé (ver "Portal do cliente"). A emulação não desenha a barra do navegador: o que se prova é que o shell segue a altura visível e que o fim é alcançável.

## Como ler

- **Papéis medidos:** `owner`, `admin`, `professional` e `receptionist` no painel, `client` no portal, e visitante sem sessão nas telas públicas. Os quatro papéis de equipe são da mesma clínica de desenvolvimento; o cliente tem acesso ao portal dessa clínica.
- **Alvo de toque:** elemento clicável visível menor que 44x44 com toque emulado: botão, link, item de menu, aba, interruptor, caixa de seleção e gatilho de seleção. Link dentro de uma frase é listado à parte, porque a regra de 44px não se aplica a link de texto corrido. Campo de texto e seleção nativa não entram nessa conta.
- **Rolagem horizontal:** além do `document.documentElement.scrollWidth`, foi medida a rolagem do `main` do painel. O shell do painel corta o que passa da largura (`overflow-hidden`) e o `main` rola sozinho, então uma tela pode passar na conta do documento e ainda rolar de lado dentro do `main`. As duas aparecem aqui.
- **Dados:** banco local com pouco conteúdo (dois pacientes, um procedimento, uma sala, um equipamento, um agendamento). Lista longa, agenda cheia e prontuário com atendimentos não foram exercitados. O cliente não tem agendamento nem histórico.
- **Rotas com token:** `reset-password`, `set-password`, `confirm-email-change`, `register/patient/confirm`, `onboarding` e `billing/return` foram medidas no estado que o app mostra sem token válido.
- **Coluna Card:** é o card que corrige as quebras da linha. Quebra de peça compartilhada (barra do topo do painel, `SelectTrigger`, interruptor, caixa de seleção) era da LUX-265 mesmo dentro de tela de outro card; todas foram resolvidas na base responsiva (LUX-265) e saíram das tabelas. Os alvos de toque de "Mostrar senha", dos botões de seção de `/settings`, dos botões do tour e do topo e da navegação do portal também foram resolvidos nela e saíram das tabelas, assim como a rolagem lateral do `main` em `/settings` e no prontuário. Linha sem quebra leva o card dono da tela. Rolagem aceita dentro de tabela não é quebra.
- **Card `LUX-265`:** é a base responsiva, o card que trouxe este inventário. O que está atribuído a ela é shell ou peça compartilhada e foi resolvido nela, antes dos cards de tela.

## Resumo por card

### LUX-265: base responsiva

- **Barra do topo do painel abaixo de 375px (todas as telas do painel, os quatro papéis), resolvido:** antes, o conteúdo do topo tinha 359px numa barra de 320 e o avatar ficava cortado (331 a 359); com mouse eram 347px, então o topo já passava da largura antes do alvo de toque. Abaixo de 375px, o botão "Configure sua clínica" fica só com o ícone e o ponto indicador, com 56x44 no toque, e o texto continua como nome acessível do botão. A 375px e acima o botão mostra o texto (202x44). Medido com toque no owner a 320, 360, 374 e 375px: o topo cabe em todas, o avatar fica inteiro e a margem direita é de 16px (avatar em 276 a 304 a 320, 316 a 344 a 360, 330 a 358 a 374 e 331 a 359 a 375). Admin, profissional e recepcionista medidos a 320 com o mesmo resultado. Com mouse, a 1280px, nada muda (202x32, margem direita de 28px). Com a configuração concluída, o botão já é só o ícone de ajuda.
- **`SelectTrigger` (`select.tsx`), resolvido:** com toque, o gatilho passa a ter 44px de altura (era 40). Medido nos filtros de `/appointments` e nos seletores "Mês", "Ano" e "Filtrar por profissional" de `/financial`, a 320, 375 e 768px. Com mouse, a 1280px, continua com 40px.
- **Interruptor (`lux-toggle.tsx`), resolvido:** o desenho continua 36x20, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nele. Medido em `/procedures`, `/rooms`, `/rooms?tab=equipment` e na Equipe das configurações, a 320, 375 e 768px.
- **Caixa de seleção (`checkbox.tsx`), resolvido:** o desenho continua 16x16, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nela. Medido na matriz de permissões, nos dias de funcionamento e no aceite dos termos de `/register`, a 320, 375 e 768px.
- **Botão "Mostrar senha" (`PasswordInput`), resolvido:** o desenho continua 32x32, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nele, dentro do espaço que o campo já reserva à direita. Medido em `/login` a 320, 375 e 768px pelo mesmo toque a 21,5px do centro. Com mouse, a 1280px, nada muda.
- **Botões de seção de `/settings` (`SettingsNav`), resolvido:** com toque, os botões passam a ter 44px de altura (eram 36). Medido no owner a 320, 375 e 768px, no admin a 375px e no profissional a 320px. Com mouse, a 1280px, continuam com 208x36.
- **Botões do balão do tour, resolvido:** com toque, o X passa a ter 44x44 (era 32x28), com o ícone no mesmo lugar do balão, e os botões do rodapé passam a ter 44px de altura: "Prosseguir" com 92x44 (era 92x31) e "Voltar", a partir do segundo passo, com 63x44. Medido no owner a 320, 375 e 768px e no admin a 768px. Com mouse, a 1280px, continuam com 32x28, 92x31 e 63x31. O balão encostado na borda a 320px continua com a LUX-266.
- **Topo e navegação do portal, resolvido:** com toque, o logo do topo passa a ter 44x44 abaixo de 640px (era 20x20) e 161x44 a 768px (era 161x24), com o ícone no mesmo lugar; o nome do cliente passa a ter 107x44 (era 107x20); e os links da navegação a 768px passam a ter 44px de altura (eram 36). O topo continua com 57px de altura. Medido no cliente a 320, 375 e 768px. Com mouse, a 1280px, nada muda.
- **Rolagem lateral do `main` no painel, resolvido:** a 320, 375 e 390px, nenhuma tela do painel rola de lado, nem o `main` nem o documento. Em `/settings`, a coluna do conteúdo da seção passa a encolher até a largura útil (288 a 320px), em vez de crescer até o conteúdo (311 na Clínica e 310 na Equipe). No cartão "Dados da clínica", "Salvar alterações" desce para baixo do título quando não cabe ao lado dele. Na Equipe, o e-mail longo (`recepcao.inventario@luxclin.app.br`) termina em reticências no cartão do usuário, com o endereço inteiro no `title`. Na Permissões, a matriz rola dentro do próprio quadro (685 para 286 a 320, 341 a 375 e 356 a 390), e o `main` deixa de rolar (era 703); ver "Rolagens horizontais aceitas". No prontuário, "Adicionar alerta" desce para baixo do título do cartão de alertas quando não cabe ao lado dele, e o e-mail do paciente quebra dentro do cartão do paciente, o mesmo de `/patients/[id]`. Medido nos quatro papéis de equipe a 320, 375, 390 e 768px: `main` e documento sem rolagem lateral e nenhum conteúdo para fora do seu quadro. Com mouse, a 1280px, nada muda: título e botão continuam na mesma linha nos dois cartões, e o e-mail do paciente cabe numa linha. A 1024px, o cartão "Dados da clínica" também continua com o título e o botão na mesma linha.

Como a área de toque do interruptor, da caixa e de "Mostrar senha" fica fora da caixa do elemento, a medida do tamanho do elemento continua dando 36x20, 16x16 e 32x32. A prova é o toque: um ponto a 21,5px do centro, acima, abaixo, à esquerda, à direita e nas diagonais, acerta o controle em todas as rotas acima. Nos dias de funcionamento, para o profissional e a recepcionista, o ponto à direita cai no rótulo do dia, que fica ao lado da caixa e está ligado a ela pelo `htmlFor`. Com mouse, a 1280px, nada muda.

Nenhuma regressão nas primitivas que já receberam o alvo de 44px: botão, item do menu lateral, botão "Sair", X do menu lateral e X do diálogo medem 44x44 com toque.

### LUX-266: entrada e primeiro acesso

- `/login`: links "Esqueci a senha" (99x20) e "Sou paciente" (167x16) abaixo de 44 de altura.
- Todas as telas com o `AuthLayout` (`/login`, `/register`, `/register/patient`, `/forgot-password`, `/reset-password`, `/register/patient/confirm`): links do rodapé "Termos", "Privacidade" e "Ajuda" com 16px de altura.
- `/forgot-password`, `/reset-password` e `/register/patient/confirm`: link "Voltar para o login" com 112x16.
- Tour de configuração (abre sozinho no painel, nos quatro papéis de equipe): a 320px o balão encosta na borda direita. Ver a seção própria abaixo.

### LUX-267: agenda, pacientes e prontuário

- `/patients/[id]/records` a 320, 375 e 390px: as abas do prontuário rolam de lado e "Antes e depois" fica escondida, sem indicação de que há mais abas.
- `/patients/[id]` e `/patients/[id]/records`: links "Voltar para pacientes" (152x20) e "Voltar para o paciente" (156x20).
- `/patients`: o nome do paciente na lista é um link de 20px de altura (33x20 e 109x20 com os nomes do banco local).
- `/patients` a 320px: o placeholder da busca fica cortado ("Buscar por nome, CPF ou telefo").

### LUX-268: gestão e configurações

- Navegação das seções de `/settings`: rola dentro de si a 320, 375 e 390px (543 para 288, 343 e 358 no owner; 427 para 288, 343 e 358 no admin), sem alargar o `main`.
- `/financial`: a navegação de período quebra em duas linhas. A 320px, "Mês anterior" e "Mês" ficam numa linha e "Ano" e "Próximo mês" na outra (owner, admin e profissional). A 375 e a 390px, "Próximo mês" cai sozinho na segunda linha (owner e profissional a 375, owner a 390).
- `/rooms` e `/rooms?tab=equipment` a 320px: as abas "Salas", "Equipamentos" e "Manutenções" rolam de lado.

### LUX-269: portal do cliente

- Nenhuma quebra pendente. O topo e a navegação do portal foram resolvidos na base responsiva (ver o resumo dela).

### Para o Gabriel decidir

- **Achado fora do mobile (recepcionista):** em `/procedures`, `/rooms` e `/equipment` a API responde 403 para a recepcionista, e a tela mostra "O servidor não respondeu. Verifique a conexão e tente de novo." com "Tentar novamente", junto dos botões "Novo procedimento", "Nova sala" e "Agendar manutenção". A recepcionista não tem esses itens no menu; chega neles pela URL. Não é quebra de layout e não entra em nenhum dos quatro cards de tela.

## Tour de configuração

Abre sozinho no painel para os quatro papéis de equipe e volta a cada carga de página enquanto o tour não é concluído. O cliente não vê o tour.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Balão de 310px encostado na borda direita (10 a 320), sem margem desse lado. | LUX-266 |
| 375, 768 | owner, admin, professional, receptionist | Nenhuma. | LUX-266 |

Com toque, o X tem 44x44 e os botões do rodapé têm 44px de altura em todas as larguras (ver o resumo da base responsiva).

## Rotas públicas

Com sessão, a recepcionista vai para `/dashboard` e o cliente para `/portal` em `/`, `/login`, `/register`, `/register/patient`, `/register/patient/confirm`, `/set-password` e `/onboarding`. As rotas que abrem com sessão estão marcadas em cada tabela.

### `/`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Redireciona para `/login`; ver `/login`. | LUX-266 |

### `/login`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | "Esqueci a senha" 99x20; "Sou paciente" 167x16; rodapé "Termos" 42x16, "Privacidade" 68x16, "Ajuda" 33x16. Link "Cadastre sua clínica" em frase (125x16). | LUX-266 |
| 375 | visitante | As mesmas da 320. | LUX-266 |
| 768 | visitante | As mesmas da 320. | LUX-266 |

Com sessão, `owner`, `admin`, `professional` e `receptionist` vão para `/dashboard`; `client` vai para `/portal`.

### `/register`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | Rodapé com 16px de altura. Links "Entrar", "Termos de uso" e "Política de privacidade" em frase. A caixa de aceite dos termos tem área de toque de 44x44 (ver o resumo da base responsiva). | LUX-266 |
| 375 | visitante | As mesmas da 320. | LUX-266 |
| 768 | visitante | As mesmas da 320. | LUX-266 |

### `/register/patient`

Medida com o id da clínica do seeder no parâmetro `clinic`.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | Rodapé com 16px de altura. Link "Entrar" em frase. | LUX-266 |
| 375 | visitante | As mesmas da 320. | LUX-266 |
| 768 | visitante | As mesmas da 320. | LUX-266 |

### `/register/patient/confirm`

Sem token: tela "Link não vale mais".

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | "Voltar para o login" 112x16; rodapé com 16px de altura. | LUX-266 |
| 375 | visitante | As mesmas da 320. | LUX-266 |
| 768 | visitante | As mesmas da 320. | LUX-266 |

Com sessão, os papéis de equipe vão para `/dashboard` e o cliente para `/portal`.

### `/forgot-password`

Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante, receptionist, client | "Voltar para o login" 112x16; rodapé com 16px de altura. | LUX-266 |
| 375 | visitante, receptionist, client | As mesmas da 320. | LUX-266 |
| 768 | visitante, receptionist, client | As mesmas da 320. | LUX-266 |

### `/reset-password`

Sem token: tela "Link não vale mais". Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante, owner, admin, professional, receptionist, client | "Voltar para o login" 112x16; rodapé com 16px de altura. | LUX-266 |
| 375 | visitante, owner, admin, professional, receptionist, client | As mesmas da 320. | LUX-266 |
| 768 | visitante, owner, admin, professional, receptionist, client | As mesmas da 320. | LUX-266 |

### `/set-password`

Sem token: cartão "Link inválido. Solicite um novo convite."

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | Nenhuma. | LUX-266 |
| 375 | visitante | Nenhuma. | LUX-266 |
| 768 | visitante | Nenhuma. | LUX-266 |

### `/confirm-email-change`

Sem token. Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |
| 375 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |
| 768 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |

### `/session-unavailable`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |
| 375 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |
| 768 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |

### `/onboarding`

Sem token: cartão "Abra o link que enviamos por e-mail". Com sessão de clínica já configurada, os papéis de equipe vão para `/dashboard` e o cliente para `/portal`.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | Nenhuma. | LUX-266 |
| 375 | visitante | Nenhuma. | LUX-266 |
| 768 | visitante | Nenhuma. | LUX-266 |

## Painel

Sem sessão, toda rota do painel redireciona para `/login`; com a sessão do cliente, para `/portal`.

### `/dashboard`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 375 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 768 | owner, admin, professional, receptionist | Nenhuma. | sem card |

### `/appointments`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Nenhuma. Filtros "Profissionais" e "Equipamentos" com 44px de altura. | LUX-267 |
| 375 | owner, admin | Nenhuma. | LUX-267 |
| 768 | owner, admin | Nenhuma. Visão de semana com um agendamento só; agenda cheia não foi exercitada. | LUX-267 |
| 320, 375, 768 | receptionist | Nenhuma. Filtro "Filtrar por profissional" com 44px de altura. | LUX-267 |
| 320, 375, 768 | professional | Nenhuma: o profissional não vê os filtros. | LUX-267 |

### `/patients`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, receptionist | Nome do paciente na lista é um link de 20px de altura (33x20 e 109x20). Placeholder da busca cortado ("Buscar por nome, CPF ou telefo"). | LUX-267 |
| 375 | owner, admin, receptionist | Link do nome com 20px de altura. | LUX-267 |
| 768 | owner, admin, receptionist | Link do nome com 20px de altura. | LUX-267 |
| 320, 375, 768 | professional | Nenhuma (lista vazia: só pacientes atendidos por ele). | LUX-267 |

### `/patients/[id]`

Medida com o paciente "teste" do banco local.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | "Voltar para pacientes" 152x20. | LUX-267 |
| 375 | owner, admin, professional, receptionist | A mesma da 320. | LUX-267 |
| 768 | owner, admin, professional, receptionist | A mesma da 320. | LUX-267 |

### `/patients/[id]/records`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Abas rolam de lado (655 para 288) e escondem "Antes e depois". "Voltar para o paciente" 156x20. | LUX-267 |
| 375 | owner, admin | Abas rolam de lado (655 para 343). "Voltar para o paciente" 156x20. | LUX-267 |
| 768 | owner, admin | "Voltar para o paciente" 156x20. | LUX-267 |
| 320, 375 | professional | "Voltar para o paciente" 156x20. | LUX-267 |
| 768 | professional | "Voltar para o paciente" 156x20. A 390px as abas rolam de lado (467 para 358). | LUX-267 |
| 320, 375, 768 | receptionist | Tela "Sem permissão de acesso". "Voltar para o paciente" 156x20. | LUX-267 |

### `/procedures`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | owner, admin | Nenhuma. Interruptor "Procedimento ativo" com área de toque de 44x44. | LUX-268 |
| 320, 375, 768 | professional | Nenhuma de layout. | LUX-268 |
| 320, 375, 768 | receptionist | Nenhuma de layout. A tela abre em estado de erro (ver "Para o Gabriel decidir"). | LUX-268 |

### `/professionals`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, receptionist | Nenhuma. | LUX-268 |
| 375 | owner, admin, receptionist | Nenhuma. | LUX-268 |
| 768 | owner, admin, receptionist | Nenhuma. | LUX-268 |
| 320, 375, 768 | professional | Nenhuma (tela "Sem permissão de acesso"). | LUX-268 |

### `/rooms`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional | Abas "Salas", "Equipamentos" e "Manutenções" rolam de lado (325 para 288). Interruptor "Sala ativa" com área de toque de 44x44 (o profissional não vê). | LUX-268 |
| 375, 768 | owner, admin | Nenhuma. | LUX-268 |
| 375, 768 | professional | Nenhuma. | LUX-268 |
| 320 | receptionist | Abas rolam de lado (297 para 288). A tela abre em estado de erro (ver "Para o Gabriel decidir"). | LUX-268 |
| 375, 768 | receptionist | Nenhuma de layout; estado de erro. | LUX-268 |

### `/equipment`

Redireciona para `/rooms?tab=equipment`; medida na aba de equipamentos.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional | Abas rolam de lado (325 para 288). Interruptor "Equipamento ativo" com área de toque de 44x44 (o profissional não vê). | LUX-268 |
| 375 | owner, admin | Nenhuma. | LUX-268 |
| 768 | owner, admin | Nenhuma. A tabela de equipamentos rola dentro do próprio quadro (883 para 734), rolagem aceita; ver "Rolagens horizontais aceitas". | LUX-268 |
| 375, 768 | professional | Nenhuma. | LUX-268 |
| 320 | receptionist | Abas rolam de lado (297 para 288). Estado de erro (ver "Para o Gabriel decidir"). | LUX-268 |
| 375, 768 | receptionist | Nenhuma de layout; estado de erro. | LUX-268 |

### `/financial`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Navegação de período quebra em duas linhas ("Mês anterior" e "Mês" numa, "Ano" e "Próximo mês" na outra). Seletores "Mês", "Ano" e "Filtrar por profissional" com 44px. Tabela do extrato rola dentro do quadro (758 para 286), rolagem aceita. | LUX-268 |
| 375 | owner, admin | Navegação de período quebra em duas linhas, com "Próximo mês" sozinho na segunda (medido no owner, também a 390). Tabela rola dentro do quadro (758 para 341), rolagem aceita. | LUX-268 |
| 768 | owner, admin | Nenhuma. Tabela rola dentro do quadro (758 para 734), rolagem aceita. | LUX-268 |
| 320 | professional | Navegação de período quebra em duas linhas ("Mês anterior" e "Mês" numa, "Ano" e "Próximo mês" na outra). Seletores "Mês" e "Ano" com 44px. Tabela rola dentro do quadro (625 para 286), rolagem aceita. | LUX-268 |
| 375 | professional | Navegação de período quebra em duas linhas, com "Próximo mês" sozinho na segunda. Tabela rola dentro do quadro (625 para 341), rolagem aceita. | LUX-268 |
| 768 | professional | Nenhuma. | LUX-268 |
| 320, 375, 768 | receptionist | Nenhuma (tela "Você não tem acesso ao módulo financeiro"). | LUX-268 |

### `/analytics`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Nenhuma. | LUX-268 |
| 375 | owner, admin | Nenhuma. | LUX-268 |
| 768 | owner, admin | Nenhuma. | LUX-268 |
| 320, 375, 768 | professional, receptionist | Nenhuma (tela "Sem permissão de acesso"). | LUX-268 |

### `/settings`

Uma rota com cinco seções; cada seção foi medida pelo parâmetro `section`. Papel sem acesso à seção pedida cai na seção Clínica.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Navegação das seções rola dentro de si (543 para 288 no owner, 427 para 288 no admin). Matriz de permissões rola dentro do próprio quadro, rolagem aceita. | LUX-268 |
| 375 | owner, admin | Navegação das seções rola dentro de si (543 para 343 no owner, 427 para 343 no admin). Matriz de permissões rola dentro do próprio quadro, rolagem aceita. | LUX-268 |
| 768 | owner, admin | Nenhuma. A matriz cabe. | LUX-268 |
| 320, 375, 768 | professional, receptionist | Nenhuma. Veem só Clínica e Segurança. | LUX-268 |

A 390px a matriz de permissões rola dentro do próprio quadro, e a navegação das seções rola dentro de si (543 para 358 no owner, 427 para 358 no admin).

Caixas de seleção e interruptores das seções têm área de toque de 44x44 em todas as larguras, e os botões de seção têm 44px de altura com toque (ver o resumo da base responsiva).

### `/billing`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Nenhuma. Admin, profissional e recepcionista veem "A assinatura é gerenciada pelo responsável". | LUX-268 |
| 375 | owner, admin, professional, receptionist | Nenhuma. | LUX-268 |
| 768 | owner, admin, professional, receptionist | Nenhuma. | LUX-268 |

O diálogo "Trocar de plano" foi medido a 320x568, 568x320 e 320x400: ver "Diálogo alto".

### `/billing/plans`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Nenhuma. | LUX-268 |
| 375 | owner, admin, professional, receptionist | Nenhuma. | LUX-268 |
| 768 | owner, admin, professional, receptionist | Nenhuma. | LUX-268 |

### `/billing/return`

Sem retorno de pagamento: o owner vai para `/dashboard`; admin, profissional e recepcionista veem "A assinatura é gerenciada pelo responsável". O cliente vai para `/portal`.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | admin, professional, receptionist | Nenhuma. | LUX-268 |
| 375 | admin, professional, receptionist | Nenhuma. | LUX-268 |
| 768 | admin, professional, receptionist | Nenhuma. | LUX-268 |

## Portal do cliente

Medido com o cliente da clínica de desenvolvimento, sem agendamento nem histórico. Com sessão de equipe, os quatro papéis vão para `/dashboard`; sem sessão, para `/login`.

Abaixo de 640px a navegação do portal fica numa barra fixa no rodapé, com alvos de 44px ou mais. Rolada a página até o fim, o último conteúdo fica acima da barra (472 para o topo da barra em 513, a 320x568; 571 para 612, a 375x667). Em nenhuma rota do portal a página ou o `main` rola de lado.

O topo e a navegação do portal não têm quebra nas seis rotas: com toque, o logo, o nome do cliente e os links da navegação a 768px têm 44px de altura ou mais (ver o resumo da base responsiva).

| Rota | Larguras | Papéis | Quebras próprias | Card |
|---|---|---|---|---|
| `/portal` | 320, 375, 768 | client | Nenhuma (estado sem agendamento). | LUX-269 |
| `/portal/appointments` | 320, 375, 768 | client | Nenhuma (lista vazia). | LUX-269 |
| `/portal/booking` | 320, 375, 768 | client | Nenhuma nos três passos (procedimento, data e horário, confirmação): a grade de horários cabe na largura, e "Voltar" e "Confirmar agendamento" têm 44px de altura. O agendamento não foi confirmado. | LUX-269 |
| `/portal/history` | 320, 375, 768 | client | Nenhuma (histórico vazio). | LUX-269 |
| `/portal/privacy` | 320, 375, 768 | client | Nenhuma. | LUX-269 |
| `/portal/profile` | 320, 375, 768 | client | Nenhuma. | LUX-269 |

## Diálogo alto

"Trocar de plano", aberto em `/billing` como owner, com um plano escolhido:

- 320x568: o diálogo tem 500px e cabe na tela, sem rolagem. X com 44x44 e "Confirmar troca" visíveis.
- 568x320 e 320x400 (diálogo mais alto que a tela): o diálogo fica com a altura da tela menos a margem e rola por dentro (439 para 286 e 498 para 366). Rolado ao fim, "Confirmar troca" fica visível e o toque acerta o botão; com a rolagem no topo, o X de 44x44 fica visível e o toque fecha o diálogo.

## Rolagens horizontais aceitas

| Onde | Larguras | Motivo |
|---|---|---|
| `/financial`, tabela do extrato de comissões | 320, 375, 768 | Tabela de cinco colunas (data, procedimento, profissional, valor cobrado, comissão) que não se lê empilhada; rola dentro do próprio quadro, e o resto da página fica parado. |
| `/rooms?tab=equipment`, tabela de equipamentos | 768 | Tabela de seis colunas (nome, modelo, número de série, sala, sessões, ocupação); rola dentro do próprio quadro. |
| `/settings?section=permissions`, matriz de permissões | 320, 375, 390 | Matriz de permissão por papel (685px), com uma caixa de seleção por papel em cada linha: empilhada, perde a comparação entre os papéis que é o motivo da tela. Rola dentro do próprio quadro (685 para 286 a 320, 341 a 375 e 356 a 390), o resto da página fica parado, e o cabeçalho dos papéis e a coluna das permissões, com o nome quebrando em linhas, continuam legíveis. A 768 cabe; a 1024, com a navegação ao lado, rola dentro do quadro (685 para 494), como já rolava antes. |

Rolagens dentro de lista de abas, que não são tabela nem grade e por isso não entram como aceitas: ficam com o card da tela.

| Onde | Larguras | Observação |
|---|---|---|
| Abas do prontuário (`/patients/[id]/records`) | 320, 375, 390 | Esconde "Antes e depois" sem indicar que há mais abas. LUX-267. |
| Abas de salas e equipamentos (`/rooms`) | 320 | Passa de 9 a 37px da largura, conforme o papel. LUX-268. |
| Navegação das seções de `/settings` | 320, 375, 390 | Rola dentro de si (543 para 288 a 320, 543 para 343 a 375 e 543 para 358 a 390, no owner; 427 no admin). Não alarga o `main`. LUX-268. |
