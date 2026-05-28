export type MessageType = 'chat' | 'join' | 'leave' | 'users' | 'create_chat' | 'switch_chat';

export interface Message {
    type: MessageType;
    username: string;
    text: string;
    timestamp: string;
    chatId?: string;  // ID чата, к которому относится сообщение
}

export interface Chat {
    id: string;
    name: string;
    createdAt: string;
    lastMessage?: string;
    lastMessageTime?: string;
    unreadCount: number;
}

export interface UserListMessage {
    type: 'users';
    users: string[];
    total: number;
}

export interface SendMessageRequest {
    type: 'chat';
    text: string;
    chatId: string;
}

export interface SwitchChatRequest {
    type: 'switch_chat';
    chatId: string;
}

export interface CreateChatRequest {
    type: 'create_chat';
    name: string;
}