using System.Globalization;
using Kanbular.Api.Dtos;

namespace Kanbular.Api.Services;

// Key: o nome fixo do template. É por ela que a API sabe qual atualizar, então não
// mude a de um que já foi publicado (o título e o resto podem mudar à vontade).
public record OfficialTemplate(string Key, SaveTemplateRequest Content);

// Os templates do próprio Kanbular, na ordem em que aparecem no Marketplace. Pra
// criar, mudar ou tirar um, mexa aqui: a API acerta o banco quando sobe (ver
// OfficialTemplatesSync). Nada de exemplo inventado: cada tarefa é um passo que
// serve pra qualquer pessoa.
//
// O banco guarda a versão em português. Quem usa o site em inglês ou espanhol vê a do
// OfficialTemplatesEn e a do OfficialTemplatesEs: mudou um texto aqui, mude lá também.
public static class OfficialTemplates
{
    public static readonly IReadOnlyList<OfficialTemplate> All =
    [
        new("start-here", new(
            "Conheça o Kanbular",
            "Aprenda a usar o quadro mexendo nele: mova, edite e crie tarefas até tudo parar em Concluído",
            "other", "purple", "gradient", AllowNewTasks: true,
            [
                new(null, "Comece aqui",
                [
                    High("Arraste esta tarefa para Concluído",
                        """
                        Cada cartão é uma tarefa, e cada coluna é uma etapa. Quando algo avança, você arrasta o cartão para a próxima coluna.

                        No celular, segure o dedo no cartão por um instante antes de arrastar.
                        """),
                    High("Abra uma tarefa e mude alguma coisa",
                        """
                        Clique no cartão para ver os detalhes. Título, descrição, prioridade e status mudam ali mesmo.

                        Depois clique em Salvar, ou aperte Ctrl S.
                        """),
                    High("Crie a sua primeira tarefa",
                        """
                        Use o botão Nova Tarefa, no topo, ou aperte a tecla N. Ela entra na primeira coluna do quadro.

                        Dica: comece o título com um verbo. "Ligar para o dentista" ajuda mais que "Dentista".
                        """),
                ]),
                new(null, "Deixe do seu jeito",
                [
                    Medium("Renomeie uma coluna",
                        "Clique no nome dela, escreva o novo e aperte Enter. No projeto Principal as colunas são fixas; em todos os outros você muda."),
                    Medium("Adicione uma coluna",
                        "O botão Adicionar coluna fica no topo do quadro. Uma coluna Esperando, por exemplo, separa o que depende de outra pessoa."),
                    Medium("Ordene as tarefas de uma coluna",
                        "Clique nos três pontinhos da coluna. É no mesmo menu que você exclui uma coluna que não usa."),
                    Low("Escolha o tema e a cor do app",
                        "Fica em Configurações, na parte de Aparência."),
                ]),
                new(null, "Vá além",
                [
                    Medium("Anexe um arquivo a uma tarefa",
                        "Abra a tarefa e clique em Anexar arquivo. Para uma imagem, dá para colar com Ctrl V direto na descrição."),
                    Medium("Convide alguém para o quadro",
                        """
                        1. No menu lateral, adicione a pessoa como colaboradora usando o código dela.
                        2. Em Meus Projetos, clique no ícone de adicionar pessoa no card do projeto.
                        3. Ela recebe o convite no sino e entra quando aceitar.
                        """),
                    Low("Use o teclado",
                        "B abre a busca, N cria uma tarefa e P leva a Meus Projetos. Aperte A para ver todos os atalhos."),
                    Low("Use outro template do Marketplace",
                        "Usar um template cria uma cópia só sua em Meus Projetos. Pode mudar tudo nela: o original continua igual."),
                ]),
                Done(),
            ])),

        new("change-your-life", new(
            "Comece a mudar de vida",
            "Um hábito pequeno por vez, repetido até ficar fácil. Sem tentar mudar tudo de uma vez",
            "personal", "teal", "gradient", AllowNewTasks: true,
            [
                new(null, "Primeiro passo",
                [
                    Low("Como usar este quadro",
                        """
                        Faça as tarefas desta coluna uma vez, para escolher por onde começar.

                        Depois, puxe um hábito de Ideias de hábitos para Praticando. Quando ele sair sem esforço, mova para Já é hábito e puxe o próximo.
                        """),
                    High("Escreva o que você quer mudar",
                        "Uma frase basta. Exemplo: quero ter mais energia de manhã. Anote aqui na descrição, para reler nos dias difíceis."),
                    High("Escolha um hábito só",
                        "O menor possível. Dois minutos por dia já contam, porque no começo o que importa é repetir."),
                    Medium("Ligue o hábito a algo que você já faz",
                        "Exemplo: depois de escovar os dentes, alongo por dois minutos. A rotina antiga vira o lembrete da nova."),
                    Low("Conte para alguém de confiança",
                        "Saber que alguém vai perguntar ajuda a não desistir na primeira semana."),
                ]),
                new(null, "Ideias de hábitos",
                [
                    Medium("Beber um copo de água ao acordar", "Deixe o copo pronto na noite anterior."),
                    Medium("Caminhar 10 minutos", "Vale ir a pé até o mercado."),
                    Medium("Dormir e acordar no mesmo horário", "Comece pelo horário de acordar: é mais fácil de controlar."),
                    Low("Ler 5 páginas", "Deixe o livro onde o celular costuma ficar."),
                    Low("Anotar uma coisa boa do dia", ""),
                    Low("Guardar o celular meia hora antes de dormir", "Carregar longe da cama já resolve boa parte."),
                ]),
                new(null, "Praticando",
                [
                    Medium("Revisão de domingo",
                        """
                        Responda aqui, toda semana:
                        - Em quantos dias eu fiz?
                        - O que atrapalhou?
                        - Preciso deixar o hábito menor?

                        Falhou um dia? Só não falhe dois seguidos.
                        """),
                ]),
                new(null, "Já é hábito", []),
            ])),

        new("get-out-of-debt", new(
            "Saia das dívidas",
            "Descubra quanto você deve, negocie com calma e quite uma dívida por vez",
            "finance", "red", "solid", AllowNewTasks: true,
            [
                new(null, "Descobrir",
                [
                    Low("Como usar este quadro",
                        """
                        Faça as tarefas desta coluna para enxergar o tamanho do problema.

                        Depois, crie uma tarefa para cada dívida, com o valor e os juros na descrição. Ela anda pelo quadro: Negociar, Pagando e, no fim, Quitado.
                        """),
                    High("Listar todas as dívidas",
                        """
                        Para cada uma, anote:
                        - Para quem você deve
                        - Quanto falta pagar
                        - Os juros por mês
                        - Se já está atrasada

                        Inclua cartão, cheque especial, carnê e o que deve para a família.
                        """),
                    High("Consultar as dívidas no seu CPF",
                        "O Registrato, do Banco Central, mostra de graça os empréstimos que você tem em bancos. O site da Serasa mostra as contas negativadas, também sem cobrar pela consulta."),
                    High("Calcular quanto sobra por mês",
                        "O que entra, menos moradia, comida, transporte e contas básicas. O que sobra é o máximo que cabe nas parcelas."),
                    Medium("Cortar um gasto deste mês",
                        "Olhe a fatura e procure assinaturas que você não usa. Um corte que dura vale mais que dez que você não aguenta manter."),
                ]),
                new(null, "Negociar",
                [
                    High("Decidir por qual começar",
                        """
                        Primeiro, o que pode cortar um serviço essencial ou tirar um bem seu: aluguel, luz, água, financiamento.

                        Depois, a de juros mais altos. Quase sempre é o cartão ou o cheque especial.
                        """),
                    High("Pedir uma proposta ao credor",
                        "Procure você mesmo, pelo canal oficial. Diga quanto consegue pagar e pergunte o valor à vista e o parcelado. Não precisa aceitar na hora."),
                    Medium("Comparar o total, e não só a parcela",
                        "Parcela pequena por muito tempo pode custar bem mais. Multiplique a parcela pelo número de meses antes de fechar."),
                    Medium("Conferir para quem você vai pagar",
                        "Antes de pagar um boleto ou Pix, veja se o nome de quem recebe é mesmo o do credor. Golpe de falso acordo é comum."),
                    Low("Procurar o Procon se a conta não fechar",
                        "Se pagar tudo significa ficar sem o básico, existe um processo para renegociar as dívidas juntas. O Procon da sua cidade orienta de graça."),
                ]),
                new(null, "Pagando",
                [
                    Medium("Pagar as parcelas do mês",
                        "Marque o vencimento para logo depois do dia em que você recebe. Assim o dinheiro sai antes de virar outra coisa."),
                    Medium("Não criar uma dívida nova",
                        "Enquanto quita as antigas, prefira o débito ou o Pix. Deixar o cartão em casa ajuda."),
                ]),
                new(null, "Quitado",
                [
                    Low("Guardar os comprovantes",
                        "Quando quitar uma dívida, anexe o comprovante na tarefa dela e mova para cá. Seu nome deve sair do cadastro de devedores em até 5 dias úteis depois do pagamento."),
                ]),
            ])),

        new("plan-the-week", new(
            "Planejamento da semana",
            "Tire tudo da cabeça, escolha o que importa e saiba o que fazer em cada dia",
            "personal", "blue", "gradient", AllowNewTasks: true,
            [
                new(null, "Caixa de entrada",
                [
                    Low("Como usar este quadro",
                        """
                        Tudo que aparecer entra aqui primeiro, sem pensar muito.

                        Uma vez por semana, passe para Esta semana só o que cabe nela. De manhã, puxe até três tarefas para Hoje.
                        """),
                    High("Despejar tudo que está na cabeça",
                        "Crie uma tarefa para cada coisa, grande ou pequena. Dez minutos bastam."),
                    Medium("Rever a agenda dos próximos 7 dias",
                        "Compromisso com hora marcada também ocupa a semana. Conte com ele antes de escolher o resto."),
                ]),
                new(null, "Esta semana",
                [
                    High("Escolher as 3 prioridades da semana",
                        "Pergunte: se só três coisas dessem certo, quais seriam? Marque essas com prioridade alta."),
                    Medium("Reservar um tempo de descanso",
                        "Ponha no quadro como qualquer outra tarefa. O que não tem lugar na semana não acontece."),
                ]),
                new(null, "Hoje",
                [
                    Medium("Fazer primeiro a mais importante",
                        "Antes de abrir as mensagens, se der."),
                ]),
                new(null, "Esperando alguém",
                [
                    Low("Anotar de quem depende e quando cobrar",
                        "Mova para cá o que está parado por causa de outra pessoa. Na descrição, escreva o nome dela e o dia de perguntar de novo."),
                ]),
                Done(),
            ])),

        new("monthly-bills", new(
            "Contas do mês",
            "Veja de uma vez o que falta pagar, o que está agendado e o que já foi",
            "finance", "green", "solid", AllowNewTasks: true,
            [
                new(null, "A pagar",
                [
                    Low("Como usar este quadro",
                        """
                        Apague o que você não tem e escreva o vencimento no título de cada conta. Exemplo: Internet, dia 10.

                        Mova para Agendado o que já programou no banco e para Pago o que saiu da conta. Quando o mês virar, arraste tudo de volta para cá.
                        """),
                    High("Aluguel ou financiamento", ""),
                    High("Energia", ""),
                    High("Água", ""),
                    High("Cartão de crédito",
                        "Pague o total sempre que der. O que fica para o mês seguinte entra nos juros mais altos do banco."),
                    Medium("Internet", ""),
                    Medium("Celular", ""),
                    Medium("Condomínio", ""),
                    Low("Assinaturas", "Liste todas aqui na descrição. Ver juntas ajuda a decidir qual cancelar."),
                ]),
                new(null, "Agendado",
                [
                    Low("Colocar em débito automático o que é fixo",
                        "Conta com valor parecido todo mês é boa candidata. Continue conferindo o valor cobrado."),
                ]),
                new(null, "Pago",
                [
                    Low("Anexar os comprovantes",
                        "Abra a tarefa da conta e anexe o arquivo. Fica fácil achar se alguém cobrar de novo."),
                ]),
            ])),

        new("enem", new(
            "Passar no ENEM",
            "Estude por matéria, revise antes de esquecer e escreva uma redação por semana",
            "studies", "blue", "solid", AllowNewTasks: true,
            [
                new(null, "A estudar",
                [
                    Low("Como usar este quadro",
                        """
                        Cada tarefa é um assunto. Estude um, faça exercícios dele e mova para Revisar. Passou bem na revisão? Vai para Dominado.

                        A lista é um começo com temas que costumam cair. Crie tarefas para os seus pontos fracos.
                        """),
                    High("Matemática: porcentagem, razão e proporção", "Base para boa parte da prova, inclusive em Ciências da Natureza."),
                    High("Matemática: leitura de gráficos e tabelas", ""),
                    High("Linguagens: interpretação de texto", "Treine lendo o comando da questão antes do texto."),
                    Medium("Matemática: funções do 1º e do 2º grau", ""),
                    Medium("Matemática: geometria plana e espacial", ""),
                    Medium("Biologia: ecologia", ""),
                    Medium("Química: estequiometria", ""),
                    Medium("Física: energia e eletricidade", ""),
                    Medium("História: Brasil República", ""),
                    Medium("Geografia: urbanização e meio ambiente", ""),
                    Low("Filosofia e Sociologia: cidadania e trabalho", ""),
                ]),
                new(null, "Estudando",
                [
                    High("Redação da semana",
                        """
                        Escreva um texto dissertativo-argumentativo de até 30 linhas, com uma proposta de intervenção no final.

                        A nota soma cinco competências, de até 200 pontos cada. Peça para alguém corrigir e reescreva os trechos fracos.
                        """),
                    High("Resolver uma prova antiga",
                        "O Inep publica as provas e os gabaritos no site. Faça com relógio, como no dia, e anote os assuntos que errou."),
                ]),
                new(null, "Revisar",
                [
                    Medium("Refazer as questões que errei",
                        "Sem olhar a resposta. Se errar de novo, o assunto volta para A estudar."),
                ]),
                new(null, "Dominado", []),
            ])),

        new("final-paper", new(
            "TCC sem desespero",
            "Do tema à banca, com as etapas na ordem e um lugar para o que está com o orientador",
            // travado ("Só modificar"): as etapas são as mesmas para todo mundo
            "studies", "purple", "dashed", AllowNewTasks: false,
            [
                new("todo", "A Fazer",
                [
                    Low("Como usar este quadro",
                        """
                        As tarefas estão na ordem em que costumam acontecer. Puxe uma ou duas por vez para Em Andamento.

                        Mandou algo para o orientador? Mova para Com o orientador e siga em outra parte enquanto espera.
                        """),
                    High("Ler o manual de TCC da faculdade",
                        "Prazos, formato e número de páginas mudam de curso para curso. Anexe o manual nesta tarefa."),
                    High("Escolher o tema e escrever a pergunta",
                        "Um bom tema cabe em uma pergunta que você consegue responder no prazo. Se couberem três, está grande demais."),
                    High("Combinar as datas com o orientador",
                        "Defina de quanto em quanto tempo vocês se falam e quando ele precisa receber cada parte."),
                    Medium("Buscar as referências",
                        "Google Acadêmico, SciELO e o repositório da sua faculdade são bons começos. Guarde o link e a citação de tudo que ler."),
                    Medium("Definir a metodologia", "Como você vai responder à pergunta: entrevistas, dados, revisão de textos, experimento."),
                    Medium("Escrever o referencial teórico", ""),
                    Medium("Coletar e analisar os dados", ""),
                    Medium("Escrever os resultados", ""),
                    Medium("Escrever a conclusão e, por último, a introdução",
                        "É mais fácil apresentar o trabalho depois de saber como ele termina."),
                    Medium("Revisar as normas da ABNT", "Citações, referências, margens e numeração. Reserve um dia só para isso."),
                    Medium("Montar os slides e ensaiar em voz alta", "Com cronômetro, dentro do tempo que a banca dá."),
                ]),
                new("in-progress", "Em Andamento", []),
                new(null, "Com o orientador", []),
                Done(),
            ])),

        new("job-search", new(
            "Busca de emprego",
            "Acompanhe cada candidatura, do currículo à proposta, sem perder nenhum retorno",
            "work", "green", "gradient", AllowNewTasks: true,
            [
                new(null, "Preparar",
                [
                    Low("Como usar este quadro",
                        """
                        Faça as tarefas desta coluna antes de sair enviando currículo.

                        Depois, crie uma tarefa para cada vaga, com o link e a data na descrição. Mova conforme ela avança.
                        """),
                    High("Atualizar o currículo",
                        "Uma ou duas páginas. Em cada experiência, conte o que melhorou por sua causa, e não só o que você fazia."),
                    High("Atualizar o LinkedIn", "Título, resumo e as mesmas datas do currículo."),
                    Medium("Avisar conhecidos que está procurando",
                        "Diga o tipo de vaga que quer. Muita indicação nasce de uma conversa simples."),
                ]),
                new(null, "Quero me candidatar",
                [
                    Medium("Separar 5 vagas que combinam com você",
                        "Uma tarefa por vaga. Ajuste o currículo para cada uma, usando as palavras do anúncio que forem verdade para você."),
                ]),
                new(null, "Currículo enviado",
                [
                    Low("Perguntar sobre as que não responderam",
                        "Depois de uma ou duas semanas, uma mensagem curta e educada é bem-vinda."),
                ]),
                new(null, "Entrevista",
                [
                    High("Preparar a entrevista",
                        """
                        - Leia o site da empresa e a descrição da vaga de novo
                        - Separe duas histórias suas: um problema resolvido e um erro que ensinou algo
                        - Leve três perguntas para fazer
                        """),
                ]),
                new(null, "Proposta",
                [
                    Medium("Comparar além do salário",
                        "Benefícios, tipo de contrato, horário, deslocamento e chance de crescer. Peça a proposta por escrito."),
                ]),
                new(null, "Não foi dessa vez", []),
            ])),

        new("content-calendar", new(
            "Calendário de conteúdo",
            "Da ideia à publicação: veja o que falta gravar, editar e postar",
            "creative", "pink", "gradient", AllowNewTasks: true,
            [
                new(null, "Ideias",
                [
                    Low("Como usar este quadro",
                        """
                        Cada tarefa é um conteúdo. Ele nasce aqui e anda até Publicado.

                        Troque estas sugestões pelas suas e escreva a data de publicação no título. Exemplo: 12/03, perguntas dos seguidores.
                        """),
                    Medium("Responder a uma pergunta que sempre fazem", "Olhe os comentários e as mensagens. A dúvida de um costuma ser a de muitos."),
                    Medium("Ensinar algo em 3 passos", ""),
                    Medium("Mostrar os bastidores", "Como você trabalha, com a bagunça e tudo."),
                    Low("Contar um erro e o que aprendeu", ""),
                    Low("Refazer um conteúdo antigo que foi bem", "Outro formato, mesma ideia. Quem chegou depois ainda não viu."),
                ]),
                new(null, "Roteiro",
                [
                    High("Escrever a primeira frase",
                        "Ela decide se a pessoa fica. Diga logo o que ela vai ganhar."),
                    Medium("Escolher um pedido só para o final", "Comentar, salvar ou visitar o link. Pedir tudo junto dilui."),
                ]),
                new(null, "Gravando",
                [
                    Medium("Gravar vários no mesmo dia", "Luz, som e cenário montados uma vez só."),
                ]),
                new(null, "Editando",
                [
                    Medium("Colocar legenda", "Muita gente assiste sem som, e quem não ouve também precisa entender."),
                ]),
                new(null, "Publicado",
                [
                    Low("Anotar o resultado depois de uma semana",
                        "Escreva os números na descrição de cada conteúdo. No fim do mês, veja o que os melhores têm em comum."),
                ]),
            ])),

        new("meal-prep", new(
            "Marmitas da semana",
            "Cardápio, compras e preparo em um dia só, para comer bem sem cozinhar toda noite",
            "health", "orange", "solid", AllowNewTasks: true,
            [
                new(null, "Cardápio",
                [
                    Low("Como usar este quadro",
                        """
                        Siga as colunas da esquerda para a direita: escolha os pratos, compre e cozinhe.

                        Na semana seguinte, arraste as tarefas de volta e troque só os pratos.
                        """),
                    High("Contar quantas refeições você precisa", "Exemplo: almoço de segunda a sexta são 5 marmitas."),
                    High("Escolher 2 ou 3 pratos",
                        "Monte cada um com um grão, uma proteína e legumes. Mais que três pratos na primeira vez cansa."),
                    Low("Ver o que já tem em casa", "Comece o cardápio pelo que está perto de vencer."),
                ]),
                new(null, "Compras",
                [
                    High("Grãos e massas", "Arroz, feijão, lentilha, macarrão."),
                    High("Proteínas", "Frango, carne, ovos, grão-de-bico, tofu."),
                    High("Legumes e verduras", "Folhas cruas não congelam bem: deixe a salada para o dia."),
                    Medium("Potes com tampa que vão ao freezer", ""),
                ]),
                new(null, "Dia do preparo",
                [
                    High("Cozinhar primeiro o que demora mais", "Feijão e assados no fogo, legumes enquanto isso."),
                    High("Separar em porções", "Assim que parar de soltar vapor, tampe e leve para gelar. Não deixe esfriando em cima da pia por horas."),
                    Medium("Etiquetar com o prato e a data", ""),
                    Medium("Geladeira para já, freezer para depois",
                        "Deixe na geladeira só o que vai comer em até 3 dias. O resto congela. Para descongelar, passe para a geladeira na noite anterior."),
                ]),
                Done("Pronto"),
            ])),

        new("moving-house", new(
            "Mudança de casa",
            "Contrato, caixas, frete e troca de endereço, cada coisa no seu tempo",
            "home", "orange", "gradient", AllowNewTasks: true,
            [
                new(null, "Um mês antes",
                [
                    Low("Como usar este quadro",
                        "As colunas são os prazos. Mova cada tarefa para Concluído quando terminar e, se mais gente vai mudar com você, convide para dividir."),
                    High("Ler o contrato com calma", "Prazo, reajuste, multa e quem paga o quê. Anexe uma cópia aqui."),
                    High("Avisar que vai sair", "Quem aluga precisa avisar com antecedência. O prazo está no contrato atual."),
                    High("Pedir três orçamentos de frete", "Pergunte se inclui montagem, embalagem e seguro. Confirme por escrito."),
                    Medium("Doar ou vender o que não vai junto", "Cada coisa a menos é uma caixa a menos."),
                    Medium("Juntar caixas, fita e jornal", "Mercados e farmácias costumam dar as caixas."),
                ]),
                new(null, "Uma semana antes",
                [
                    High("Pedir luz, água, gás e internet na casa nova", "A internet pode levar dias para instalar. Peça primeiro."),
                    High("Encaixotar por cômodo", "Escreva na caixa o cômodo e o que tem dentro. Livros vão em caixas pequenas."),
                    Medium("Trocar o endereço", "Banco, trabalho, escola, lojas e plano de saúde."),
                    Medium("Separar a mala dos primeiros dias", "Roupa, remédios, carregador, documentos e papel higiênico."),
                ]),
                new(null, "No dia",
                [
                    High("Fotografar a casa antiga vazia", "Ajuda se houver dúvida na vistoria de saída."),
                    High("Levar documentos e objetos de valor com você", ""),
                    Medium("Conferir as caixas na chegada", "Numere antes e risque uma por uma."),
                ]),
                new(null, "Casa nova",
                [
                    High("Anotar os defeitos na vistoria de entrada", "Com foto e data, e envie para a imobiliária ou o dono."),
                    Medium("Trocar o segredo da fechadura", "Você não sabe quem tem cópia. No aluguel, combine antes com o dono."),
                    Medium("Montar primeiro as camas e o banheiro", "O resto pode esperar até amanhã."),
                ]),
                Done(),
            ])),

        new("dream-trip", new(
            "Viagem dos sonhos",
            "Destino, documentos, reservas e mala, tudo resolvido antes de embarcar",
            "other", "teal", "dashed", AllowNewTasks: true,
            [
                new(null, "Planejar",
                [
                    Low("Como usar este quadro",
                        """
                        Resolva uma coluna de cada vez: Planejar, Reservar e Antes de ir.

                        Anexe passagens e reservas nas tarefas, para achar tudo em um lugar só. Vai com alguém? Convide para o quadro.
                        """),
                    High("Definir quanto dá para gastar", "Transporte, hospedagem, comida, passeios e uma folga para imprevistos."),
                    High("Escolher o destino e a época", "Veja o clima e os feriados de lá. Fora da alta temporada costuma sair mais barato."),
                    High("Conferir os documentos exigidos",
                        "Fora do Brasil, veja se precisa de visto e de vacina. Muitos países pedem passaporte com pelo menos 6 meses de validade."),
                ]),
                new(null, "Reservar",
                [
                    High("Passagens", "Compare com um ou dois dias de diferença. Confira se a mala despachada está no preço."),
                    High("Hospedagem", "Olhe a localização no mapa e as regras de cancelamento antes do preço."),
                    Medium("Seguro viagem", "Alguns países exigem. Mesmo onde não exigem, atendimento médico fora pode custar caro."),
                    Low("Passeios que esgotam", "Só os que precisam de hora marcada. Deixe o resto livre."),
                ]),
                new(null, "Antes de ir",
                [
                    High("Separar documentos e uma cópia digital", ""),
                    Medium("Avisar o banco ou liberar o cartão para uso fora", ""),
                    Medium("Baixar mapas para usar sem internet", ""),
                    Medium("Fazer a mala", "Remédios de uso contínuo vão na bagagem de mão, com a receita."),
                    Low("Combinar quem cuida da casa, das plantas e dos bichos", ""),
                ]),
                new(null, "Durante a viagem",
                [
                    Low("Lugares para conhecer", "Crie uma tarefa para cada um e mova para Concluído depois da visita."),
                ]),
                Done(),
            ])),
    ];

    // o conteúdo no idioma do pedido. null = em português, que já está no banco
    public static SaveTemplateRequest? Translated(string? key) =>
        key is null ? null : Catalog?.FirstOrDefault(t => t.Key == key)?.Content;

    public static string TitleOf(string? key, string title) => Translated(key)?.Title ?? title;

    // título e resumo em todos os idiomas: a busca acha pelo que a pessoa está vendo
    public static string SearchTextOf(string key, SaveTemplateRequest content) =>
        string.Join(' ', new[] { content }
            .Concat(new[] { OfficialTemplatesEn.All, OfficialTemplatesEs.All }.SelectMany(all => all.Where(t => t.Key == key)).Select(t => t.Content))
            .Select(c => $"{c.Title} {c.Summary}"));

    private static IReadOnlyList<OfficialTemplate>? Catalog => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName switch
    {
        "en" => OfficialTemplatesEn.All,
        "es" => OfficialTemplatesEs.All,
        _ => null,
    };

    internal static TemplateColumnRequest Done(string name = "Concluído") => new("done", name, []);

    internal static TemplateTaskRequest High(string title, string description) => new(title, description, "high");
    internal static TemplateTaskRequest Medium(string title, string description) => new(title, description, "medium");
    internal static TemplateTaskRequest Low(string title, string description) => new(title, description, "low");
}
