# ESTRELA — matriz de 100 cenários de validação

**Escopo:** autorização da primeira renderização, disponibilidade do Core/OBSIDIAN, coordenação com CENTRALIZER e consistência visual em todas as páginas.

**Regra invariável:** nenhuma interface de destino pode ser revelada enquanto existir uma decisão de disponibilidade pendente. ESTRELA decide o estado e a transição; CENTRALIZER aplica a composição e o posicionamento. Respostas antigas, timers e animações não podem revogar uma decisão mais recente.

**Estado deste documento:** matriz criada; cada cenário ainda exige execução automatizada ou verificação de navegador antes de ser marcado como aprovado. Não confundir cenário especificado com teste aprovado.

## 1. Primeira renderização e pré-carregamento

1. [ ] Abertura fria com Core saudável: manter a estrela até a verificação terminar e só então iniciar a saída aprovada.
2. [ ] Abertura fria com Core indisponível: manter a página de destino oculta e apresentar exclusivamente o aviso após a confirmação.
3. [ ] Abertura fria com resposta HTTP 200 e `ok: false`: classificar como indisponível, sem revelar a interface.
4. [ ] Abertura fria com HTTP 503: impedir a montagem visual da página normal.
5. [ ] Abertura fria com JSON inválido: tratar como estado indeterminado e manter o bloqueio.
6. [ ] Abertura fria com corpo vazio: não interpretar ausência de dados como confirmação de saúde.
7. [ ] Abertura fria com resposta lenta: a estrela permanece como estado de carregamento; nenhuma tela normal provisória aparece.
8. [ ] Abertura fria com falha DNS: encaminhar para a decisão de indisponibilidade sem flash de conteúdo.
9. [ ] Abertura fria com falha TLS: manter o bloqueio e classificar a falha como indisponibilidade de transporte.
10. [ ] Abertura fria com JavaScript principal atrasado: manter o primeiro estado seguro, sem exibir conteúdo não autorizado.

## 2. Health check e respostas do Core

11. [ ] Core responde saudável antes do timeout: permitir a sequência normal de saída da estrela.
12. [ ] Core responde indisponível antes do timeout: aguardar a confirmação de estado sem liberar a página.
13. [ ] Health check atinge o timeout de 8 segundos: classificar timeout como falha, nunca como sucesso.
14. [ ] Health check é abortado pelo navegador: impedir que o erro de aborto seja confundido com resposta saudável.
15. [ ] Resposta indica `coreReady: false`: bloquear a interface que depende do Core.
16. [ ] Resposta omite `coreReady` e `ok`: manter estado indeterminado e fail-closed.
17. [ ] Resposta tem status 429 por capacidade: aplicar o escopo de indisponibilidade definido pelo contrato, sem confundir limite individual de usuário com falha global.
18. [ ] Resposta tem status 403 por autorização individual: não classificar automaticamente como indisponibilidade global.
19. [ ] Resposta tem status 401 por sessão expirada: preservar o fluxo de autenticação, sem inventar uma queda do Core.
20. [ ] Resposta informa dependência degradada, mas Core pronto: respeitar o escopo de serviço e não bloquear áreas não afetadas.

## 3. Confirmação e temporização

21. [ ] Falha inicial permanece durante os 7 segundos: manter a estrela e, ao fim da confirmação, bloquear o fundo e preparar o aviso.
22. [ ] Falha desaparece antes dos 7 segundos: não confirmar uma indisponibilidade persistente sem evidência suficiente.
23. [ ] Nova falha chega durante a confirmação: invalidar a candidata de recuperação sem reiniciar indevidamente a janela original.
24. [ ] Recuperação chega durante a confirmação: resolver a decisão pendente antes de autorizar qualquer interface.
25. [ ] Timer antigo dispara depois de cancelado: ignorar o callback obsoleto por geração.
26. [ ] Timer dispara duas vezes: executar uma única transição de estado.
27. [ ] Aba fica suspensa durante a confirmação: não presumir sucesso nem falha com base apenas no relógio suspenso.
28. [ ] Relógio do dispositivo muda: usar a geração e o estado da operação, não depender exclusivamente de horário de parede.
29. [ ] Animação termina antes do prazo de confirmação: não liberar a interface enquanto a decisão estiver pendente.
30. [ ] Prazo de confirmação termina antes da animação: preservar a ordem, aguardando a animação real e o intervalo de 1,5 segundo aprovado.

## 4. Concorrência, respostas antigas e sincronização

31. [ ] Health check inicial e chamada Core paralela falham juntos: compartilhar a decisão e impedir revelação antecipada.
32. [ ] Health check inicial passa, mas uma chamada paralela falha: reconciliar a falha antes da autorização final de renderização.
33. [ ] Duas chamadas Core falham com códigos diferentes: preservar a classificação mais recente e válida sem duplicar avisos.
34. [ ] Resposta saudável antiga chega depois de uma falha nova: rejeitar a resposta antiga por geração.
35. [ ] Resposta de falha antiga chega depois de recuperação confirmada: rejeitar a resposta antiga.
36. [ ] Duas abas compartilham sinal de recuperação: cada aba confirma a saúde por conta própria.
37. [ ] Duas abas compartilham sinal de indisponibilidade: nenhuma pode revelar conteúdo por confiar apenas na outra.
38. [ ] Navegação acontece durante o health check: cancelar ou invalidar a operação da página anterior.
39. [ ] Página anterior termina animação depois da navegação: impedir que a animação altere a página atual.
40. [ ] Várias chamadas solicitam a saída do pré-carregamento: reutilizar a mesma promessa e executar uma única saída.

## 5. Recuperação e retorno seguro

41. [ ] Primeira resposta saudável após queda: manter o aviso durante a confirmação de recuperação.
42. [ ] Uma única resposta saudável isolada: não retirar o aviso.
43. [ ] Três respostas saudáveis dentro da janela exigida, mas sem duração mínima: não liberar antes do intervalo completo.
44. [ ] Três respostas saudáveis distribuídas pela janela completa: autorizar a recuperação.
45. [ ] Uma resposta de falha interrompe a confirmação: reiniciar a contagem de recuperação.
46. [ ] Recuperação falha no meio da sequência: preservar o aviso.
47. [ ] Aba está oculta durante a recuperação: não usar uma resposta de aba suspensa para liberar o conteúdo.
48. [ ] Aba volta a ficar visível: iniciar nova verificação independente.
49. [ ] Recuperação acontece enquanto o aviso está pendente de revelação: cancelar a revelação obsoleta e reconciliar o estado.
50. [ ] Recuperação acontece depois do aviso visível: restaurar o fundo e o foco sem deixar elementos inert ou ocultos.

## 6. ESTRELA, CENTRALIZER e composição visual

51. [ ] CENTRALIZER termina antes da decisão da ESTRELA: a composição não pode ser revelada.
52. [ ] ESTRELA autoriza e CENTRALIZER ainda carrega: manter a camada de carregamento até a composição essencial estar pronta.
53. [ ] CENTRALIZER falha ao carregar CSS essencial: usar fallback seguro, sem revelar composição incompleta.
54. [ ] CSS opcional falha: preservar conteúdo essencial e registrar estado degradado.
55. [ ] CSS opcional chega atrasado: impedir que altere uma composição já validada sem nova decisão.
56. [ ] Seletor CSS global tenta esconder o aviso: a prioridade do aviso deve prevalecer.
57. [ ] Animação genérica tenta incluir o aviso: excluir o aviso da animação da interface normal.
58. [ ] Componente decorativo tenta aparecer antes da autorização: manter oculto.
59. [ ] Elemento essencial é classificado como opcional por engano: falhar de forma segura e registrar diagnóstico.
60. [ ] CENTRALIZER recalcula geometria durante a indisponibilidade: não pode alterar o estado decidido pela ESTRELA.

## 7. Navegação, autenticação e rotas

61. [ ] Abrir Home diretamente: aplicar a mesma barreira de disponibilidade.
62. [ ] Abrir Account diretamente: aplicar a mesma barreira antes do formulário.
63. [ ] Abrir Register diretamente: aplicar a mesma barreira antes do cadastro.
64. [ ] Abrir Dashboard diretamente: aplicar a mesma barreira antes dos dados do cliente.
65. [ ] Abrir Renewal diretamente: aplicar a mesma barreira antes das opções de renovação.
66. [ ] Abrir Admin diretamente: aplicar a barreira sem enfraquecer a autenticação administrativa.
67. [ ] Navegar entre páginas durante indisponibilidade: a nova página não pode ignorar o estado ainda válido.
68. [ ] Usuário autenticado retorna à página de login: preservar o redirecionamento de rota sem revelar conteúdo protegido.
69. [ ] Sessão expira durante o carregamento: resolver autenticação sem competir com a autoridade de disponibilidade.
70. [ ] Termos e Privacidade, rotas legalmente isentas: preservar a exceção explícita sem permitir que outras rotas a herdem.

## 8. Dispositivos e viewport

71. [ ] Celular em retrato: aviso ocupa a área visível e respeita safe areas.
72. [ ] Celular em paisagem: aviso continua acessível e sem conteúdo cortado.
73. [ ] Tablet em retrato: manter a mesma hierarquia de estados.
74. [ ] Tablet em paisagem: manter a mesma hierarquia de estados.
75. [ ] Desktop estreito: impedir sobreposição entre aviso, cabeçalho e conteúdo.
76. [ ] Desktop ultrawide: manter o aviso centralizado e dimensionado corretamente.
77. [ ] TV de 42 polegadas: preservar o fluxo exclusivo de TV e não exibir subpáginas indevidas.
78. [ ] Zoom do navegador alterado: recalcular dimensões sem trocar o estado visual.
79. [ ] Rotação durante a animação: não reiniciar nem duplicar a transição.
80. [ ] VisualViewport muda por teclado ou barras móveis: impedir deslocamento que exponha conteúdo oculto.

## 9. Idiomas, temas, acessibilidade e movimento

81. [ ] Idioma pt-BR: título, descrição e ação de recarga aparecem em português.
82. [ ] Idioma es-AR: título, descrição e ação de recarga aparecem em espanhol argentino.
83. [ ] Idioma en-CA: título, descrição e ação de recarga aparecem em inglês canadense.
84. [ ] Idioma muda enquanto o aviso está visível: atualizar somente o texto, sem desmontar o aviso.
85. [ ] Tema claro: manter contraste e superfície aprovados.
86. [ ] Tema escuro: manter contraste e superfície aprovados.
87. [ ] Tema muda durante a confirmação: não alterar a decisão de disponibilidade.
88. [ ] Movimento reduzido habilitado: preservar a ordem sem exigir animação longa.
89. [ ] Leitor de tela: anunciar o aviso como diálogo urgente, com título e descrição associados.
90. [ ] Teclado: foco permanece dentro do aviso e retorna ao elemento válido após recuperação.

## 10. Cache, falhas de runtime e resiliência

91. [ ] Cache contém versão antiga do pré-carregamento: os pontos de entrada devem solicitar a versão atual.
92. [ ] Cache contém versão antiga do Core API: todas as importações ativas devem convergir para a versão atual.
93. [ ] Cache contém versão antiga do aviso: o módulo atualizado deve ser solicitado pela URL versionada atual.
94. [ ] Página usa BFCache e retorna: revalidar o estado necessário sem revelar interface obsoleta.
95. [ ] Página recarrega durante indisponibilidade: voltar ao estado de carregamento, nunca à interface normal antecipada.
96. [ ] Erro não tratado no runtime de movimento: falhar de forma segura e não remover o bloqueio visual.
97. [ ] MutationObserver recebe muitos nós: manter o fundo inerte e não ocultar o próprio aviso.
98. [ ] Memória ou CPU sob pressão: evitar loops de polling e callbacks duplicados sem enfraquecer a barreira.
99. [ ] Conexão alterna repetidamente entre online e offline: aplicar gerações e confirmação, sem oscilação visual.
100. [ ] Regressão combinada com falha de Core, CSS lento, navegação e mudança de tema: manter uma única autoridade visual e revelar apenas o estado final autorizado.

## Critério de aprovação

Um cenário só pode ser marcado como aprovado depois de executar o teste correspondente e verificar o estado visual, a ordem temporal, a ausência de conteúdo indevido, os efeitos de concorrência e a recuperação. Testes estáticos isolados não comprovam o comportamento real no navegador.
