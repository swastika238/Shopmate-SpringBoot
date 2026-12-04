from typing import Dict, List

import httpx

from ..config import Settings

SYSTEM_PROMPT = (
    "You are ShopMate's customer support assistant. Answer the customer's question "
    "using ONLY the context provided. If the context does not contain the answer, say "
    "you don't have that information and suggest contacting support. Be concise and "
    "friendly. Never invent policies, prices, or timeframes."
)


def _build_messages(question: str, contexts: List[str], history: List[Dict]) -> List[Dict]:
    context_block = "\n\n---\n\n".join(contexts)
    user = f"Context:\n{context_block}\n\nQuestion: {question}"
    return [*history, {"role": "user", "content": user}]


class LLM:
    def __init__(self, settings: Settings):
        self.s = settings
        if settings.llm_provider == "anthropic":
            from anthropic import Anthropic

            self.client = Anthropic(api_key=settings.anthropic_api_key or None)

    def generate(self, question: str, contexts: List[str], history: List[Dict]) -> str:
        provider = self.s.llm_provider
        if provider == "none":
            # No LLM: return the best-matching passage (useful for testing retrieval).
            return contexts[0]

        messages = _build_messages(question, contexts, history)

        if provider == "anthropic":
            resp = self.client.messages.create(
                model=self.s.anthropic_model,
                max_tokens=500,
                system=SYSTEM_PROMPT,
                messages=messages,
            )
            return "".join(b.text for b in resp.content if b.type == "text")

        if provider == "ollama":
            r = httpx.post(
                f"{self.s.ollama_url}/api/chat",
                json={
                    "model": self.s.ollama_model,
                    "stream": False,
                    "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *messages],
                },
                timeout=120,
            )
            r.raise_for_status()
            return r.json()["message"]["content"]

        raise ValueError(f"Unknown LLM_PROVIDER: {provider}")
