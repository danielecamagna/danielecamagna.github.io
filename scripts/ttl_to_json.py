from rdflib import Graph

g = Graph()

g.parse("./data/knowledge-graph.ttl", format="turtle")

g.serialize(destination="./data/knowledge-graph.json", format="json-ld", indent=4)

print("Conversione completata con successo!")
