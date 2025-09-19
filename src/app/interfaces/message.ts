interface Message {
    id?: number;
    fromId: number;
    toId: number;
    text: string;
    createdAt?: string;
}