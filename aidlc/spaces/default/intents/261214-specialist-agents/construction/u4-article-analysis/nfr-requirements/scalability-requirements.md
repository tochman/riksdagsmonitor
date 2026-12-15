# Scalability Requirements: U4 `u4-article-analysis`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR1.5, BR4.1 to BR4.4) and `inception/requirements-analysis/requirements.md` (requirements: NFR1, NFR2).

Load is one run per weekday with at most four articles, or one election article. It does not grow with readers. Scaling means handling a busy day in the Riksdag.

| ID | Requirement | Measured by |
|---|---|---|
| NFR2.5 | A busy day costs no more per article than a quiet one: the size of every request is bounded by U2's set budget, the 12,000-character handoff and the 9,000-character document list, not by how many documents were found. | A test with 500 found documents and full sets: every request stays under its kind's input limit, counted as characters ÷ 3 plus 5 %. |
| NFR2.6 | At most six Claude calls run at the same time, all for one article. | A test that counts calls in flight. |
| NFR2.7 | U4 adds at most 2 MB to the run folder, which U5 passes on as a workflow artifact. | A test on the folder after the largest run. |
| NFR1.5 | When the budget does not cover every type, the types with the most new documents are written and the rest are named as skipped. | Tests of BR4.1 and BR4.3. |
