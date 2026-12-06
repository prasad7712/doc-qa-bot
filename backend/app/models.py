from pydantic import BaseModel

# Request/Response models
class QuestionRequest(BaseModel):
    question: str
    chat_history: list = None

class AnswerResponse(BaseModel):
    answer: str
    sources: list[str]