"""AI chat endpoints."""

from __future__ import annotations

from fastapi import APIRouter, status

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.chat import ChatMessageOut, ChatRequest, ChatResponse, ConversationOut
from app.services.chat_service import ChatService

router = APIRouter()


@router.post(
    "/conversations",
    response_model=ApiResponse[ConversationOut],
    status_code=status.HTTP_201_CREATED,
)
def create_conversation(db: DbSession, current_user: CurrentUser, title: str = "New conversation"):
    conversation = ChatService(db).create_conversation(current_user, title)
    return ok(ConversationOut.model_validate(conversation))


@router.get("/conversations", response_model=ApiResponse[list[ConversationOut]])
def list_conversations(db: DbSession, current_user: CurrentUser):
    conversations = ChatService(db).list_conversations(current_user)
    return ok([ConversationOut.model_validate(conversation) for conversation in conversations])


@router.get("/conversations/{conversation_id}", response_model=ApiResponse[list[ChatMessageOut]])
def get_conversation(db: DbSession, current_user: CurrentUser, conversation_id: str):
    conversation = ChatService(db).get_conversation(current_user, conversation_id)
    return ok([ChatMessageOut.model_validate(message) for message in conversation.messages])


@router.delete("/conversations/{conversation_id}", response_model=ApiResponse[dict])
def delete_conversation(db: DbSession, current_user: CurrentUser, conversation_id: str):
    ChatService(db).delete_conversation(current_user, conversation_id)
    return ok({"deleted": True})


@router.post("/messages", response_model=ApiResponse[ChatResponse])
def send_message(db: DbSession, current_user: CurrentUser, payload: ChatRequest):
    service = ChatService(db)
    conversation_id = payload.conversation_id
    if not conversation_id:
        conversation = service.create_conversation(current_user, payload.message[:60])
        conversation_id = conversation.id
    _conversation, response = service.send_message(current_user, conversation_id, payload.message)
    return ok(response)
