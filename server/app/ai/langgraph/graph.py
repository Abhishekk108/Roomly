"""LangGraph graph definition for the meeting summary pipeline.

The graph runs two nodes in sequence:

1. **update_live_summary** – produces an updated rolling summary from
   existing summary + new transcript text.
2. **extract_action_items** – extracts structured action items and decisions
   from the transcript.

The compiled graph is a module-level singleton so the compilation cost is
paid once.
"""

from langgraph.graph import END, START, StateGraph

from app.ai.langgraph.nodes import extract_action_items, update_live_summary
from app.ai.langgraph.state import GraphState


def build_summary_graph():
    """Build and compile the summary LangGraph."""
    builder = StateGraph(GraphState)
    builder.add_node("update_live_summary", update_live_summary)
    builder.add_node("extract_action_items", extract_action_items)
    builder.add_edge(START, "update_live_summary")
    builder.add_edge("update_live_summary", "extract_action_items")
    builder.add_edge("extract_action_items", END)
    return builder.compile()


# Singleton — compilation is expensive and only needs to happen once.
summary_graph = build_summary_graph()
