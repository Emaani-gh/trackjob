from ai.config import MAX_TOKENS, MODEL
import anthropic

client = anthropic.Anthropic()

def main():
    response = client.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS,
        messages=[{"role" : "user", "content":"Say hello in one short sentence."}]
    )
    for block in response.content:
        if block.type == "text":
            print(block.text)