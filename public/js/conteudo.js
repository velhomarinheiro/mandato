// Textos da página de apresentação e das páginas para professores e sobre o projeto.
// Só dados (sem DOM), para poderem ser testados no Node contra textos.js e o livro de regras.

export const SLOGAN = 'Quatro anos para governar uma cidade. Cinco equipes com interesses diferentes. Uma pergunta: o que é governar bem?';

export const CHAMADA = 'MANDATO é um jogo de tabuleiro digital e multiusuário sobre governança pública. Sua turma governa Porto Esperança, uma cidade portuária fictícia, e sente na prática as tensões entre resultado, transparência, controle e participação.';

export const CENARIO = {
  titulo: 'Porto Esperança',
  paragrafos: [
    'Uma cidade portuária de cerca de 600 mil habitantes. A nova gestão assume com caixa apertado, transparência baixa e uma legitimidade que ainda precisa ser conquistada.',
    'Três áreas disputam o orçamento: Saúde, Educação e Mobilidade. O que cada programa melhora de verdade (o valor real) fica escondido. Todos enxergam só indicadores, com margem de erro e um ano de atraso, e há unidades que aprendem a maquiar números.',
    'Debaixo do tapete, a gestão anterior deixou passivos que ninguém conhece. A cada ano, uma crise do catálogo público pode estourar: enchente, escândalo em contrato, greve, crise fiscal.',
  ],
  fatos: [
    { valor: '600 mil', rotulo: 'habitantes' },
    { valor: '4 anos', rotulo: 'um mandato, uma rodada por ano' },
    { valor: '3 áreas', rotulo: 'Saúde, Educação e Mobilidade' },
    { valor: '10 crises', rotulo: 'no catálogo público' },
  ],
};

export const OBJETIVOS = [
  {
    classe: 'coletiva', icone: 'estrela', titulo: 'Primeiro, a cidade',
    texto: 'Ninguém vence se, no fim do mandato, alguma trilha do município estiver abaixo de 3, ou se valor público, legitimidade e capacidade estiverem muito desequilibrados. Governar bem é tarefa coletiva.',
  },
  {
    classe: 'vitoria', icone: 'jogar', titulo: 'Depois, a sua equipe',
    texto: 'Se a cidade terminar bem, vence a equipe com maior pontuação dentro do próprio papel (de 0 a 100). Cada papel pontua por coisas diferentes, e às vezes opostas.',
  },
  {
    classe: 'derrota', icone: 'f5', titulo: 'Cuidado com o abismo',
    texto: 'Se a Legitimidade ou a Saúde fiscal chegar a zero em qualquer momento, a partida acaba na hora e todas as equipes perdem.',
  },
];

/** Papéis: missão, recursos e como pontuam (R-2.3, R-4 e R-10 do livro de regras). */
export const PAPEIS_APRESENTACAO = [
  {
    papel: 'EXE', nome: 'Executivo', subtitulo: 'Prefeitura',
    missao: 'Monta o orçamento, escolhe os programas, define metas, nomeia os cargos e decide o que publicar.',
    recursos: 'Orçamento, capital político e um limite de programas que depende da capacidade estatal.',
    pontua: 'Entregas cumpridas, valor real de cada área no fim do mandato e reeleição.',
  },
  {
    papel: 'LEG', nome: 'Legislativo', subtitulo: 'Câmara Municipal',
    missao: 'Aprova, emenda ou rejeita o orçamento, julga as contas e pode abrir uma CPI.',
    recursos: 'Emendas para as bases e uma CPI por mandato.',
    pontua: 'Emendas executadas, julgamentos coerentes com os achados e CPI que encontra algo.',
  },
  {
    papel: 'CTL', nome: 'Controle', subtitulo: 'Tribunal de Contas',
    missao: 'Audita programas, áreas, contas e nomeações, e sanciona o que encontra.',
    recursos: 'Fichas de auditoria. Auditar demais ativa a pressão de controle e encarece a gestão.',
    pontua: 'Achados, sanções e ganho de transparência de fato; perde com auditoria sem achado.',
  },
  {
    papel: 'SOC', nome: 'Sociedade Civil', subtitulo: 'Conselhos, imprensa e movimentos',
    missao: 'Convoca audiências, pede informações, denuncia, mobiliza e adere aos programas de coprodução.',
    recursos: 'Mobilização, que cresce com a confiança da população.',
    pontua: 'Demandas atendidas em audiência, denúncias comprovadas e programas coproduzidos.',
  },
  {
    papel: 'PAR', nome: 'Parceiros', subtitulo: 'Organizações Sociais e empresas',
    missao: 'Papel opcional. Executam os contratos e podem oferecer preço baixo, com mais risco.',
    recursos: 'Propostas de contrato.',
    pontua: 'Contratos executados sem sanção, mais um ponto se o contrato foi ganho com preço baixo.',
  },
];

export const ARBITRO = 'A Célula Branca é o árbitro: o professor, ou o Diretor automático, que sorteia a crise de cada ano e pode vetá-la, escolhendo outra do catálogo.';

/** As seis fases de cada ano (R-2.1; seções 5 a 9 do livro). */
export const FASES_APRESENTACAO = [
  { fase: 'F1', nome: 'Conjuntura', texto: 'Os recursos se renovam e sai o Boletim Municipal, com um sinal de alerta que pode ser falso alarme.', quem: 'Todos leem' },
  { fase: 'F2', nome: 'Orçamento', texto: 'O Executivo distribui o orçamento; a Sociedade Civil pode convocar audiência; a Câmara aprova, emenda ou rejeita.', quem: 'Executivo, Sociedade Civil, Legislativo' },
  { fase: 'F3', nome: 'Execução', texto: 'O Executivo joga as cartas de programa, escolhe metas, publicação e nomeações. Parceiros e Sociedade Civil entram nos contratos e na coprodução.', quem: 'Executivo, Parceiros, Sociedade Civil' },
  { fase: 'F4', nome: 'Controle', texto: 'O Executivo declara as entregas. O Controle audita, a Sociedade Civil pede informações e denuncia. O que for revelado vira notícia.', quem: 'Controle, Sociedade Civil, Legislativo' },
  { fase: 'F5', nome: 'Crise', texto: 'Uma crise do catálogo é sorteada. Quem é atingido tem poucos minutos para responder; sem resposta, vale a pior opção.', quem: 'Célula Branca e o papel atingido' },
  { fase: 'F6', nome: 'Apuração', texto: 'O valor real dos programas do ano anterior aparece, a Câmara julga as contas e as trilhas se atualizam. No ano 4, há eleição.', quem: 'Legislativo; o motor apura' },
];

export const DECISOES_SELADAS = 'As decisões de cada etapa são seladas: as equipes escolhem ao mesmo tempo, sem ver o que as outras fizeram, e o servidor resolve tudo junto. Cada equipe vê só o que o seu papel veria na vida real.';

/** As três tensões que organizam o jogo e o debriefing, com as regras e os autores do livro. */
export const TENSOES = [
  {
    titulo: 'Medir sem induzir gaming',
    pergunta: 'Metas e rankings melhoram o desempenho ou só os números?',
    noJogo: 'Metas com punição e rankings públicos melhoram o valor real, mas convidam unidades a maquiar indicadores. O indicador sobe; a vida das pessoas, nem sempre.',
    regras: 'R-3.3, R-3.4, R-6.4',
    base: 'Bevan e Hood (2006); Hamblin (2008); Bevan e Hamblin (2009); Kaufmann e Kraay (2008); Hatry (1980).',
  },
  {
    titulo: 'Abrir dados sem confundir divulgação com uso',
    pergunta: 'Publicar é o mesmo que ser transparente?',
    noJogo: 'Há duas trilhas: transparência de direito (o que a lei manda publicar) e de fato (o que alguém consegue usar). Publicação básica demais vira ruído; só a acessível deixa o Controle e a Sociedade Civil enxergarem.',
    regras: 'R-3.1, R-6.3, R-7.5, R-7.7',
    base: 'Heald (2006); Michener e Bersch (2013); Etzioni (2010); Fox (2007); Michener, Contreras e Niskier (2018); Mungiu-Pippidi (2023).',
  },
  {
    titulo: 'Controlar sem paralisar a gestão',
    pergunta: 'Quanto controle é controle demais?',
    noJogo: 'Auditorias acham irregularidades, mas três ou mais por ano ativam a pressão de controle: no ano seguinte, cada programa custa mais e rende menos. Gestores com medo de punição evitam culpa em vez de buscar resultado.',
    regras: 'R-6.5, R-7.3, R-7.4, R-7.6',
    base: 'Hood (2007); Fox (2007); Grindle (2004); Rothstein (2012); Dahlström e Lapuente (2017).',
  },
];

export const OUTRAS_BASES = 'Também fundamentam as regras: Moore (1995) e Gisselquist (2014), sobre valor público e boa governança; Bouckaert e Halligan (2008), sobre o atraso entre produto e resultado; Osborne (2006) e Arnstein (1969), sobre coprodução e participação; Bauhr e Grimes (2013), sobre resignação; e o Plano Diretor da Reforma do Aparelho do Estado (Brasil, 1995).';

// ---------- Página para professores ----------

export const PROFESSORES = {
  titulo: 'Para professores',
  intro: 'O MANDATO foi pensado para uma aula de duas a três horas: uma partida de quatro anos e um debriefing guiado pelo Relatório de Mandato. Funciona com a turma dividida em equipes, com bots completando os papéis que faltarem.',
  preparar: [
    'Em "Jogar", abra "Criar sala (professor)" e diga quais papéis são de alunos e quais ficam com bots. Os Parceiros são opcionais.',
    'Escolha se você vai arbitrar as crises (Célula Branca) ou deixar o Diretor automático sortear.',
    'Defina o cronômetro: um prazo por etapa (de 2 a 15 minutos, ou sem prazo) e o prazo da resposta à crise (5 minutos por padrão).',
    'Projete o código de 6 letras. Cada equipe entra pela tela "Jogar", digita o código e escolhe o seu papel.',
  ],
  conduzir: [
    'O painel do professor mostra quem está conectado, quem já decidiu e o prazo da etapa. Você pode dar mais 2 minutos, tirar o prazo ou forçar o avanço.',
    'Como Célula Branca, você vê o sorteio da crise e pode vetá-la, escolhendo outra do catálogo.',
    'Com prazo de 3 minutos por etapa, cada ano leva até cerca de 30 minutos. É uma estimativa: as etapas sem decisão dos alunos passam na hora.',
    'Se a conexão cair ou o servidor reiniciar, nada se perde: a sala é refeita a partir do registro de eventos.',
  ],
  debriefing: [
    'Comece pelo desfecho: houve vitória coletiva? Se não, qual trilha ou desequilíbrio impediu?',
    'Compare indicador observado e valor real, ano a ano: onde o gaming e o ruído enganaram a turma?',
    'Leia "O que estava oculto": declarações a maior, patronagem, passivos. O que foi descoberto, e por quem?',
    'Releia as crises e os temas em evidência: o governo respondeu ao que a população cobrava?',
    'Feche com as três tensões: medir sem induzir gaming, abrir dados sem confundir divulgação com uso, controlar sem paralisar.',
  ],
  dados: 'O jogo não pede nome de aluno: cada jogador recebe um identificador anônimo. Para usar partidas em pesquisa, peça consentimento antes. O registro de eventos pode ser exportado pelo administrador do servidor (comando "npm run log -- exportar").',
  hospedagem: 'Na hospedagem gratuita, o servidor dorme depois de 15 minutos sem uso e leva cerca de um minuto para acordar. Abra o jogo alguns minutos antes da aula.',
};

// ---------- Página sobre o projeto ----------

export const SOBRE = {
  titulo: 'Autoria e contexto acadêmico',
  autoria: 'O MANDATO é um projeto de Alberto Ferreira Filho, no doutorado em Administração Pública da Escola Brasileira de Administração Pública e de Empresas da Fundação Getulio Vargas (FGV EBAPE).',
  disciplinas: ['Governança para Resultados', 'Boa Governança e Transparência'],
  proposito: 'O objetivo pedagógico manda em tudo: cada regra existe para que o aluno viva uma tensão da administração pública e depois a discuta no debriefing. Na dúvida entre uma regra mais realista e uma mais clara, o jogo prefere a mais clara.',
  como: [
    'As regras estão num livro com regras numeradas, e cada regra cita a bibliografia que a fundamenta.',
    'O equilíbrio entre os papéis foi calibrado com milhares de partidas simuladas entre bots, que jogam pelas mesmas regras e explicam cada decisão.',
    'O resultado de uma partida nunca é decidido por inteligência artificial: todo sorteio usa uma semente registrada, e a mesma semente com as mesmas decisões reproduz a mesma partida.',
    'A interface segue as diretrizes de acessibilidade WCAG 2.1 AA, com modo daltônico, alto contraste e texto maior.',
  ],
  versao: 'Versão 1.1',
  codigo: 'https://github.com/velhomarinheiro/mandato',
};
