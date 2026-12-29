from langgraph.constants import START
from langgraph.graph import END, StateGraph

from agent.nodes.action_items import extract_action_items
from agent.nodes.decisions import extract_decisions
from agent.nodes.questions import extract_questions
from agent.nodes.summary import update_summary
from agent.state import MeetingState


def build_graph():
    graph = StateGraph(MeetingState)

    graph.add_node("extract_action_items", extract_action_items)
    graph.add_node("extract_decisions", extract_decisions)
    graph.add_node("extract_questions", extract_questions)
    graph.add_node("update_summary", update_summary)

    # All 4 nodes run in parallel from START
    graph.add_edge(START, "extract_action_items")
    graph.add_edge(START, "extract_decisions")
    graph.add_edge(START, "extract_questions")
    graph.add_edge(START, "update_summary")

    graph.add_edge("extract_action_items", END)
    graph.add_edge("extract_decisions", END)
    graph.add_edge("extract_questions", END)
    graph.add_edge("update_summary", END)

    return graph.compile()


meeting_graph = build_graph()
