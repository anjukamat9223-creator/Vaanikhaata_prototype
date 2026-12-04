Markdown
# VaaniKhata — Voice-Driven Agentic Workflow Prototype

VaaniKhata is a real-time voice-to-voice agentic workflow prototype for Indian kirana and MSME shopkeepers built with the Gemini Live API, FastAPI, and Google Cloud Run. Shopkeepers can speak naturally in Hinglish or Tanglish—including mid-sentence barge-in corrections—to check stock, record credit (*udhaar*) entries, trigger supplier reorders, route credit-limit breaches for owner approval, undo actions within 5 minutes, and inspect live tool-execution traces.

## Repository
- **GitHub:** https://github.com/anjukamat9223-creator/Vaanikhaata_prototype

## Key Prototype Features
- **Live Voice & Barge-In Console:** WebSocket connection to Gemini Live (`gemini-4-live`) with microphone audio streaming, simulated counter-noise toggle, and mid-sentence interruption handling.
- **Multi-Step Business Rule & Tool Orchestration:** `check_shop_rules` and `record_credit_and_reorder` tools validate customer credit limits and inventory reorder thresholds before committing changes.
- **Human-in-the-Loop Approval & 5-Minute Undo:** Out-of-policy credit entries queue for owner approval, while committed writes expose a 5-minute undo action.
- **Real-Time Tool-Execution Trace Inspector:** Displays live timestamps, tool steps, and JSON payloads for every check, approval, commit, or undo.

## Deploy to Google Cloud Run
```bash
git clone [https://github.com/anjukamat9223-creator/Vaanikhaata_prototype.git](https://github.com/anjukamat9223-creator/Vaanikhaata_prototype.git)
cd Vaanikhaata_prototype

gcloud run deploy vaanikhata \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars GEMINI_API_KEY="your-gemini-api-key"

### Next Step: Deploy to Cloud Run for Your Live Link
Open **Google Cloud Shell** (`>_` top right in Google Cloud Console) and run:

```bash
git clone https://github.com/anjukamat9223-creator/Vaanikhaata_prototype.git
cd Vaanikhaata_prototype
gcloud run deploy vaanikhata \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars GEMINI_API_KEY="paste-your-api-key-here"
