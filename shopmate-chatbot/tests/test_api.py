def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["chunks_indexed"] > 0


def test_chat_returns_grounded_answer_with_sources(client):
    r = client.post("/chat", json={"question": "How many days do I have to return an item?"})
    assert r.status_code == 200
    body = r.json()
    assert body["grounded"] is True
    assert "returns.md" in [s["source"] for s in body["sources"]]
    assert "30 days" in body["answer"]


def test_chat_shipping_question(client):
    body = client.post("/chat", json={"question": "How much is express shipping?"}).json()
    assert body["sources"][0]["source"] == "shipping.md"


def test_unknown_topic_falls_back(client):
    body = client.post("/chat", json={"question": "zebra quantum helicopter xylophone"}).json()
    assert body["grounded"] is False
    assert body["sources"] == []


def test_empty_question_rejected(client):
    assert client.post("/chat", json={"question": ""}).status_code == 422


def test_reingest(client):
    r = client.post("/ingest")
    assert r.status_code == 200
    assert r.json()["documents"] == 5
