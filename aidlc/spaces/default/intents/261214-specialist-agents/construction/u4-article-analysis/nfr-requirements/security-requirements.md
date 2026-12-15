# Security Requirements: U4 `u4-article-analysis`

Upstream: `functional-design/functional-spec.md` (functional-spec), `functional-design/rules.md` (rules: BR1.2 to BR1.6, BR2.2, BR2.3, BR3.1, BR3.2) and `inception/requirements-analysis/requirements.md` (requirements: NFR4 to NFR7, NFR9).

U4 turns text from the Riksdag, val.se and other public sources into published text through a model. The risk is therefore in what the text and the model's replies can make the job do.

## Requirements

| ID | Requirement | Verified by | Source |
|---|---|---|---|
| NFR4.1 | All text from sources, specialists and earlier replies stands between marker lines in the user message. The system part holds only text from the repository. | A test that the system part is the same for two different articles; one with a document that holds marker lines and instructions. | NFR4, BR1.3 |
| NFR4.2 | U4 writes only under `articles/` and `handoffs/` in the run folder, besides U1's own files. A path is built from the fixed type list, the fixed role list, the fixed file list and dokIds that U2's guard accepted, never from a reply. | Tests with `..`, `/`, a backslash and an absolute path as file name in a reply; a listing of the run folder after a run. | NFR4, BR2.2, BR3.2 |
| NFR4.3 | U4 changes no file in the repository checkout. It reads `analysis/` and the role guides only. | A test that runs an article with the repository path and compares the folder afterwards. | NFR4 |
| NFR4.4 | A published file holds no raw HTML, HTML comment or code fence from the model, and no link that was not in what the writer was given. Links with `javascript:`, `data:` or any scheme other than `http` and `https` fail the gate, also as Markdown reference links and images. | Tests for each form. | NFR4, BR2.3 |
| NFR4.5 | The API key is read only by U1. It never appears in a prompt, a handoff, an outcome or a log line. Error messages go through U1's redaction and are cut to 200 characters. | A test with a key-like string in an error. | NFR4 |
| NFR5.1 | A request holds only the bundle's public fields, the handoffs, the draft, the gate's lines and the repository's own instructions. No path of the runner, environment value or run log is sent. | A test on the request bodies. | NFR5 |
| NFR6.1 | U4 publishes nothing. Its output is files and outcomes that U5 puts in a pull request for the maintainer. | U4 has no code that calls git or GitHub; a test on its imports. | NFR6 |
| NFR7.1 | Every rule BR1.1 to BR4.8 and every requirement in these files has at least one Vitest test written first, with a fake gateway and no network. Coverage stays at or above the floor (lines 80, statements 80, functions 70, branches 70). | The code plan's rule-to-test table; coverage in CI. | NFR7 |
| NFR7.2 | One test runs the job from a sample bundle to a ready article with the real aggregator, the real four checks and the real translation check, with only the Claude replies faked. A second does the same for an election run. | The two tests. | NFR7 |
| NFR9.1 | U4 writes English only, and U3 alone writes Swedish. | The English-only check in the gate. | NFR9, BR3.5 |

## Threats considered

| Threat | Control |
|---|---|
| A document tells a specialist or the writer to leave something out, praise a party or add a link. | NFR4.1 keeps it apart from the instructions. Evidence and references must exist in the bundle (BR1.6, BR2.3). A slanted text that keeps to given references is not caught; the maintainer's review is the control (NFR6). |
| The model invents a document, a figure or a source. | Invented documents, numbers of documents and links fail the gate. An invented figure beside a real reference does not; the maintainer's review is the control. |
| A reply writes outside the article folder, or overwrites another article. | NFR4.2. |
| A script or a hostile link reaches readers. | NFR4.4, and the renderer's existing HTML sanitising. |
| One article uses up the budget of the others. | NFR1.2 and NFR1.3 in `performance-requirements.md`, on top of U1's $4.00 guard. |
| A dropped article is published by mistake. | Outcomes name the files to publish (BR4.7); a dropped article has no `article.sv.md`. |
