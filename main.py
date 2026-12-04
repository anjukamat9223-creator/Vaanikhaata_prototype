import asyncio
import os
import time
import uuid
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types

app = FastAPI(title="VaaniKhata Prototype")
app.mount("/static", StaticFiles(directory="frontend"), name="static")

API_KEY = os.environ.get("GEMINI_API_KEY", "")
client = genai.Client(api_key=API_KEY, http_options={"api_version": "v1alpha"}) if API_KEY else None

SHOP_STATE = {
    "customers": {
        "ramesh": {"name": "Ramesh", "balance": 400, "credit_limit": 1000},
        "suresh": {"name": "Suresh", "balance": 450, "credit_limit": 500},
    },
    "inventory": {
        "parle-g": {"item": "Parle-G", "stock": 4, "reorder_threshold": 10, "default_reorder_qty": 20},
        "tata salt": {"item": "Tata Salt", "stock": 25, "reorder_threshold": 10, "default_reorder_qty": 15},
    },
    "reorders": [],
    "pending_approvals": [],
    "action_history": [],
    "traces": [],
}


def log_trace(step: str, payload: dict):
    entry = {
        "id": str(uuid.uuid4())[:8],
        "timestamp": time.strftime("%H:%M:%S"),
        "step": step,
        "payload": payload,
    }
    SHOP_STATE["traces"].insert(0, entry)
    SHOP_STATE["traces"] = SHOP_STATE["traces"][:40]
    return entry


def check_shop_rules(customer_name: str, credit_amount: float = 0, item_name: str | None = None, reorder_qty: int | None = None):
    c_key = customer_name.strip().lower()
    customer = SHOP_STATE["customers"].get(c_key)

    result = {
        "customer_found": bool(customer),
        "customer": customer,
        "projected_balance": None,
        "credit_breach": False,
        "stock_info": None,
        "suggested_reorder_qty": reorder_qty,
    }

    if customer:
        projected = customer["balance"] + float(credit_amount or 0)
        result["projected_balance"] = projected
        result["credit_breach"] = projected > customer["credit_limit"]

    if item_name:
        i_key = item_name.strip().lower()
        item = SHOP_STATE["inventory"].get(i_key)
        if item:
            result["stock_info"] = item
            if reorder_qty is None and item["stock"] <= item["reorder_threshold"]:
                result["suggested_reorder_qty"] = item["default_reorder_qty"]

    log_trace("tool:check_shop_rules", result)
    return result


def record_credit_and_reorder(customer_name: str, credit_amount: float = 0, item_name: str | None = None, reorder_qty: int = 0):
    c_key = customer_name.strip().lower()
    customer = SHOP_STATE["customers"].get(c_key)

    if customer and credit_amount > 0 and (customer["balance"] + credit_amount > customer["credit_limit"]):
        approval_id = f"APR-{str(uuid.uuid4())[:6].upper()}"
        approval = {
            "id": approval_id,
            "customer_key": c_key,
            "customer_name": customer["name"],
            "credit_amount": float(credit_amount),
            "item_name": item_name,
            "reorder_qty": int(reorder_qty or 0),
            "status": "PENDING_OWNER_APPROVAL",
            "reason": f"Credit limit breach ({customer['balance']} + {credit_amount} > {customer['credit_limit']})",
        }
        SHOP_STATE["pending_approvals"].insert(0, approval)
        log_trace("tool:request_owner_approval", approval)
        return {"status": "PENDING_APPROVAL", "approval": approval}

    action_id = f"ACT-{str(uuid.uuid4())[:6].upper()}"
    undo_record = {
        "action_id": action_id,
        "expires_at": time.time() + 300,
        "customer_key": c_key if customer else None,
        "prev_balance": customer["balance"] if customer else None,
        "credit_added": float(credit_amount or 0),
        "reorder_added": None,
    }

    if customer and credit_amount > 0:
        customer["balance"] += float(credit_amount)

    if item_name and reorder_qty and reorder_qty > 0:
        i_key = item_name.strip().lower()
        inv = SHOP_STATE["inventory"].get(i_key)
        reorder_entry = {
            "id": f"ORD-{str(uuid.uuid4())[:6].upper()}",
            "item": inv["item"] if inv else item_name,
            "qty": int(reorder_qty),
            "status": "REORDER_QUEUED",
        }
        SHOP_STATE["reorders"].insert(0, reorder_entry)
        undo_record["reorder_added"] = reorder_entry["id"]

    SHOP_STATE["action_history"].insert(0, undo_record)
    outcome = {
        "status": "COMMITTED",
        "action_id": action_id,
        "undo_available_seconds": 300,
        "customer": customer,
        "reorders": SHOP_STATE["reorders"][:3],
    }
    log_trace("tool:record_credit_and_reorder", outcome)
    return outcome


@app.get("/")
async def serve_index():
    return FileResponse("frontend/index.html")


@app.get("/api/state")
async def get_state():
    now = time.time()
    active_undos = [
        {
            "action_id": a["action_id"],
            "remaining_seconds": max(0, int(a["expires_at"] - now)),
        }
        for a in SHOP_STATE["action_history"]
        if a["expires_at"] > now
    ]
    return {
        "customers": list(SHOP_STATE["customers"].values()),
        "inventory": list(SHOP_STATE["inventory"].values()),
        "reorders": SHOP_STATE["reorders"],
        "pending_approvals": [p for p in SHOP_STATE["pending_approvals"] if p["status"] == "PENDING_OWNER_APPROVAL"],
        "active_undos": active_undos,
        "traces": SHOP_STATE["traces"],
    }


@app.post("/api/approve/{approval_id}")
async def approve_request(approval_id: str):
    for p in SHOP_STATE["pending_approvals"]:
        if p["id"] == approval_id and p["status"] == "PENDING_OWNER_APPROVAL":
            p["status"] = "APPROVED"
            log_trace("owner:approved_request", {"approval_id": approval_id})
            cust = SHOP_STATE["customers"].get(p["customer_key"])
            if cust:
                projected = cust["balance"] + p["credit_amount"]
                if projected > cust["credit_limit"]:
                    cust["credit_limit"] = projected
            committed = record_credit_and_reorder(
                customer_name=p["customer_name"],
                credit_amount=p["credit_amount"],
                item_name=p["item_name"],
                reorder_qty=p["reorder_qty"],
            )
            return {"ok": True, "committed": committed}
    return {"ok": False, "error": "Approval not found"}


@app.post("/api/undo/{action_id}")
async def undo_action(action_id: str):
    now = time.time()
    for idx, act in enumerate(SHOP_STATE["action_history"]):
        if act["action_id"] == action_id:
            if now > act["expires_at"]:
                return {"ok": False, "error": "5-minute undo window expired"}
            if act["customer_key"] and act["prev_balance"] is not None:
                SHOP_STATE["customers"][act["customer_key"]]["balance"] = act["prev_balance"]
            if act["reorder_added"]:
                SHOP_STATE["reorders"] = [r for r in SHOP_STATE["reorders"] if r["id"] != act["reorder_added"]]
            SHOP_STATE["action_history"].pop(idx)
            log_trace("tool:undo_last_action", {"action_id": action_id, "restored": True})
            return {"ok": True, "action_id": action_id}
    return {"ok": False, "error": "Action not found"}


TOOLS = [check_shop_rules, record_credit_and_reorder]
TOOL_MAP = {
    "check_shop_rules": check_shop_rules,
    "record_credit_and_reorder": record_credit_and_reorder,
}

SYSTEM_INSTRUCTION = """
You are VaaniKhata, a helpful voice assistant for Indian kirana and MSME shopkeepers.
Understand Hinglish, Hindi, Tanglish, Tamil, and English, including mid-sentence corrections and noisy counters.
Always call `check_shop_rules` before committing credit or reorder actions.
Read back details clearly in the user's language before or when committing, and call `record_credit_and_reorder` when appropriate.
If `record_credit_and_reorder` returns PENDING_APPROVAL because of credit limit, inform the shopkeeper that owner approval is needed.
Keep spoken responses short, natural, and practical for a busy shop counter.
"""


@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket):
    await websocket.accept()

    if not client:
        await websocket.send_json({"type": "error", "message": "GEMINI_API_KEY is not set on the server."})
        await websocket.close()
        return

    config = types.LiveConnectConfig(
        response_modalities=[types.LiveModality.AUDIO],
        system_instruction=SYSTEM_INSTRUCTION,
        tools=TOOLS,
    )

    try:
        async with client.aio.live.connect(model="gemini-4-live", config=config) as session:
            await websocket.send_json({"type": "status", "message": "Connected to Gemini Live (gemini-4-live)"})

            async def from_client():
                while True:
                    msg = await websocket.receive_json()
                    msg_type = msg.get("type")
                    if msg_type == "audio":
                        pcm_bytes = bytes.fromhex(msg["hex"])
                        log_trace("voice:audio_chunk", {"bytes": len(pcm_bytes)})
                        await session.send_realtime_input(
                            audio=types.Blob(data=pcm_bytes, mime_type="audio/pcm;rate=16000")
                        )
                    elif msg_type == "text":
                        text = msg.get("text", "").strip()
                        if text:
                            log_trace("input:utterance", {"text": text})
                            await session.send_realtime_input(text=text)

            async def from_gemini():
                async for response in session.receive():
                    server_content = response.server_content
                    if server_content:
                        if server_content.interrupted:
                            log_trace("live:barge_in_detected", {"interrupted": True})
                            await websocket.send_json({"type": "interrupted"})
                        model_turn = server_content.model_turn
                        if model_turn:
                            for part in model_turn.parts:
                                if part.text:
                                    await websocket.send_json({"type": "assistant_text", "text": part.text})
                                if part.inline_data and part.inline_data.data:
                                    await websocket.send_json({
                                        "type": "audio_out",
                                        "hex": part.inline_data.data.hex(),
                                    })

                    tool_call = response.tool_call
                    if tool_call and tool_call.function_calls:
                        fn_responses = []
                        for fc in tool_call.function_calls:
                            fn = TOOL_MAP.get(fc.name)
                            args = dict(fc.args or {})
                            log_trace(f"adk:call:{fc.name}", args)
                            res = fn(**args) if fn else {"error": f"Unknown tool {fc.name}"}
                            fn_responses.append(
                                types.FunctionResponse(
                                    name=fc.name,
                                    id=fc.id,
                                    response={"result": res},
                                )
                            )
                            await websocket.send_json({"type": "state_updated"})
                        await session.send_tool_response(function_responses=fn_responses)

            await asyncio.gather(from_client(), from_gemini())

    except WebSocketDisconnect:
        pass
    except Exception as e:
        await websocket.send_json({"type": "error", "message": str(e)})
