/** Chat d'équipe (migration 0053) : longueur maximale d'un message, la même que la base. */
export const CHAT_MAX = 1000;

export type ChatMessage = {
  id: string;
  author_id: string | null;
  author_name: string;
  body: string | null;
  created_at: string;
  is_deleted: boolean;
  hidden_by_other: boolean;
  is_mine: boolean;
};

export type MyChat = { team_id: string; team_name: string; unread: number; last_message_at: string | null };
