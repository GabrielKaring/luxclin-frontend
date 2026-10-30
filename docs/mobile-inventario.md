# Inventário mobile das telas

Levantamento das 32 rotas do app a 320, 375 e 768px, com o que quebra em cada uma e o card que fica com a correção. As medições saíram do Chrome com emulação de celular (`isMobile` e `hasTouch`, `pointer: coarse` ativo), com 320x568, 375x667 e 768x1024. A 390x844 também foi medida a rolagem até o fim do conteúdo.

Fim do conteúdo, a 320, 375 e 390px: no painel, o `main` termina na altura da área visível (568, 667 e 844) e, rolado até o fim, o último conteúdo fica a 16px da borda de baixo (552, 651 e 828). Nas telas públicas, o documento rola até o fim do conteúdo. No portal, o fim fica acima da barra fixa do rodapé (ver "Portal do cliente"). A emulação não desenha a barra do navegador: o que se prova é que o shell segue a altura visível e que o fim é alcançável.

## Como ler

- **Papéis medidos:** `owner`, `admin`, `professional` e `receptionist` no painel, `client` no portal, e visitante sem sessão nas telas públicas. Os quatro papéis de equipe são da mesma clínica de desenvolvimento; o cliente tem acesso ao portal dessa clínica.
- **Alvo de toque:** elemento clicável visível menor que 44x44 com toque emulado: botão, link, item de menu, aba, interruptor, caixa de seleção e gatilho de seleção. Link dentro de uma frase é listado à parte, porque a regra de 44px não se aplica a link de texto corrido. Campo de texto e seleção nativa não entram nessa conta.
- **Rolagem horizontal:** além do `document.documentElement.scrollWidth`, foi medida a rolagem do `main` do painel. O shell do painel corta o que passa da largura (`overflow-hidden`) e o `main` rola sozinho, então uma tela pode passar na conta do documento e ainda rolar de lado dentro do `main`. As duas aparecem aqui.
- **Dados:** banco local com pouco conteúdo (dois pacientes, um procedimento, uma sala, um equipamento, um agendamento). Lista longa, agenda cheia e prontuário com atendimentos não foram exercitados. Na primeira medição, o cliente não tinha agendamento nem histórico; o portal foi medido de novo na LUX-269, com dados criados para isso e respostas ajustadas (ver "Portal do cliente"). O banco não tem paciente inativo, pedido LGPD, usuário inativo nem usuário sem perfil profissional aguardando ativação: esses estados foram medidos com a resposta da API ajustada no navegador, sem criar dado, e cada tabela diz qual estado é real e qual foi ajustado.
- **Rotas com token:** `reset-password`, `set-password`, `confirm-email-change`, `register/patient/confirm`, `onboarding` e `billing/return` foram medidas no estado que o app mostra sem token válido.
- **Coluna Card:** é o card que corrige as quebras da linha. Quebra de peça compartilhada (barra do topo do painel, `SelectTrigger`, interruptor, caixa de seleção) era da LUX-265 mesmo dentro de tela de outro card; todas foram resolvidas na base responsiva (LUX-265) e saíram das tabelas. Os alvos de toque de "Mostrar senha", dos botões de seção de `/settings`, dos botões do tour e do topo e da navegação do portal também foram resolvidos nela e saíram das tabelas, assim como a rolagem lateral do `main` em `/settings`, no prontuário e em `/patients/[id]`. Linha sem quebra leva o card dono da tela. Rolagem aceita dentro de tabela não é quebra.
- **Card `LUX-265`:** é a base responsiva, o card que trouxe este inventário. O que está atribuído a ela é shell ou peça compartilhada e foi resolvido nela, antes dos cards de tela.

## Resumo por card

### LUX-265: base responsiva

- **Barra do topo do painel abaixo de 375px (todas as telas do painel, os quatro papéis), resolvido:** antes, o conteúdo do topo tinha 359px numa barra de 320 e o avatar ficava cortado (331 a 359); com mouse eram 347px, então o topo já passava da largura antes do alvo de toque. Abaixo de 375px, o botão "Configure sua clínica" fica só com o ícone e o ponto indicador, com 56x44 no toque, e o texto continua como nome acessível do botão. A 375px e acima o botão mostra o texto (202x44). Medido com toque no owner a 320, 360, 374 e 375px: o topo cabe em todas, o avatar fica inteiro e a margem direita é de 16px (avatar em 276 a 304 a 320, 316 a 344 a 360, 330 a 358 a 374 e 331 a 359 a 375). Admin, profissional e recepcionista medidos a 320 com o mesmo resultado. Com mouse, a 1280px, nada muda (202x32, margem direita de 28px). Sem configuração pendente, o botão só aparece como o ícone de ajuda: enquanto o tour não foi concluído ou quando o progresso da clínica não carrega.
- **`SelectTrigger` (`select.tsx`), resolvido:** com toque, o gatilho passa a ter 44px de altura (era 40). Medido nos filtros de `/appointments` e nos seletores "Mês", "Ano" e "Filtrar por profissional" de `/financial`, a 320, 375 e 768px. Com mouse, a 1280px, continua com 40px.
- **Interruptor (`lux-toggle.tsx`), resolvido:** o desenho continua 36x20, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nele. Medido em `/procedures`, `/rooms`, `/rooms?tab=equipment` e na Equipe das configurações, a 320, 375 e 768px.
- **Caixa de seleção (`checkbox.tsx`), resolvido:** o desenho continua 16x16, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nela. Medido na matriz de permissões, nos dias de funcionamento e no aceite dos termos de `/register`, a 320, 375 e 768px.
- **Botão "Mostrar senha" (`PasswordInput`), resolvido:** o desenho continua 32x32, e com toque a área de toque passa a ser um quadrado de 44x44 centrado nele, dentro do espaço que o campo já reserva à direita. Medido em `/login` a 320, 375 e 768px pelo mesmo toque a 21,5px do centro. Com mouse, a 1280px, nada muda.
- **Botões de seção de `/settings` (`SettingsNav`), resolvido:** com toque, os botões passam a ter 44px de altura (eram 36). Medido no owner a 320, 375 e 768px, no admin a 375px e no profissional a 320px. Com mouse, a 1280px, continuam com 208x36.
- **Botões do balão do tour, resolvido:** com toque, o X passa a ter 44x44 (era 32x28), com o ícone no mesmo lugar do balão, e os botões do rodapé passam a ter 44px de altura: "Prosseguir" com 92x44 (era 92x31) e "Voltar", a partir do segundo passo, com 63x44. Medido no owner a 320, 375 e 768px e no admin a 768px. Com mouse, a 1280px, continuam com 32x28, 92x31 e 63x31. O balão encostado na borda a 320px foi resolvido na LUX-266.
- **Topo e navegação do portal, resolvido:** com toque, o logo do topo passa a ter 44x44 abaixo de 640px (era 20x20) e 161x44 a 768px (era 161x24), com o ícone no mesmo lugar; o nome do cliente passa a ter 107x44 (era 107x20); e os links da navegação a 768px passam a ter 44px de altura (eram 36). O topo continua com 57px de altura. Medido no cliente a 320, 375 e 768px. Com mouse, a 1280px, nada muda.
- **Rolagem lateral do `main` no painel, resolvido:** a 320, 375 e 390px, nenhuma tela do painel rola de lado, nem o `main` nem o documento. Em `/settings`, a coluna do conteúdo da seção passa a encolher até a largura útil (288 a 320px), em vez de crescer até o conteúdo (311 na Clínica e 310 na Equipe). No cartão "Dados da clínica", "Salvar alterações" desce para baixo do título quando não cabe ao lado dele. Na Equipe, o e-mail longo (`recepcao.inventario@luxclin.app.br`) termina em reticências no cartão do usuário, com o endereço inteiro no `title`. Na Permissões, a matriz rola dentro do próprio quadro (685 para 286 a 320, 341 a 375 e 356 a 390), e o `main` deixa de rolar (era 703). Isso valeu até a LUX-268: desde ela, abaixo de 768px a matriz mostra um papel por vez e não rola mais de lado (ver o resumo da LUX-268). No prontuário, "Adicionar alerta" desce para baixo do título do cartão de alertas quando não cabe ao lado dele, e o e-mail do paciente quebra dentro do cartão do paciente, o mesmo de `/patients/[id]`. Medido nos quatro papéis de equipe a 320, 375, 390 e 768px: `main` e documento sem rolagem lateral e nenhum conteúdo para fora do seu quadro. Com mouse, a 1280px, nada muda: título e botão continuam na mesma linha nos dois cartões, e o e-mail do paciente cabe numa linha. A 1024px, o cartão "Dados da clínica" também continua com o título e o botão na mesma linha.
- **Cartão do paciente em `/patients/[id]`, resolvido:** antes, com o paciente ativo, a nota "Inative o paciente para poder excluí-lo." alargava a caixa de ações do cartão para 759px, e o `main` rolava de lado a 640, 700 e 768px (800) e a 1024px (812 para 784). Com o paciente inativo, a caixa com "Excluir paciente" tinha 606px a 640px, e o `main` rolava de lado (647 para 640). Agora a nota não conta na largura da caixa, que fica com a largura dos botões (557px com a nota), e a caixa nunca passa da largura do cartão: quando não cabe numa linha, os botões quebram dentro dela. A coluna do nome tem no mínimo 256px de 640px para cima, e a caixa de ações só sobe para o lado do nome quando sobra esse espaço; senão fica embaixo, com a linha inteira do cartão. Sem esse mínimo, a caixa subia para o lado do nome e espremia a coluna até 17px, com o e-mail quebrado letra a letra e o nome por cima dos botões. Medido no owner e no admin, com toque e com mouse, a 320, 375, 639, 640, 700, 768, 900, 1024, 1100 e 1280px, com o paciente ativo, com o paciente inativo (resposta ajustada no navegador) e no prontuário: `main` e documento sem rolagem lateral, nenhum texto da coluna do nome por cima dos botões nem fora da coluna, e a nota inteira, numa linha, dentro da caixa e do cartão. Com o paciente ativo, a caixa fica embaixo do nome de 320 a 1100px (coluna do nome de 154 a 734px) e ao lado dele a 1280px (coluna de 273px, e-mail numa linha). Com o paciente inativo, fica embaixo em todas as larguras. No prontuário, com "Exportar PDF", nada muda: o botão fica ao lado do nome de 640px para cima, com a coluna de 318 a 694px.

Como a área de toque do interruptor, da caixa e de "Mostrar senha" fica fora da caixa do elemento, a medida do tamanho do elemento continua dando 36x20, 16x16 e 32x32. A prova é o toque: um ponto a 21,5px do centro, acima, abaixo, à esquerda, à direita e nas diagonais, acerta o controle em todas as rotas acima. Nos dias de funcionamento, para o profissional e a recepcionista, o ponto à direita cai no rótulo do dia, que fica ao lado da caixa e está ligado a ela pelo `htmlFor`. Com mouse, a 1280px, nada muda.

Nenhuma regressão nas primitivas que já receberam o alvo de 44px: botão, item do menu lateral, botão "Sair", X do menu lateral e X do diálogo medem 44x44 com toque.

### LUX-266: entrada e primeiro acesso

- **Link do topo das telas de entrada (`AuthLayout`), resolvido:** abaixo de 1024px, o topo mostra só o logo, e o link que dividia a linha com ele ("Cadastre sua clínica", "Entrar" ou "Voltar para o login") desce, centralizado, para logo abaixo do formulário. No login, a ordem abaixo do formulário é "Ainda não tem conta? Cadastre sua clínica" e depois "Sou paciente — criar conta". Nos avisos do cadastro de paciente ("Use o link da sua clínica" em `/register/patient` sem o parâmetro `clinic` e "Link não vale mais" em `/register/patient/confirm`), o link do topo não desce, porque o aviso já tem "Já tenho conta — entrar" (280x44 a 320): fica um link só para o login. A partir de 1024px, o link continua no topo à direita nessas telas também. Medido com toque a 320, 375, 390 e 768px em `/login`, `/register`, `/register/patient`, `/register/patient/confirm`, `/forgot-password` e `/reset-password`. Com mouse, a 1280px, nada muda: o link continua no topo à direita e "Sou paciente" logo abaixo do formulário, nas mesmas posições.
- **Links das telas de entrada com toque, resolvido:** em `/login`, "Esqueci a senha" passa a ter 99x44 (era 99x20), "Sou paciente" 167x44 (era 167x16) e "Cadastre sua clínica" 125x44 (era 125x16). "Voltar para o login" passa a ter 112x44 (era 112x16) e "Entrar" de `/register` e `/register/patient` 44x44 (era 38x16). No rodapé de todas as telas com o `AuthLayout`, "Termos" passa a ter 44x44 (era 42x16), "Privacidade" 68x44 (era 68x16) e "Ajuda" 44x44 (era 33x16), e o rodapé continua numa linha a 320px, com o texto do copyright centralizado na mesma altura do texto dos links. Medido a 320, 375, 390 e 768px. Com mouse, a 768 e a 1280px, os links continuam com 16px de altura e "Esqueci a senha" com 20px. Os links "Termos de uso" e "Política de privacidade" do aceite em `/register` continuam em frase.
- **Botão principal a 375x667, resolvido:** abaixo de 1024px, o respiro vertical em volta do formulário diminuiu de 32 para 24px, para que o login, com os links de 44px, caiba na tela sem rolar. O botão principal termina a 452px em `/login`, 433px em `/forgot-password`, 500px em `/reset-password` e 489px em `/set-password` (as duas últimas com token de teste, para mostrar o formulário). No cadastro, o botão é alcançável rolando.
- **Rolagem horizontal, resolvido:** a 320, 375 e 390px, nenhuma das 11 rotas públicas rola de lado (documento com `scrollWidth` igual à largura).
- **Primeiro acesso, resolvido:** na etapa de preferências, "Abre às" e "Fecha às" ficam um embaixo do outro abaixo de 640px, como o endereço da etapa da clínica. O primeiro acesso com token não foi aberto no navegador, porque o backend local não respondia na medição.
- **Balão do tour a 320px, resolvido:** o balão passa a ter 300px, de 10 a 310, com 10px de margem dos dois lados (era 310px, de 10 a 320). A 375 e a 768px continua com 320px, nas mesmas posições. Medido com o driver.js e o estilo do balão do app, com o alvo no lugar do menu, da ajuda e de um item do menu lateral. O painel com sessão não foi aberto, porque o backend local não respondia na medição.

### LUX-267: agenda, pacientes e prontuário

- **Como foi medido:** em 30/10/2026, no Chrome headless por DevTools, com toque a 320x568, 375x667, 390x844 e 768x1024 e com mouse a 1280x800, com o backend da develop e o front da branch, nos papéis owner, admin e profissional da base de desenvolvimento. A base tem três pacientes (Ana Souza, Beatriz Lima e Maria Aparecida dos Santos Oliveira, esta com o e-mail `maria.aparecida.dos.santos.oliveira@luxclin.app.br`), quatro agendamentos em 30/10, um deles em atendimento, com rascunho de registro, e um atendimento finalizado. A base não tem recepcionista nem pedido LGPD. O backend local não grava fotos (o envio devolve erro de armazenamento): as fotos da linha do tempo, da tela de atendimento e da comparação vieram de respostas ajustadas no navegador, com imagens de 600x800.
- **Resultado geral:** em `/dashboard`, `/appointments` (dia, semana, mês e as gavetas de novo agendamento, detalhes e edição), `/patients`, `/patients/[id]`, `/patients/[id]/records` (todas as seções que o papel vê) e `/appointments/[id]/session`, nos três papéis e nas cinco larguras, nem o documento nem o `main` rolam de lado, e nenhum elemento passa da borda.
- **Seções do prontuário abaixo de 768px, resolvido:** as abas, que rolavam de lado e escondiam "Antes e depois" a 320, 375 e 390px (655 para 288, 343 e 358), viram o seletor "Seção do prontuário", com 44px de altura e as seções que o papel vê: seis no owner e no admin, quatro no profissional (sem Financeiro e LGPD). A partir de 768px, as abas de antes, sem rolar.
- **Links de voltar, resolvido:** com toque, "Voltar para pacientes" passa a ter 152x44 (era 152x20) e "Voltar para o paciente" 156x44 (era 156x20). Com mouse, a 1280px, continuam com 20px de altura.
- **Nome do paciente em `/patients`, resolvido:** a área de toque é a linha da tabela ou o cartão inteiro (link esticado sobre ela), e não a caixa do texto: cartões de 288x87 ou mais a 320px e linhas de 736x61 a 768px. Um toque fora do texto, na mesma linha ou na linha da idade, abre o paciente.
- **Busca de `/patients`, resolvido:** o placeholder passa a ser "Nome, CPF ou telefone" (175px num campo de 238 a 320px; antes, "Buscar por nome, CPF ou telefo" cortado). O nome acessível do campo continua "Buscar paciente por nome, CPF ou telefone".
- **Barra da busca de 640 a 716px, resolvido:** a busca ficava com a largura toda e o filtro de situação ("Todos", "Ativos", "Inativos") encolhia de 225 para 163px, com "Inativos" saindo pela direita: o `main` rolava de lado (651 para 640 a 640px, 669 para 660 a 660px) e, de 681 a 716px, os botões saíam do próprio filtro. Agora o filtro fica com os 225px e a busca ocupa o resto até 448px (371px a 640, 412 a 681, 448 a 717). A 768, 1024 e 1280px, nada muda.
- **Tabela de `/patients` de 768 a 1279px, resolvido:** com o nome e o e-mail da Maria Aparecida dos Santos Oliveira, as colunas "Paciente" e "Contato" cresciam até o limite delas (356 e 324px), e a tabela ficava com 918px num quadro de 736 a 768px e de 728 a 1024px: rolava dentro do quadro, e "Última visita" e a seta só apareciam rolando. Abaixo de 1280px, o texto das duas colunas tem no máximo 176px e termina em reticências quando não cabe, com o texto inteiro no `title` (o nome continua inteiro também no nome acessível do link). A tabela passa a ter a largura do quadro, sem rolar: 736px a 768 e 728px a 1024, com "Última visita" e a seta visíveis. O nome da Maria fica com 122px e o e-mail com 176px, os dois em reticências; os nomes curtos não mudam. A 1280px, nada muda: as mesmas caixas de antes, com o nome e o e-mail inteiros (222 e 308px). Decisão do Gabriel em 30/10/2026. Medido no owner e no admin; abaixo de 768px, a lista em cartões só ganha o `title` e continua sem rolar de lado a 320 e a 375px.
- **Dados cadastrais de `/patients/[id]` com e-mail longo, resolvido:** a 320px, a coluna dos dados crescia até o e-mail (316px num espaço de 288) e o `main` rolava de lado (332 para 320); a 640px, com duas colunas, o e-mail passava da sua coluna e o `main` rolava (652 para 640). Agora a coluna fica na largura do espaço e o valor quebra quando não cabe: o e-mail fica em duas linhas a 320 e a 640px (288x39). A 375, 390, 768 e 1280px, nada muda: o e-mail cabe numa linha.
- **Aba LGPD, resolvido:** o botão "Registrar solicitação do paciente" desce para baixo do título e da descrição quando não cabe ao lado (texto com 220, 275 e 290px a 320, 375 e 390, antes 19px a 375); abaixo de 640px, o texto do pedido ocupa a largura do cartão e o botão de executar fica embaixo, com o selo "Pendente" na linha do tipo; no diálogo "Registrar solicitação do paciente", abaixo de 640px "Registrar solicitação" fica em cima de "Cancelar", os dois com a largura do diálogo, sem rolar de lado a 320 (288/288) e a 340px (308/308). Medido com a lista de pedidos ajustada no navegador, porque a base não tem pedido; nesta medição, com a lista vazia da base, a aba não rola de lado em nenhuma largura. A 768 e 1280px, como antes.
- **Mês em lista abaixo de 768px, resolvido:** a visão de mês mostra os dias que têm agendamento, em ordem, com os cartões da lista do dia e da semana; o mês vazio mostra o estado vazio, com "Novo agendamento" só para quem pode criar. A partir de 768px, a grade, sem rolar de lado de 768 a 1279px. Medido com os quatro agendamentos de 30/10 nas cinco larguras.
- **Filtros da agenda a 320px, sem quebra:** os controles quebram em linhas dentro dos 288px, com 44px de altura, e a legenda não força largura.
- **Gavetas da agenda, resolvido:** abaixo de 640px, as gavetas de novo agendamento, detalhes e edição ocupam a tela (320x568, 375x667 e 390x844), sem rolar de lado; os botões do rodapé ficam fora da área rolável, com 44px de altura (a 320, "Cancelar" e "Confirmar agendamento" um em cima do outro, 280x44). Com o teclado emulado pela altura do `visualViewport`, a gaveta acompanha a área visível e o rodapé fica acima do teclado; o teclado de verdade não foi aberto (o headless não tem). A 768px, gavetas de 440px (novo e detalhes) e 340px (edição).
- **Calendário e grade de horários, sem quebra:** no campo Data, o calendário cabe na tela a 320px (318x260, de 1 a 319, rolando por dentro na altura), com os dias e as setas de mês em 44x44 no toque; a 375 e a 768px, 318px de largura; a 1280px com mouse, 298x298 com dias de 40x40. A grade de horários, com os 19 horários livres de 31/10, não rola de lado: 3 colunas de 88x44 a 320px, 4 de 78x44 a 375px, 3 de 95x44 a 768px (gaveta de 340px) e 4 de 80x36 a 1280px. Escolher 31/10 no calendário preenche "31/10/2026" e fecha o calendário.
- **Tela de atendimento, resolvido:** a 768px, a tela fica numa coluna só, sem rolar de lado. "Finalizar atendimento" fica no fim da página, com 231x44, e rolado até o fim aparece inteiro dentro da área visível (de 980 a 1024 numa tela de 1024) e o toque acerta o botão. O status do salvamento fica no cabeçalho do registro, logo acima do campo da evolução: digitando com o campo no meio da tela, "Salvando…" e depois "Salvo às" com o horário (109x44) aparecem junto com o campo, inteiros e tocáveis. O mesmo a 320px ("Finalizar atendimento" com 288x44) e a 1280px. Corrigido: o campo de envio de fotos, invisível, alongava o documento além da tela (1421px numa tela de 1024 a 768, 1335 em 800 a 1280), e ao tocar no campo da evolução a página inteira subia 28px, levando o topo do painel para fora da tela. Agora o documento tem a altura da tela e o topo não se move. Ao abrir a tela, "Finalizar atendimento" e o campo da evolução ficam nas mesmas posições de antes, a 768 e a 1280px.
- **Miniaturas (CA 06):** em "Antes & depois", as miniaturas têm 120x120 em todas as larguras, inclusive a 320px. Na tela de atendimento, as fotos do registro ficam em coluna, com 248x331 a 320px. Na linha do tempo do prontuário e na "Última sessão" da tela de atendimento, as miniaturas têm 56x56 em todas as larguras e ficam como estão: a regra de pelo menos 96px a 320px vale só para "Antes & depois" (decisão do Gabriel em 30/10/2026).
- **Comparação de sessões (CA 07), resolvido:** abaixo de 768px, os dois lados ficam um embaixo do outro. Antes, a 320px, o diálogo tinha a altura da tela e os dois painéis eram espremidos nela: as fotos ficavam com 0px de altura e só apareciam o título e as abas "Antes" e "Depois". Agora o diálogo rola por dentro, e as fotos têm 243x324 a 320px, 296x395 a 375 e 310x414 a 390; rolado ao fim pelo toque, a segunda foto fica inteira dentro do diálogo. A 768 e a 1280px, os lados ficam lado a lado, e a posição e o tamanho de cada elemento do diálogo são os mesmos de antes (fotos de 305x630 e 550x456).
- **Entrada da tela (`RouteContent`):** durante os 160ms da entrada, o invólucro da tela tem `transform` (4px para baixo). Nenhuma das telas medidas tem elemento `fixed` dentro dele, em nenhum dos estados medidos (gavetas, diálogos, seletores e o calendário abrem por portal, fora do invólucro), então nada fixo muda de lugar na entrada.

### LUX-268: gestão e configurações

- **Como foi medido:** em 27/10/2026, no Chrome headless por DevTools, com toque a 320x568, 375x667, 390x844, 768x1024 e 1024x768 e com mouse a 1280x800 e, só na Equipe de `/settings`, também a 1440x900, com o backend da develop e o front da branch, nos papéis owner, admin e profissional da base de desenvolvimento. A base não tem recepcionista: o profissional, que por padrão não tem `resources.manage` nem `settings.manage-services`, fez o papel de quem não tem a permissão. A base não tem comissão: o extrato só foi visto no estado vazio.
- **Resultado geral:** em `/professionals`, `/rooms`, `/rooms?tab=equipment`, `/rooms?tab=maintenance`, `/procedures`, `/financial`, `/analytics`, `/billing`, `/billing/plans`, `/billing/return` e nas cinco seções de `/settings`, nos três papéis e nas seis larguras, nem o documento nem o `main` rolam de lado, e nenhum elemento do `main` passa da borda. A única exceção é a tabela de equipamentos, que rola dentro do próprio quadro (ver "Rolagens horizontais aceitas").
- **Ainda sem medição:** os cartões do extrato com comissão, a recepcionista, o profissional com `resources.manage` ou `settings.manage-services` e a Equipe com a resposta ajustada.
- **Matriz de permissões abaixo de 768px, resolvido no código:** a matriz mostra um papel por vez. No topo, o seletor "Papel", que começa no primeiro papel editável e marca "(alteração não salva)" no papel com rascunho; abaixo dele, o aviso com os outros papéis que têm alteração não salva. As permissões ficam em cartões por módulo, com o aviso do plano no módulo indisponível, cada uma com a sua caixa e o nome ao lado. "Salvar" fica fixo no pé da área rolável, com os mesmos erros de papel e de célula da tabela. Papel não editável aparece sem "Salvar", com o aviso de que não é editável. A partir de 768px, a tabela de antes. Deixa de ser rolagem aceita abaixo de 768px. De 768 a 1279px, sem a coluna das seções ao lado (ver a navegação das seções), a tabela ocupa a largura do conteúdo. Medido no owner: a 320, o seletor "Seção das configurações" e o seletor "Papel", com a tabela oculta, e, com o `main` rolado até o fim, "Salvar" visível de 480 a 524 numa tela de 568 (264x44); a 1024 com toque, o seletor de seções no topo e a matriz com 728 num quadro de 728, sem rolar; a 1280 com mouse, a coluna de cinco botões de seção ao lado e a matriz com 737 num quadro de 737. Deixa de ser rolagem aceita a 1024px.
- **Extrato de comissões abaixo de 768px, resolvido no código:** uma lista de cartões com procedimento, data, profissional (só para quem vê os relatórios), valor cobrado, comissão combinada e valor creditado, com carregamento, vazio (com e sem filtro de profissional) e o total ("Total" ou "Total desta página") num cartão no fim. A partir de 768px, a tabela de antes. De 768 a 1023px, as células e os cabeçalhos da tabela têm 12px de recuo lateral em vez de 16: pela conta, com a coluna do profissional (seis colunas), a tabela perde 48px e passa de 758 para 710, dentro dos 734 do quadro a 768 (largura do quadro na medição de antes da LUX-268). A partir de 1024px, o recuo de antes. Deixa de ser rolagem aceita a 768px. Medido no owner com a base sem comissão: a 768, o quadro tem 736 (não 734, como na conta) e a tabela ocupa os 736, só com a linha do vazio. A tabela com dados e os cartões com comissão seguem sem medição.
- **Navegação das seções de `/settings`, resolvido no código:** abaixo de 1280px, um seletor "Seção das configurações" com as seções que o papel vê; escolher troca a seção como antes. A partir de 1280px, a coluna de botões de antes. O seletor ia até 1024px na primeira rodada; passou a ir até 1280px para a matriz de permissões caber a 1024 sem a coluna ao lado. Medido no owner: o seletor a 320 e a 1024, e a coluna de cinco botões a 1280. Antes, a 320, 375 e 390px, a lista de botões rolava dentro de si (543 para 288, 343 e 358 no owner; 427 no admin).
- **Navegação de período de `/financial`, resolvido no código:** abaixo de 640px, os quatro controles ficam numa linha que ocupa a largura: "Mês anterior" e "Próximo mês" com 44px, "Ano" com 72px e "Mês" com o resto, 4px entre eles e 6px de recuo interno nos dois seletores. A partir de 640px, "Mês" com 160px e "Ano" com 112px, como antes. Antes, a 320px a navegação quebrava em duas linhas, e a 375 e a 390px "Próximo mês" caía sozinho na segunda. Conta feita numa réplica das classes com a fonte do app, a 288px de largura útil e com toque: o mês mais largo ("Novembro", 81px) cabe nos 116px de "Mês" sem reticências, e "2026" (40px) cabe em "Ano". Medido no owner, os quatro controles numa linha só, com 44px de altura: a 320, "Mês anterior" de 16 a 60, "Mês" de 64 a 180, "Ano" de 184 a 256 e "Próximo mês" de 260 a 304; a 375, 16 a 60, 64 a 235, 239 a 311 e 315 a 359; a 390, 16 a 60, 64 a 250, 254 a 326 e 330 a 374.
- **Abas de `/rooms` abaixo de 640px, resolvido no código:** as abas ficam só com o nome (o contador some), com 8px de recuo lateral, e dividem a largura. Na mesma réplica, a 288px, as três ocupam 288px sem rolar, com qualquer uma ativa. A partir de 640px, iguais a antes, com o contador. Antes, a 320px, rolavam de lado (325 para 288). Medido no owner a 320: a lista de abas tem 288 e rolagem de 288, sem rolar, com "Salas" de 58x44, "Equipamentos" de 116x44 e "Manutenções" de 110x44.
- **"Ver o que cada papel pode fazer", resolvido no código:** com toque, o link tem 44px de altura (era 200x16); com mouse, continua com a altura do texto. Medido no owner: 200x44 a 768 e a 1024 com toque, e 200x20 a 1280 e a 1440 com mouse.
- **Equipe de `/settings`, resolvido no código:** a lista de cartões passa a valer abaixo de 1280px (era abaixo de 768px), então a 768 e a 1024px a Equipe fica em cartões, com todas as ações à vista. A partir de 1280px, a tabela junta nome e e-mail na coluna "Usuário", com o e-mail embaixo do nome, em reticências quando passa de 320px e com o endereço inteiro no `title`; as colunas ficam "Usuário", "Papel", "Ativo" e "Ações". No cartão, o nome longo quebra linha, como na tabela, em vez de terminar em reticências; o e-mail continua em reticências, com o endereço inteiro no `title`. Antes, a tabela passava da largura do quadro a 768px (757 para 734 com os dados do banco, 828 para 734 com a resposta ajustada), a 1024px (673 e 690 para 494) e a 1280px (824 para 750 com a resposta ajustada), com botões além da borda. Medido no owner, com os dados da base: a 768 e a 1024 com toque, os cartões (8 usuários); a 1280 com mouse, a tabela com 737 num quadro de 737, e a 1440, com 897 num quadro de 897. Com a resposta ajustada, segue sem medição.
- **Planos de `/billing/plans`:** sem mudança no código. A grade já empilha abaixo de 640px. Medido no owner a 320: os planos numa coluna, cada um com "Assinar" de 248x44, e o documento com 320.

### LUX-269: portal do cliente

- Nenhuma quebra pendente. O topo e a navegação do portal foram resolvidos na base responsiva (ver o resumo dela). Na LUX-269, o portal foi medido de novo com dados, com a área segura do iPhone e a 390px, e os dois pontos abaixo foram resolvidos. Os dados usados em cada medição estão em "Portal do cliente".
- **Área segura do iPhone, resolvido:** só o portal declara `viewport-fit=cover`. A meta fica `width=device-width, initial-scale=1, viewport-fit=cover` nas seis rotas. O painel e as telas públicas continuam com `width=device-width, initial-scale=1`: medido em `/login`, `/register`, `/forgot-password`, `/dashboard`, `/appointments` e `/settings`, e em `/login` depois de "Sair" do portal sem recarregar a página. Pelo comportamento documentado do WebKit, sem a declaração o `env(safe-area-inset-bottom)` que a barra do rodapé já usava vale 0 no Safari; isso não foi medido num iPhone. Abaixo de 640px, o fim do conteúdo passa a somar o inset aos 96px de respiro. Medido a 390x844 com um inset de 34px embaixo (`Emulation.setSafeAreaInsetsOverride` do Chromium) nas seis rotas, com os dados reais e com a lista longa: a barra fica com 90px (56 mais 34), e, rolada a lista longa até o fim, o último conteúdo termina a 714, 40px acima do topo da barra (754), a mesma folga de sem inset (748 para 788). Antes da mudança, com o mesmo inset, a folga era de 6px (748 para 754). O Chromium aplica o inset emulado mesmo sem `viewport-fit=cover`: a emulação prova a conta, não o Safari, e a declaração é provada pela meta no HTML.
- **Paisagem com recorte lateral, resolvido:** com `viewport-fit=cover`, a página passa a ocupar a faixa do recorte em paisagem, e o portal tinha só 16px de recuo lateral dentro da largura máxima de 768px. A 812x375, com inset de 44px dos lados, o conteúdo do topo e do `main` começava a 38px da borda esquerda, dentro do recorte, e o "Voltar" do agendamento, por causa da margem negativa, a 30 (ícone a 42). Agora o topo e o conteúdo usam de cada lado o maior entre 16px e o inset daquele lado. Medido nas seis URLs do portal, todas no mesmo estado "perfil indisponível" (as seis mostram a mesma tela, ver o fim deste item), com 21px de inset embaixo: a 812x375 com 44px dos lados, a 844x390 e a 932x430 com 47px, o conteúdo do topo e do `main` começa a 66, 85 e 129px da borda esquerda e termina na mesma distância da direita, fora do recorte; o "Voltar" começa a 58, 77 e 121, com o ícone a 70, 89 e 133. Antes da correção, nas mesmas larguras, o conteúdo começava a 38, 54 e 98, e o "Voltar" a 30, 46 e 90. A partir de 640px a barra não é fixa, e o fim do conteúdo fica a 40px da borda de baixo, acima do inset de 21px. Sem inset lateral (a 320x568 e a 768x1024, a 390x844 com 34px embaixo e a 1280x800 com mouse), a posição e o tamanho de cada elemento do topo e do conteúdo ficam iguais aos de antes, e o fim do conteúdo segue com 96, 40, 130 e 40px. Essa medição foi feita sem o backend: o portal estava no estado "perfil indisponível", que usa o mesmo topo e o mesmo invólucro do conteúdo das outras telas, e o "Voltar" foi montado no `main` com as classes do botão "Voltar" do agendamento. Com o recuo somado à margem da largura máxima, a 932x430 o `main` fica com 674px em vez de 736; e, abaixo de 784px de largura com inset lateral, a margem negativa do "Voltar" leva a caixa dele até 8px para dentro do inset (sem fundo fora do hover). Nenhum iPhone com recorte tem paisagem abaixo de 812px, mas um Android com recorte de 360x780 fica, em paisagem, com 780px de largura, abaixo de 784: ali a margem da largura máxima é de 6px, e a caixa do "Voltar" entra 2px no inset (conta: 6 de margem, mais o recuo igual ao inset, menos os 8px da margem negativa; não medido). Isso afeta só o preenchimento do botão, sem fundo fora do hover; o ícone e o texto ficam fora do inset. Os dois pontos ficam como estão.
- **Avisos do portal no recorte lateral, resolvido:** os avisos (sonner) ficam fixos no canto superior direito, fora do invólucro do portal, a 24px da borda. Em paisagem com `viewport-fit=cover`, o fundo do aviso entrava no recorte da direita: a 812x375 com inset de 44px, o aviso terminava a 24px da borda (20px dentro do recorte), e a 844x390 e a 932x430 com 47px, também a 24px (23px dentro). Agora a distância de cada lado é o maior entre 24px e o inset daquele lado, e o aviso termina a 44, 47 e 47px da borda direita, fora do recorte. Abaixo de 600px o sonner usa a distância de celular, 16px, que não mudou: a 390x844 o aviso vai de 16 a 374, igual a antes. Fora do portal, `/login` sem sessão e `/dashboard` ficam iguais a antes a 812x375, 390x844 e 1280x800 (24px da borda direita a 812 e a 1280, 16px a 390); o painel e as telas públicas não declaram `viewport-fit=cover`, e, pelo comportamento documentado do WebKit, sem essa declaração o Safari entrega o inset lateral como 0; isso não foi medido num iPhone. Na emulação do Chromium, que aplica o inset mesmo sem a declaração, o aviso dessas duas telas também vai a 44px com o inset emulado. Medido sem o backend, com um aviso disparado no próprio componente do app, sem chamada à API.
- **E-mail longo em `/portal/profile`, resolvido:** antes, o e-mail `maria.aparecida.dos.santos.oliveira.portal@luxclin.app.br` ficava numa linha só, e a página rolava de lado (394 para 320, 375 e 390, e o `main` 378 para 288, 343 e 358). Agora o e-mail quebra dentro do cartão (256x39 a 320, 311x39 a 375 e 326x39 a 390, em duas linhas), e nem a página nem o `main` rolam de lado. A 768 e a 1280px, ele continua numa linha.
- **Agendamento a 320x568, sem quebra:** concluído com dado real nos três passos: procedimento, data e horário (91x50 cada horário) e confirmação. Com o teclado fechado, "Confirmar agendamento" (288x44) aparece sem rolar, de 453 a 497, acima da barra (topo em 512), e o toque no centro acerta o botão. Confirmado, o app volta para `/portal/appointments`. A 375x667, outro agendamento real teve o mesmo resultado (343x44, de 516 a 560, com a barra em 611).
- **Com mouse, a 1280px, nada muda:** nas seis rotas, nas duas abas de `/portal/appointments` e nos três passos do agendamento, todos os elementos visíveis do topo, da navegação e do `main` têm a mesma posição e o mesmo tamanho antes e depois da mudança, com o mesmo respiro de 40px no fim.

### Para o Gabriel decidir

- **Achado fora do mobile (recepcionista), resolvido no código:** em `/procedures`, `/rooms` e `/equipment` a API responde 403 para a recepcionista, e a tela mostrava "O servidor não respondeu. Verifique a conexão e tente de novo." com "Tentar novamente", junto dos botões "Novo procedimento", "Nova sala" e "Agendar manutenção". Agora a página confere a permissão antes de abrir a tela, como em `/professionals`: sem `settings.manage-services`, `/procedures` mostra o título e "Seu perfil não tem acesso aos procedimentos da clínica."; sem `resources.manage`, `/rooms` mostra o título e "Seu perfil não tem acesso às salas e aos equipamentos da clínica.", e `/equipment` cai nela pelo redirecionamento. Nos dois casos, sem chamar a API e sem os botões de criar. Medido com o profissional, que por padrão não tem as duas permissões: em `/procedures`, `/rooms`, `/rooms?tab=equipment` e `/rooms?tab=maintenance`, a tela de acesso negado ("Sem permissão de acesso"), sem "O servidor não respondeu", nas seis larguras; a mensagem nova foi conferida a 320 em `/procedures` e `/rooms`, e a ausência do botão de criar, a 320 em `/rooms`. A recepcionista segue sem medição, porque a base não tem esse papel.

## Tour de configuração

Abre sozinho no painel para os quatro papéis de equipe e volta a cada carga de página enquanto o tour não é concluído. O cliente não vê o tour.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | owner, admin, professional, receptionist | Nenhuma. | LUX-266 |

Com toque, o X tem 44x44 e os botões do rodapé têm 44px de altura em todas as larguras (ver o resumo da base responsiva).

Abaixo de 568px de altura (celular deitado), o balão fica com no máximo 256px de largura e a descrição rola por dentro a partir de quatro linhas e meia. Medido com toque a 568x320 e 667x375 em todos os passos do admin: o balão fica inteiro na tela, ao lado ou abaixo do item da gaveta, sem cobrir o item e sem botão sobre ele; antes, a 568x320, ele cobria o item em cinco dos dez passos e em Recomendações ao voltar do último. Em retrato (320x568 e 375x667) e a 1280x800, nada muda.

## Rotas públicas

Com sessão, a recepcionista vai para `/dashboard` e o cliente para `/portal` em `/`, `/login`, `/register`, `/register/patient`, `/register/patient/confirm`, `/set-password` e `/onboarding`. As rotas que abrem com sessão estão marcadas em cada tabela.

### `/`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Redireciona para `/login`; ver `/login`. | LUX-266 |

### `/login`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. | LUX-266 |

Com sessão, `owner`, `admin`, `professional` e `receptionist` vão para `/dashboard`; `client` vai para `/portal`.

### `/register`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. Links "Termos de uso" e "Política de privacidade" em frase. A caixa de aceite dos termos tem área de toque de 44x44 (ver o resumo da base responsiva). | LUX-266 |

### `/register/patient`

Medida com o id da clínica do seeder no parâmetro `clinic`.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. | LUX-266 |

### `/register/patient/confirm`

Sem token: tela "Link não vale mais".

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. | LUX-266 |

Com sessão, os papéis de equipe vão para `/dashboard` e o cliente para `/portal`.

### `/forgot-password`

Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante, receptionist, client | Nenhuma. | LUX-266 |

### `/reset-password`

Sem token: tela "Link não vale mais". Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |

### `/set-password`

Sem token: cartão "Link inválido. Solicite um novo convite."

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. | LUX-266 |

### `/confirm-email-change`

Sem token. Abre com e sem sessão.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |

### `/session-unavailable`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante, owner, admin, professional, receptionist, client | Nenhuma. | LUX-266 |

### `/onboarding`

Sem token: cartão "Abra o link que enviamos por e-mail". Com sessão de clínica já configurada, os papéis de equipe vão para `/dashboard` e o cliente para `/portal`.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | visitante | Nenhuma. | LUX-266 |

## Painel

Sem sessão, toda rota do painel redireciona para `/login`; com a sessão do cliente, para `/portal`.

### `/dashboard`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 375 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 768 | owner, admin, professional, receptionist | Nenhuma. | sem card |
| 390, 1280 | owner, admin, professional | Nenhuma. Medida de novo em 30/10/2026 a 320, 375, 390 e 768 com toque e a 1280 com mouse: documento e `main` sem rolar de lado. | sem card |

### `/appointments`

Medida de novo em 30/10/2026, com os quatro agendamentos de 30/10 da base, nas visões de dia, semana e mês e com as gavetas de novo agendamento, detalhes e edição abertas (ver o resumo da LUX-267).

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Nenhuma. Mês em lista, filtros em linhas dentro dos 288px, gavetas de 320x568 sem rolar de lado, calendário de 318px com dias de 44x44 e grade de horários em 3 colunas de 88x44. | LUX-267 |
| 375, 390 | owner, admin | Nenhuma. Mês em lista; gavetas de 375 e 390 de largura; grade em 4 colunas (78x44 a 375). | LUX-267 |
| 768 | owner, admin | Nenhuma. Mês em grade, sem rolar de lado; gavetas de 440px (novo e detalhes) e 340px (edição). | LUX-267 |
| 1280 | owner, admin | Nenhuma. Com mouse, nada muda: grade de horários em 4 colunas de 80x36 e calendário com dias de 40x40. | LUX-267 |
| 320, 375, 390, 768, 1280 | professional | Nenhuma: o profissional não vê os filtros nem "Novo agendamento", e a gaveta de detalhes não tem "Editar". | LUX-267 |
| 320, 375, 768 | receptionist | Nenhuma. Filtro "Filtrar por profissional" com 44px de altura. Não medida de novo: a base atual não tem recepcionista. | LUX-267 |

### `/patients`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional | Nenhuma. Resolvido: a área de toque do nome é o cartão inteiro (288x87 ou mais), e o placeholder da busca é "Nome, CPF ou telefone" (175px em 238). | LUX-267 |
| 375, 390 | owner, admin, professional | Nenhuma. A área de toque do nome é o cartão inteiro. | LUX-267 |
| 640 a 716 | owner | Nenhuma. Resolvido: o filtro de situação encolhia e o `main` rolava de lado (651 para 640 a 640px). | LUX-267 |
| 768, 1024 | owner, admin | Nenhuma. Resolvido: a área de toque do nome é a linha da tabela (736x61 a 768); com o nome e o e-mail longos, as colunas "Paciente" e "Contato" terminam em reticências, com o texto inteiro no `title`, e a tabela cabe no quadro (736 a 768 e 728 a 1024; antes rolava, 918 para 736). | LUX-267 |
| 768, 1024 | professional | Nenhuma. A mesma tabela, com os pacientes que ele atende: cabe no quadro (736 a 768 e 728 a 1024). | LUX-267 |
| 1280 | owner, admin, professional | Nenhuma. Com mouse, nada muda: busca de 448x40 e filtro de 225x40 nas mesmas posições (comparado no owner) e a tabela com as mesmas caixas de antes, nome e e-mail inteiros (comparado no owner e no admin). | LUX-267 |
| 320, 375, 768 | receptionist | Medida antes da correção: link do nome com 20px de altura. Não medida de novo: a base atual não tem recepcionista. | LUX-267 |

### `/patients/[id]`

Medida antes com o paciente "teste" do banco local, que está ativo: owner e admin veem a nota "Inative o paciente para poder excluí-lo." abaixo de "Inativar". O paciente inativo, com "Excluir paciente" no lugar de "Inativar" e sem a nota, foi medido com a resposta da API ajustada no navegador. Profissional e recepcionista não veem nem a nota nem o botão. Medida de novo em 30/10/2026 com a paciente Maria Aparecida dos Santos Oliveira, de nome e e-mail longos.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin, professional | Nenhuma. Resolvido: "Voltar para pacientes" com 152x44 (era 152x20) e o e-mail dos dados cadastrais quebrando dentro da coluna (o `main` rolava de 332 para 320). | LUX-267 |
| 375, 390 | owner, admin, professional | Nenhuma. "Voltar para pacientes" com 152x44. | LUX-267 |
| 640 | owner | Nenhuma. Resolvido: o e-mail passava da sua coluna e o `main` rolava (652 para 640). | LUX-267 |
| 768 | owner, admin, professional | Nenhuma. "Voltar para pacientes" com 152x44. | LUX-267 |
| 1280 | owner, admin, professional | Nenhuma. Com mouse, nada muda: "Voltar para pacientes" com 20px de altura e os dados cadastrais nas mesmas posições. | LUX-267 |
| 320, 375, 768 | receptionist | Medida antes da correção: "Voltar para pacientes" 152x20. Não medida de novo: a base atual não tem recepcionista. | LUX-267 |

A nota fica numa linha a 320 e a 375px (238 e 293px de largura). De 640px para cima, a caixa de ações tem a largura dos botões (557px), e a nota cabe nela; a caixa fica embaixo do nome até 1100px e ao lado dele a 1280px. Ver o cartão do paciente em `/patients/[id]` no resumo da LUX-265. Com o paciente inativo, nada rola de lado e a caixa fica embaixo do nome. No prontuário, o mesmo cartão do paciente, com "Exportar PDF" nas ações, cabe em todas as larguras medidas (320, 375, 639, 640, 700, 768, 900, 1024, 1100 e 1280px). "Excluir paciente" tem 154x44 com toque e 154x36 com mouse, a 1280px.

### `/patients/[id]/records`

Medida de novo em 30/10/2026 em todas as seções que cada papel vê, com a linha do tempo da Maria (um atendimento finalizado e um rascunho) e fotos ajustadas no navegador.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Nenhuma. Resolvido: as abas, que rolavam de lado (655 para 288) e escondiam "Antes e depois", viram o seletor "Seção do prontuário" com as seis seções; "Voltar para o paciente" com 156x44 (era 156x20). Miniaturas de "Antes & depois" com 120x120; comparação de sessões empilhada, com fotos de 243x324. | LUX-267 |
| 375, 390 | owner, admin | Nenhuma. Seletor de seções com as seis seções; comparação empilhada (fotos de 296x395 e 310x414). | LUX-267 |
| 768 | owner, admin | Nenhuma. As abas, sem rolar; comparação lado a lado, igual a antes. | LUX-267 |
| 1280 | owner, admin | Nenhuma. Com mouse, nada muda: as abas, "Voltar para o paciente" com 20px de altura e a comparação lado a lado com as mesmas caixas de antes. | LUX-267 |
| 320, 375, 390 | professional | Nenhuma. Seletor de seções com quatro seções (sem Financeiro e LGPD); "Voltar para o paciente" com 156x44. | LUX-267 |
| 768, 1280 | professional | Nenhuma. As quatro abas, sem rolar. | LUX-267 |
| 320, 375, 768 | receptionist | Medida antes da correção: tela "Sem permissão de acesso", "Voltar para o paciente" 156x20. Não medida de novo: a base atual não tem recepcionista. | LUX-267 |

#### Aba LGPD

Só owner e admin veem a aba; profissional e recepcionista não. O banco não tem pedido LGPD: a lista vazia é a do banco, e a lista com três pedidos (exportação pendente com observação, exclusão pendente e exportação concluída) foi medida com a resposta da API ajustada no navegador. O diálogo "Registrar solicitação do paciente" foi medido aberto e com o erro do canal, que o próprio formulário mostra sem enviar; o envio à API ficou bloqueado no navegador.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Nenhuma. Resolvido: com pedidos, o texto de cada pedido ocupa a largura do cartão (248px) e o botão de executar fica embaixo, com 248x44; antes, colunas de 71 e 56px ao lado do botão. Diálogo: "Registrar solicitação" em cima de "Cancelar", 248x44 cada, sem rolar de lado (288/288; antes 311 para 286). | LUX-267 |
| 375 | owner, admin | Nenhuma. Resolvido: título e descrição com 275px e "Registrar solicitação do paciente" na linha de baixo (antes, 19px ao lado do botão); o selo "Pendente" na linha do tipo. | LUX-267 |
| 768 | owner, admin | Nenhuma. | LUX-267 |

O cabeçalho espremido ia de 360 a 480px (título com 4, 19, 34, 58 e 124px a 360, 375, 390, 414 e 480); agora o botão desce para a linha de baixo enquanto não cabe ao lado. O diálogo rolava de lado também a 340px (311 para 306); agora tem 308/308. Na altura, o diálogo cabe a 320x568, e "Registrar solicitação", o X, "Executar exportação" e "Executar anonimização" têm 44px de altura com toque. Com mouse, a 1280px, nada quebra. Na medição de 30/10, com a lista vazia da base, a aba não rola de lado em nenhuma das cinco larguras.

### `/appointments/[id]/session`

Tela de atendimento, medida em 30/10/2026 com o agendamento da Maria em atendimento e o rascunho do registro, com as fotos do registro ajustadas no navegador.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 390 | owner, admin, professional | Nenhuma. "Finalizar atendimento" com a largura da coluna (288x44 a 320) no fim da página; fotos do registro em coluna (248x331 a 320). | LUX-267 |
| 768 | owner, admin, professional | Nenhuma. "Finalizar atendimento" com 231x44, inteiro na área visível rolado até o fim; o status do salvamento ("Salvando…", depois "Salvo às" com o horário, 109x44) aparece junto com o campo da evolução enquanto se digita. Resolvido: o documento ficava mais alto que a tela (1421 para 1024) e a página subia 28px ao tocar no campo. | LUX-267 |
| 1280 | owner, admin, professional | Nenhuma. Com mouse, "Finalizar atendimento" e o campo da evolução nas mesmas posições de antes; o documento passa a ter a altura da tela (era 1335 para 800). | LUX-267 |

### `/procedures`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320, 375, 768 | owner, admin | Nenhuma. Interruptor "Procedimento ativo" com área de toque de 44x44. | LUX-268 |
| 320, 375, 768 | professional | Sem `settings.manage-services`, que o papel não tem por padrão, a tela de acesso negado nas seis larguras da LUX-268, sem rolagem lateral; a mensagem nova foi conferida a 320 (ver "Para o Gabriel decidir"). Com a permissão dada ao papel pela matriz, a tela é a do owner e do admin, com o interruptor "Procedimento ativo"; a medição de antes registrou só "nenhuma quebra de layout", sem dizer se a tela abriu com dados, então esse caso também fica com a medição pendente. | LUX-268 |
| 320, 375, 768 | receptionist | Nenhuma de layout. A tela abria em estado de erro; resolvido no código, com a tela de acesso negado (ver "Para o Gabriel decidir"). Medição pendente: a base não tem recepcionista, e a tela sem a permissão foi medida no profissional. | LUX-268 |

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
| 320 | owner, admin | Abas "Salas", "Equipamentos" e "Manutenções" rolavam de lado (325 para 288); resolvido, só com o nome e dividindo a largura: no owner, a lista de abas tem 288 e não rola (ver o resumo da LUX-268). Interruptor "Sala ativa" com área de toque de 44x44. | LUX-268 |
| 375, 768 | owner, admin | Nenhuma. | LUX-268 |
| 320, 375, 768 | professional | Sem `resources.manage`, que o papel não tem por padrão, a tela de acesso negado nas seis larguras da LUX-268, sem rolagem lateral, também em `?tab=maintenance`; a mensagem nova e a ausência do botão de criar foram conferidas a 320 (ver "Para o Gabriel decidir"). Com a permissão dada ao papel pela matriz, a tela é a do owner e do admin, com o interruptor "Sala ativa"; esse caso fica com a medição pendente. | LUX-268 |
| 320, 375, 768 | receptionist | Abas rolavam de lado a 320 (297 para 288) e a tela abria em estado de erro; resolvido no código, com a tela de acesso negado no lugar das abas (ver "Para o Gabriel decidir"). Medição pendente: a base não tem recepcionista, e a tela sem a permissão foi medida no profissional. | LUX-268 |

### `/equipment`

Redireciona para `/rooms?tab=equipment`; medida na aba de equipamentos.

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Abas rolavam de lado (325 para 288); resolvido, a lista de abas tem 288 e não rola (medida em `/rooms` no owner). Interruptor "Equipamento ativo" com área de toque de 44x44. | LUX-268 |
| 375 | owner, admin | Nenhuma. | LUX-268 |
| 768, 1024 | owner, admin | Nenhuma. A tabela de equipamentos rola dentro do próprio quadro (855 para 736 a 768 e 855 para 728 a 1024), rolagem aceita; ver "Rolagens horizontais aceitas". | LUX-268 |
| 320, 375, 768 | professional | Sem `resources.manage`, que o papel não tem por padrão, a tela de acesso negado de `/rooms` nas seis larguras da LUX-268, sem rolagem lateral; a mensagem nova e a ausência do botão de criar foram conferidas a 320 em `/rooms` (ver "Para o Gabriel decidir"). Com a permissão dada ao papel pela matriz, a tela é a do owner e do admin, com o interruptor "Equipamento ativo"; esse caso fica com a medição pendente. | LUX-268 |
| 320, 375, 768 | receptionist | Abas rolavam de lado a 320 (297 para 288) e a tela abria em estado de erro; resolvido no código, com a tela de acesso negado de `/rooms` (ver "Para o Gabriel decidir"). Medição pendente: a base não tem recepcionista, e a tela sem a permissão foi medida no profissional. | LUX-268 |

### `/financial`

| Largura | Papéis | Quebras | Card |
|---|---|---|---|
| 320 | owner, admin | Navegação de período quebrava em duas linhas e a tabela do extrato rolava dentro do quadro (758 para 286); resolvido, com a navegação numa linha (medida no owner, de 16 a 304). A 320 foram medidos a página sem rolagem lateral e o texto do vazio; que o extrato fica em cartões abaixo de 768px é dedução do código (`CommissionCardList.tsx`), e os cartões com comissão seguem com a medição pendente (ver o resumo da LUX-268). Seletores "Mês", "Ano" e "Filtrar por profissional" com 44px. | LUX-268 |
| 375 | owner, admin | Navegação de período quebrava em duas linhas, com "Próximo mês" sozinho na segunda (também a 390), e a tabela rolava dentro do quadro (758 para 341); resolvido, com a navegação numa linha no owner (16 a 359 a 375 e 16 a 374 a 390). Cartões com comissão, medição pendente. | LUX-268 |
| 768 | owner, admin | Tabela rolava dentro do quadro (758 para 734); resolvido no código, com 12px de recuo nas células de 768 a 1023px (ver o resumo da LUX-268). Medido no owner, com a base sem comissão: o quadro tem 736 (o 734 acima é da medição de antes) e a tabela ocupa os 736, só com a linha do vazio; com dados, medição pendente. | LUX-268 |
| 320 | professional | Navegação de período quebrava em duas linhas e a tabela rolava dentro do quadro (625 para 286); resolvido no código, com a navegação numa linha e o extrato em cartões. Medido sem rolagem lateral do documento nem do `main`; a posição da navegação foi tomada só no owner, e os cartões com comissão seguem com a medição pendente. Seletores "Mês" e "Ano" com 44px. | LUX-268 |
| 375 | professional | Navegação de período quebrava em duas linhas, com "Próximo mês" sozinho na segunda, e a tabela rolava dentro do quadro (625 para 341); resolvido no código. Medido sem rolagem lateral; a posição da navegação foi tomada só no owner, e os cartões com comissão seguem com a medição pendente. | LUX-268 |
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
| 320 | owner, admin | Navegação das seções rolava dentro de si (543 para 288 no owner, 427 para 288 no admin), a matriz de permissões rolava dentro do próprio quadro e "Ver o que cada papel pode fazer" tinha 200x16; resolvido (seletor de seção, matriz com um papel por vez e link de 44px com toque); no owner, os dois seletores e "Salvar" visível no fim da rolagem (ver o resumo da LUX-268). | LUX-268 |
| 375 | owner, admin | Navegação das seções rolava dentro de si (543 para 343 no owner, 427 para 343 no admin), a matriz rolava dentro do próprio quadro e o link tinha 200x16; resolvido, medido sem rolagem lateral do documento nem do `main` em nenhuma seção. | LUX-268 |
| 768 | owner, admin | "Ver o que cada papel pode fazer" tinha 200x16, e a tabela de usuários passava da largura do quadro (757 para 734), com os botões da coluna "Ações" além da borda direita; resolvido, no owner, com o link de 200x44 e a Equipe em cartões (8 usuários). A matriz cabe. | LUX-268 |
| 320, 375, 768 | professional, receptionist | Nenhuma. Veem só Clínica e Segurança. | LUX-268 |

A 390px a matriz de permissões rolava dentro do próprio quadro, e a navegação das seções rolava dentro de si (543 para 358 no owner, 427 para 358 no admin); as duas foram resolvidas na LUX-268, e a 390 nenhuma seção rola de lado, nem o documento nem o `main`.

Caixas de seleção e interruptores das seções têm área de toque de 44x44 em todas as larguras, e os botões de seção têm 44px de altura com toque (ver o resumo da base responsiva).

#### Equipe: reenviar convite, excluir usuário e os links para Permissões

Na medição abaixo, de antes da LUX-268, a Equipe era uma lista de cartões abaixo de 768px e uma tabela a 768px e acima; desde a LUX-268, os cartões valem abaixo de 1280px. Do banco: quatro usuários "TEste" aguardando ativação, com "Reenviar convite" e o selo "Aguardando ativação", e Ana Lima, profissional sem perfil profissional, com o texto "Sem perfil profissional: a chave abre a edição para informar a função." ao lado do interruptor. Ninguém está inativo e ninguém junta o texto e o selo, então esses dois estados foram medidos com a resposta da API ajustada no navegador: Ana Lima também aguardando ativação (texto, selo e "Reenviar convite" juntos) e Recepção Inventário inativa (com "Excluir").

- **Cartão, a 320 e 375px:** nenhuma quebra. "Reenviar convite", "Editar" e "Excluir" têm 44x44, o interruptor acerta o toque a 21,5px do centro (no último cartão da lista, 3 dos 8 pontos caem no selo de avisos do Next, que só existe em desenvolvimento), e nada passa da borda do cartão. Com o texto e o selo juntos, a 320px, o texto fica em quatro linhas numa coluna de 114px e o selo quebra em duas linhas (88x36), dentro do cartão; a 375px, três linhas em 169px e o selo também em duas. Com dois botões no cartão, o e-mail termina em reticências mais cedo ("contalux03@hotmail.com" com 160 para 150 a 320), com o endereço inteiro no `title`.
- **Tabela, a 768px com toque e a 1280px com mouse:** com o botão de reenviar convite, a coluna "Ações" passa de 80 para 124px a 768 com toque e para 120px a 1280 com mouse, e o texto e o selo alargam a coluna "Ativo" (o texto fica em seis linhas de 88px; junto do selo, em sete linhas de 64px). A 768px, a tabela passa da largura do quadro: 757 para 734 com os dados do banco e 828 para 734 com a resposta ajustada, e os botões da coluna "Ações" ficam além da borda direita. A 1280px, com os dados do banco, passa 3px (753 para 750) sem esconder botão; com a resposta ajustada, 824 para 750, e "Reenviar convite", "Editar" e "Excluir" ficam além da borda. Sem o selo, sem o texto e sem o botão de reenviar (resposta ajustada), a tabela cabe a 768 e a 1280px. A 1440px cabe nos dois estados.
- **Links entre Equipe e Permissões:** "Ver o que cada papel pode fazer", sozinho na linha abaixo da descrição da Equipe, tem 200x16 em todas as larguras e é quebra. "Equipe", na frase "O papel de cada pessoa é escolhido ao convidá-la em Equipe ou ao cadastrá-la em Profissionais.", tem 44x16 e é link em frase. O toque nos dois troca de seção (`section=permissions` e `section=team`) a 320, 375 e 768px, e o clique a 1280px.

A 1024px com mouse, com a navegação das seções ao lado, a tabela da Equipe rola dentro do quadro mesmo sem a UI nova (673 para 494 no owner, 690 para 494 no admin), com o interruptor e "Editar" além da borda; com a UI nova, 753 e 824 para 494. Ficou com a LUX-268, junto da quebra da tabela a 768 e a 1280px: abaixo de 1280px a Equipe passa a ser a lista de cartões, e a partir de 1280px a tabela junta nome e e-mail numa coluna (ver o resumo da LUX-268). As medições acima são de antes da mudança. As novas, com os dados da base, estão no resumo da LUX-268 (cartões a 768 e a 1024; tabela com 737 em 737 a 1280 e 897 em 897 a 1440); com a resposta ajustada, seguem pendentes.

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

A primeira medição foi feita com um cliente sem agendamento nem histórico. Na LUX-269, o portal foi medido de novo com a cliente "Maria Aparecida dos Santos Oliveira", criada para isso na clínica de desenvolvimento, a 320x568, 375x667, 390x844 e 768x1024 com toque e a 1280x800 com mouse. Com sessão de equipe, os quatro papéis vão para `/dashboard`; sem sessão, para `/login`.

- **Dados criados:** a cliente, pelo autocadastro do portal (`/register/patient`), com o e-mail longo `maria.aparecida.dos.santos.oliveira.portal@luxclin.app.br`. O e-mail de confirmação não chega ao ambiente local, então o token do pedido de cadastro foi definido no backend e a confirmação foi feita pela tela do app. Pela API da equipe: a sala "Sala 1" e o procedimento agendável online "Limpeza de pele profunda" (60 minutos, com a Ana Lima). Pelo portal: dois agendamentos com a Ana Lima, um para 26/10 às 17:00, feito a 320x568, e outro para 27/10 às 08:00, feito a 375x667. O das 17:00 foi concluído pela API da equipe, com as chamadas da tela de atendimento (início, prontuário com a evolução e finalização).
- **Respostas ajustadas no navegador, sem criar dado:** 15 agendamentos com uma segunda página em "Próximos", em "Anteriores" e no histórico, com "Carregar mais"; nome de procedimento com 79 caracteres e de profissional com 54 nas listas, no próximo agendamento, nos horários e na confirmação; um segundo procedimento na lista do agendamento, com descrição longa; quatro pedidos de privacidade (exportação e exclusão, pendentes e concluídos); telefone preenchido no perfil. O nome e o e-mail do topo e do perfil vêm da sessão, no servidor, e por isso são reais.

Abaixo de 640px a navegação do portal fica numa barra fixa no rodapé, com alvos de 44px ou mais. Rolada a página até o fim, o último conteúdo fica 40px acima da barra: 472 para o topo da barra em 512, a 320x568; 571 para 611, a 375x667; 748 para 788, a 390x844; e, com o inset de 34px, 714 para 754 (ver o resumo da LUX-269). Em nenhuma rota do portal, em nenhum dos estados abaixo, a página ou o `main` rola de lado, e nenhum botão, link, aba ou item da barra fica abaixo de 44x44 com toque, inclusive no diálogo "Cancelar agendamento".

O topo e a navegação do portal não têm quebra nas seis rotas: com toque, o logo, o nome do cliente e os links da navegação a 768px têm 44px de altura ou mais (ver o resumo da base responsiva).

| Rota | Larguras | Papéis | Quebras próprias | Card |
|---|---|---|---|---|
| `/portal` | 320, 375, 390, 768 | client | Nenhuma, com o próximo agendamento real e com os nomes longos ajustados (o nome do procedimento e o da profissional terminam em reticências). | LUX-269 |
| `/portal/appointments` | 320, 375, 390, 768 | client | Nenhuma nas duas abas, com os agendamentos reais e com a lista ajustada de 15 itens e "Carregar mais"; o diálogo "Cancelar agendamento", aberto sobre a lista ajustada, também não. | LUX-269 |
| `/portal/booking` | 320, 375, 390, 768 | client | Nenhuma nos três passos, com o procedimento e os horários reais e com o nome, a descrição e a profissional longos ajustados. O agendamento foi confirmado com dado real a 320 e a 375 (ver o resumo da LUX-269). | LUX-269 |
| `/portal/history` | 320, 375, 390, 768 | client | Nenhuma com o histórico ajustado de 15 itens e "Carregar mais". Com os dados reais, a rota também não quebrou, mas a medição não registrou o texto exibido, então não está provado que o atendimento concluído real apareceu na lista. | LUX-269 |
| `/portal/privacy` | 320, 375, 390, 768 | client | Nenhuma, sem pedidos (real) e com os quatro pedidos ajustados. | LUX-269 |
| `/portal/profile` | 320, 375, 390, 768 | client | Nenhuma: o e-mail longo real quebra dentro do cartão (resolvido na LUX-269). | LUX-269 |

## Diálogo alto

"Trocar de plano", aberto em `/billing` como owner, com um plano escolhido:

- 320x568: o diálogo tem 500px e cabe na tela, sem rolagem. X com 44x44 e "Confirmar troca" visíveis.
- 568x320 e 320x400 (diálogo mais alto que a tela): o diálogo fica com a altura da tela menos a margem e rola por dentro (439 para 286 e 498 para 366). Rolado ao fim, "Confirmar troca" fica visível e o toque acerta o botão; com a rolagem no topo, o X de 44x44 fica visível e o toque fecha o diálogo.

## Rolagens horizontais aceitas

| Onde | Larguras | Motivo |
|---|---|---|
| `/rooms?tab=equipment`, tabela de equipamentos | 768, 1024 | Tabela de seis colunas (nome, modelo, número de série, sala, sessões, ocupação); rola dentro do próprio quadro. |

Rolagens dentro de lista de abas, que não são tabela nem grade e por isso não entram como aceitas, ficam com o card da tela. Nenhuma pendente: as abas do prontuário, que rolavam a 320, 375 e 390px, viraram o seletor "Seção do prontuário" abaixo de 768px (LUX-267).
