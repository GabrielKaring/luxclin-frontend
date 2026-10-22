# Inventário mobile das telas

Levantamento das 32 rotas do app a 320, 375 e 768px, com o que quebra em cada uma e o card que fica com a correção. As medições saíram do Chrome com emulação de celular (`isMobile` e `hasTouch`, `pointer: coarse` ativo), com 320x568, 375x667 e 768x1024. A 390x844 também foi medida a rolagem até o fim do conteúdo.

Fim do conteúdo, a 320, 375 e 390px: no painel, o `main` termina na altura da área visível (568, 667 e 844) e, rolado até o fim, o último conteúdo fica a 16px da borda de baixo (552, 651 e 828). Nas telas públicas, o documento rola até o fim do conteúdo. No portal, o fim fica acima da barra fixa do rodapé (ver "Portal do cliente"). A emulação não desenha a barra do navegador: o que se prova é que o shell segue a altura visível e que o fim é alcançável.

## Como ler

- **Papéis medidos:** `owner`, `admin`, `professional` e `receptionist` no painel, `client` no portal, e visitante sem sessão nas telas públicas. Os quatro papéis de equipe são da mesma clínica de desenvolvimento; o cliente tem acesso ao portal dessa clínica.
- **Alvo de toque:** elemento clicável visível menor que 44x44 com toque emulado: botão, link, item de menu, aba, interruptor, caixa de seleção e gatilho de seleção. Link dentro de uma frase é listado à parte, porque a regra de 44px não se aplica a link de texto corrido. Campo de texto e seleção nativa não entram nessa conta.
- **Rolagem horizontal:** além do `document.documentElement.scrollWidth`, foi medida a rolagem do `main` do painel. O shell do painel corta o que passa da largura (`overflow-hidden`) e o `main` rola sozinho, então uma tela pode passar na conta do documento e ainda rolar de lado dentro do `main`. As duas aparecem aqui.
- **Dados:** banco local com pouco conteúdo (dois pacientes, um procedimento, uma sala, um equipamento, um agendamento). Lista longa, agenda cheia e prontuário com atendimentos não foram exercitados. O cliente não tem agendamento nem histórico.
- **Rotas com token:** `reset-password`, `set-password`, `confirm-email-change`, `register/patient/confirm`, `onboarding` e `billing/return` foram medidas no estado que o app mostra sem token válido.
- **Coluna Card:** é o card que corrige as quebras da linha. Quebra de peça compartilhada (barra do topo do painel, `SelectTrigger`, interruptor, caixa de seleção) é da LUX-265 mesmo dentro de tela de outro card. Linha só com quebras de peça compartilhada leva LUX-265; linha que mistura as duas leva o card da tela, com a peça compartilhada marcada "LUX-265" no texto; linha sem quebra leva o card dono da tela. Rolagem aceita dentro de tabela não é quebra.
- **Card `LUX-265`:** é a base responsiva, a própria branch deste inventário. O que está atribuído a ela é shell ou peça compartilhada e se resolve aqui, antes dos cards de tela.

## Resumo por card

### LUX-265: base responsiva (esta branch)

- **Barra do topo do painel a 320px (todas as telas do painel, os quatro papéis):** o conteúdo do topo tem 359px numa barra de 320. O avatar fica cortado (331 a 359) e some da tela. Somam o menu (44px), o logo e o botão "Configure sua clínica" (202px). Pela largura antiga do botão de menu lida no código (32px, agora 44), o alvo de toque teria acrescentado 12px e, sem ele, o topo ainda passaria 27px; essa conta é inferida do código, não medida.
- **`SelectTrigger` (`select.tsx`):** 40px de altura. Ganhou a fonte de 16px no toque, mas não o alvo de 44px. Aparece nos filtros da agenda e de `/financial`.
- **Interruptor (`lux-toggle.tsx`):** 36x20. Aparece em `/procedures`, `/rooms`, `/rooms?tab=equipment` e na Equipe das configurações.
- **Caixa de seleção (`checkbox.tsx`):** 16x16. Aparece na matriz de permissões, nos dias de funcionamento e no aceite dos termos de `/register`.

Nenhuma regressão nas primitivas que já receberam o alvo de 44px: botão, item do menu lateral, botão "Sair", X do menu lateral e X do diálogo medem 44x44 com toque.

### LUX-266: entrada e primeiro acesso

- `/login`: botão "Mostrar senha" com 32x32; links "Esqueci a senha" (99x20) e "Sou paciente" (167x16) abaixo de 44 de altura.
- Todas as telas com o `AuthLayout` (`/login`, `/register`, `/register/patient`, `/forgot-password`, `/reset-password`, `/register/patient/confirm`): links do rodapé "Termos", "Privacidade" e "Ajuda" com 16px de altura.
- `/forgot-password`, `/reset-password` e `/register/patient/confirm`: link "Voltar para o login" com 112x16.
- Tour de configuração (abre sozinho no painel, nos quatro papéis de equipe): a 320px o balão encosta na borda direita; em todas as larguras, o X tem 32x28 e "Prosseguir" 92x31. Ver a seção própria abaixo.

### LUX-267: agenda, pacientes e prontuário

- `/patients/[id]/records` a 320px (owner, admin): o `main` rola de lado (362 para 320). O estado vazio do histórico e o cartão de alertas ficam com 346px numa coluna de 288, e o e-mail do paciente vaza o cartão.
- `/patients/[id]/records` a 320, 375 e 390px: as abas do prontuário rolam de lado e "Antes e depois" fica escondida, sem indicação de que há mais abas.
- `/patients/[id]` e `/patients/[id]/records`: links "Voltar para pacientes" (152x20) e "Voltar para o paciente" (156x20).
- `/patients`: o nome do paciente na lista é um link de 20px de altura (33x20 e 109x20 com os nomes do banco local).
- `/patients` a 320px: o placeholder da busca fica cortado ("Buscar por nome, CPF ou telefo").

### LUX-268: gestão e configurações

- `/settings?section=permissions` a 320, 375 e 390px: a matriz de permissões alarga o `main` para 703px. A página inteira rola de lado e o texto da seção fica cortado. A 768px cabe.
- `/settings` (seção Clínica e Equipe) a 320px, owner e admin: o `main` rola de lado (327 para 320 na Clínica, 326 na Equipe). Quem alarga é o conteúdo da seção, a coluna ao lado da navegação: a coluna fica com 311px (Clínica) e 310px (Equipe) numa largura útil de 288. Escondendo a navegação, a rolagem continua igual; escondendo o conteúdo da seção, some. Na Equipe, o que mais pesa é o cartão de usuário com o e-mail longo (`recepcao.inventario@luxclin.app.br`, 220px); na Clínica, o cartão "Dados da clínica" (311px). Na Permissões a mesma coluna fica com 687px, puxada pela tabela da matriz (685px). Profissional e recepcionista, que veem só Clínica e Segurança, não têm essa rolagem.
- Navegação das seções de `/settings`: rola dentro de si a 320 e a 375px (543 para 311 e 543 para 343 no owner; 427 para 311 e 343 no admin), sem alargar o `main`.
- `/settings`, todas as seções: os botões de seção ("Clínica", "Equipe", "Permissões", "Assinatura", "Segurança") têm 36px de altura.
- `/settings` (Clínica): as caixas dos dias de funcionamento não têm rótulo acessível. O tamanho delas é da caixa de seleção compartilhada (LUX-265).
- `/financial` a 320px: a navegação de período quebra em duas linhas, com "anterior" e "Mês" numa linha e "Ano" e "próximo" na outra.
- `/rooms` e `/rooms?tab=equipment` a 320px: as abas "Salas", "Equipamentos" e "Manutenções" rolam de lado.

### LUX-269: portal do cliente

- Topo do portal abaixo de 640px: o logo vira só o ícone, um link de 20x20. A 768px o link "Portal do cliente" tem 161x24.
- Topo do portal, todas as larguras: o nome do cliente é um link de 107x20 para o perfil.
- Navegação do portal a 768px: a barra deixa de ficar no rodapé e vira uma linha de links com 36px de altura ("Início", "Consultas", "Histórico", "Privacidade"). Abaixo de 640px, a barra do rodapé tem alvos de 44px ou mais.

### Para o Gabriel decidir

- **Achado fora do mobile (recepcionista):** em `/procedures`, `/rooms` e `/equipment` a API responde 403 para a recepcionista, e a tela mostra "O servidor não respondeu. Verifique a conexão e tente de novo." com "Tentar novamente", junto dos botões "Novo procedimento", "Nova sala" e "Agendar manutenção". A recepcionista não tem esses itens no menu; chega neles pela URL. Não é quebra de layout e não entra em nenhum dos quatro cards de tela.

## Tour de configuração

Abre sozinho no painel para os quatro papéis de equipe e volta a cada carga de página enquanto o tour não é concluído. O cliente não vê o tour.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Balão de 310px encostado na borda direita (10 a 320), sem margem desse lado. Botão de fechar com 32x28 e "Prosseguir" com 92x31. | LUX-266 |
| 375 | owner, admin, professional, receptionist | Botão de fechar com 32x28 e "Prosseguir" com 92x31. | LUX-266 |
| 768 | owner, admin, professional, receptionist | Botão de fechar com 32x28 e "Prosseguir" com 92x31. | LUX-266 |

## Rotas públicas

Com sessão, a recepcionista vai para `/dashboard` e o cliente para `/portal` em `/`, `/login`, `/register`, `/register/patient`, `/register/patient/confirm`, `/set-password` e `/onboarding`. As rotas que abrem com sessão estão marcadas em cada tabela.

### `/`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Redireciona para `/login`; ver `/login`. | LUX-266 |

### `/login`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | "Mostrar senha" 32x32; "Esqueci a senha" 99x20; "Sou paciente" 167x16; rodapé "Termos" 42x16, "Privacidade" 68x16, "Ajuda" 33x16. Link "Cadastre sua clínica" em frase (125x16). | LUX-266 |
| 375 | visitante | As mesmas da 320. | LUX-266 |
| 768 | visitante | As mesmas da 320. | LUX-266 |

Com sessão, `owner`, `admin`, `professional` e `receptionist` vão para `/dashboard`; `client` vai para `/portal`.

### `/register`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | visitante | Caixa de aceite dos termos 16x16, fora de um rótulo com área de 44px (caixa de seleção compartilhada, LUX-265); rodapé com 16px de altura. Links "Entrar", "Termos de uso" e "Política de privacidade" em frase. | LUX-266 |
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

Em todas as telas do painel a 320px vale a quebra da barra do topo (avatar cortado), atribuída à LUX-265 e não repetida em cada tabela. Sem sessão, toda rota do painel redireciona para `/login`; com a sessão do cliente, para `/portal`.

### `/dashboard`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Nenhuma própria. | sem card |
| 375 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 768 | owner, admin, professional, receptionist | Nenhuma. | sem card |

### `/appointments`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Filtros "Profissionais" e "Equipamentos" com 40px de altura (`SelectTrigger`). | LUX-265 |
| 375 | owner, admin | As mesmas da 320. | LUX-265 |
| 768 | owner, admin | As mesmas da 320. Visão de semana com um agendamento só; agenda cheia não foi exercitada. | LUX-265 |
| 320, 375, 768 | receptionist | Filtro "Filtrar por profissional" com 40px de altura (`SelectTrigger`). | LUX-265 |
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
| 320 | owner, admin | O `main` rola de lado (362 para 320): estado vazio do histórico e cartão de alertas com 346px numa coluna de 288; e-mail do paciente vaza o cartão. Abas rolam de lado (655 para 288) e escondem "Antes e depois". "Voltar para o paciente" 156x20. | LUX-267 |
| 375 | owner, admin | Abas rolam de lado (655 para 343). "Voltar para o paciente" 156x20. | LUX-267 |
| 768 | owner, admin | "Voltar para o paciente" 156x20. | LUX-267 |
| 320, 375 | professional | "Voltar para o paciente" 156x20. | LUX-267 |
| 768 | professional | "Voltar para o paciente" 156x20. A 390px as abas rolam de lado (467 para 358). | LUX-267 |
| 320, 375, 768 | receptionist | Tela "Sem permissão de acesso". "Voltar para o paciente" 156x20. | LUX-267 |

### `/procedures`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Interruptor "Procedimento ativo" 36x20 (`lux-toggle`). | LUX-265 |
| 375 | owner, admin | O mesmo da 320. | LUX-265 |
| 768 | owner, admin | O mesmo da 320. | LUX-265 |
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
| 320 | owner, admin, professional | Abas "Salas", "Equipamentos" e "Manutenções" rolam de lado (325 para 288). Interruptor "Sala ativa" 36x20 (`lux-toggle`, LUX-265; o profissional não vê). | LUX-268 |
| 375 | owner, admin | Interruptor 36x20 (`lux-toggle`). | LUX-265 |
| 768 | owner, admin | Interruptor 36x20 (`lux-toggle`). | LUX-265 |
| 375, 768 | professional | Nenhuma. | LUX-268 |
| 320 | receptionist | Abas rolam de lado (297 para 288). A tela abre em estado de erro (ver "Para o Gabriel decidir"). | LUX-268 |
| 375, 768 | receptionist | Nenhuma de layout; estado de erro. | LUX-268 |

### `/equipment`

Redireciona para `/rooms?tab=equipment`; medida na aba de equipamentos.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional | Abas rolam de lado (325 para 288). Interruptor "Equipamento ativo" 36x20 (`lux-toggle`, LUX-265; o profissional não vê). | LUX-268 |
| 375 | owner, admin | Interruptor 36x20 (`lux-toggle`). | LUX-265 |
| 768 | owner, admin | Interruptor 36x20 (`lux-toggle`). A tabela de equipamentos rola dentro do próprio quadro (883 para 734), rolagem aceita; ver "Rolagens horizontais aceitas". | LUX-265 |
| 375, 768 | professional | Nenhuma. | LUX-268 |
| 320 | receptionist | Abas rolam de lado (297 para 288). Estado de erro (ver "Para o Gabriel decidir"). | LUX-268 |
| 375, 768 | receptionist | Nenhuma de layout; estado de erro. | LUX-268 |

### `/financial`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Navegação de período quebra em duas linhas ("anterior" e "Mês" numa, "Ano" e "próximo" na outra). Seletores "Mês", "Ano" e "Filtrar por profissional" com 40px (`SelectTrigger`, LUX-265). Tabela do extrato rola dentro do quadro (758 para 286). | LUX-268 |
| 375 | owner, admin | Seletores com 40px (`SelectTrigger`). Tabela rola dentro do quadro (758 para 341), rolagem aceita. | LUX-265 |
| 768 | owner, admin | Seletores com 40px (`SelectTrigger`). Tabela rola dentro do quadro (758 para 734), rolagem aceita. | LUX-265 |
| 320, 375 | professional | Seletores "Mês" e "Ano" com 40px (`SelectTrigger`). Tabela rola dentro do quadro (625 para 286 e 341), rolagem aceita. | LUX-265 |
| 768 | professional | Seletores com 40px (`SelectTrigger`). | LUX-265 |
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
| 320 | owner, admin | Clínica: o `main` rola de lado (327 para 320); quem alarga é o conteúdo da seção (coluna de 311px), não a navegação. Equipe: o `main` rola de lado (326 para 320), puxado pelo cartão de usuário com e-mail longo, e a busca e os cartões passam da borda; interruptores 36x20 (`lux-toggle`, LUX-265). Permissões: a tabela da matriz alarga o `main` para 703px, a página rola de lado e o texto fica cortado; caixas 16x16 (`checkbox`, LUX-265). Assinatura (owner): nenhuma além dos botões de seção. Segurança: nenhuma além dos botões de seção. Em todas, botões de seção com 36px de altura; na Clínica, caixas dos dias de funcionamento 16x16 (`checkbox`, LUX-265) sem rótulo acessível. | LUX-268 |
| 375 | owner, admin | Permissões: matriz alarga o `main` para 703px. Navegação das seções rola dentro de si (543 para 343). Botões de seção com 36px; caixas 16x16 e interruptores 36x20 (LUX-265). | LUX-268 |
| 768 | owner, admin | Botões de seção com 36px; caixas 16x16 e interruptores 36x20 (LUX-265). A matriz cabe. | LUX-268 |
| 320, 375, 768 | professional, receptionist | Veem só Clínica e Segurança. Botões de seção "Clínica" (89x36) e "Segurança" (115x36); caixas dos dias 16x16 (`checkbox`, LUX-265) sem rótulo. | LUX-268 |

A 390px a matriz de permissões também alarga o `main` (703 para 390).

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

Quebras comuns às seis rotas, do topo e da navegação do portal:

| Largura | Quebras | Card |
|---|---|---|
| 320, 375 | Logo do topo é um link de 20x20 (só o ícone). Nome do cliente no topo é um link de 107x20. | LUX-269 |
| 768 | Link "Portal do cliente" com 161x24. Nome do cliente com 107x20. Links da navegação ("Início", "Consultas", "Histórico", "Privacidade") com 36px de altura. | LUX-269 |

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

Rolagens dentro de lista de abas, que não são tabela nem grade e por isso não entram como aceitas: ficam com o card da tela.

| Onde | Larguras | Observação |
|---|---|---|
| Abas do prontuário (`/patients/[id]/records`) | 320, 375, 390 | Esconde "Antes e depois" sem indicar que há mais abas. LUX-267. |
| Abas de salas e equipamentos (`/rooms`) | 320 | Passa de 9 a 37px da largura, conforme o papel. LUX-268. |
| Navegação das seções de `/settings` | 320, 375, 390 | Rola dentro de si (543 para 311 a 320 e 543 para 343 a 375, no owner). Não alarga o `main`. LUX-268. |
