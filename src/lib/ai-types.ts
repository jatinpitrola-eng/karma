// Shared message shape for the KARMA AI support routes (client + server safe)
export type ChatMessage = { role: "user" | "assistant"; content: string };
