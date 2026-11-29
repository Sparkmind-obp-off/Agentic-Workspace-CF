# LangSmith Observability Integration

Status: **not connected** (owner account required).

Decision: **REUSE LangSmith; do not build a tracing system.**
- Traces are produced by the LangGraph graph running inside Agent Server (configure `LANGSMITH_API_KEY`/project there). The Worker does not emit traces in this phase, keeping CPU within the Workers Free 10 ms budget and avoiding a second trace pipeline.
- Correlation: every Agent Server thread/run is created with `metadata.workspace_id` and `metadata.workspace_run_id`, so LangSmith runs can be filtered by workspace run id.
- Pricing (verified 2026-11-29): Developer plan $0, 1 seat, 5k base traces/month then pay-as-you-go; Plus $39/seat/month, 10k traces/month. Pay-as-you-go overage is billing → owner approval and a spend review before production traffic.

Future (optional): emit a lightweight trace for control-plane decisions (approval wait time, rejections) using the `langsmith` client from a Queue consumer, not from the request path.
