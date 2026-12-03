# Scope

Read Catalog, Collection, Feature, Asset and Link metadata; preserve unknown fields; traverse links with cycle protection; resolve HREFs relative to the containing document, including redirect targets. Strict traversal stops on a linked-document failure. Tolerant traversal keeps independent results and returns structured diagnostics.

Validate the rules covered by Metadata Validation Profile v1 for Portolan 0.2.0 and 0.3.0. Author Portolan 0.3.0 graphs, edit metadata and documentation, preserve large JSON integers, reject invalid managed graph topology, and generate deterministic UTF-8 PUT/DELETE plans.

Non-goals: geospatial data processing, conversion, publishing, storage reconciliation, CLI state, mandatory cloud dependencies, registry access, or duplicating Rashid. The validation API does not check asset bytes, CORS, range support, or live hosting.
