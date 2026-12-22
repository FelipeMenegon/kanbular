// quem está com o quadro aberto agora (igual ao PresentPerson da API)
export interface PresentPerson {
  userId: number;
  taskId: number | null;
  kind: 'drag' | 'open' | null; // arrastando ou com a task aberta; null = só olhando
}

export interface BoardPresence {
  projectId: number;
  people: PresentPerson[];
}

// resposta do JoinBoard: a versão diz se o quadro que já está na tela está em dia
export interface BoardJoined {
  version: number;
  people: PresentPerson[];
}
