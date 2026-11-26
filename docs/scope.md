# Scope

Read Catalog, Collection, Feature, Asset and Link metadata; preserve unknown fields; traverse links with cycle protection; resolve HREFs relative to the containing document, including redirect targets. Author Portolan 0.3.0 graphs, edit metadata and documentation, and generate deterministic UTF-8 PUT/DELETE plans. Registry access and basic structural validation are parity targets, not yet implemented. Java's strict metadata profile is optional future scope, not a prerequisite for Python parity.

Non-goals: geospatial data processing, conversion, checksums, publishing, storage reconciliation, CLI state, mandatory cloud dependencies, duplicating Rashid. Registry snapshot download is a distinct optional I/O feature, not WritePlan materialization.
