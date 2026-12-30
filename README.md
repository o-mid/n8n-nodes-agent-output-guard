# n8n-nodes-agent-output-guard

Agent Output Guard is an n8n community node. It sits after a node that produces agent text and checks that text before the next step uses it. It can enforce a character limit, require a JSON object, and reject a list of blocked phrases.

The node does not call a model. It only inspects the text you pass in.

## Install

This package is not on the npm registry. Install it from a checkout.

```bash
git clone https://github.com/o-mid/n8n-nodes-agent-output-guard.git
cd n8n-nodes-agent-output-guard
npm install
npm run build
```

Load the built node in a local n8n used for development:

```bash
npm run dev
```

`npm run dev` starts n8n with this node loaded. In the editor, search for **Agent Output Guard**.

To install the built package into an existing n8n user folder:

```bash
mkdir -p ~/.n8n/nodes
cd ~/.n8n/nodes
npm install /absolute/path/to/n8n-nodes-agent-output-guard
```

Restart n8n after that install.

## Quickstart

From the checkout, after `npm install`:

```bash
npm run quickstart
```

That command builds the node and runs `scripts/quickstart.js`. The script checks two strings and then runs the node once with a mock execution context. A passing run prints:

```
Passing check:
{
  "ok": true,
  "text": "The order id is 1842.",
  "characterCount": 21,
  "reasons": []
}
Failing check:
{
  "ok": false,
  "text": "The API Key is in the note.",
  "characterCount": 27,
  "reasons": [
    "Text contains the blocked phrase \"api key\"."
  ]
}
Node output:
{
  "output": "The order id is 1842.",
  "orderId": 1842,
  "ok": true,
  "text": "The order id is 1842.",
  "characterCount": 21,
  "reasons": []
}
```

## Use

1. Add **Agent Output Guard** after the node that produces the agent text.
2. Set **Text** to an expression, for example `{{ $json.output }}`.
3. Set **Max Characters** to the longest reply you accept. `0` means no user limit. The node still rejects text longer than 100000 characters.
4. Turn on **Require JSON** when the next node needs a JSON object. Arrays, numbers, strings, booleans, and `null` fail this check. A single markdown fence around the object is accepted.
5. Put phrases you will not accept in **Blocked Phrases**, separated by commas. Matching ignores case. Before matching, the node applies Unicode NFKC, drops zero-width characters, and treats Unicode spaces as ordinary spaces.
6. **On Failure** is **Stop** by default. Choose **Continue** to output the item with `ok: false` and a `reasons` array instead of failing the run.

The node copies the incoming item, then writes `ok`, `text`, `characterCount`, and `reasons` onto it. Other fields stay in place. If an incoming field uses one of those four names, the check result replaces it.

A passing item that arrived as `{ "output": "The order id is 1842.", "orderId": 1842 }` leaves as:

```json
{
	"output": "The order id is 1842.",
	"orderId": 1842,
	"ok": true,
	"text": "The order id is 1842.",
	"characterCount": 21,
	"reasons": []
}
```

A stopped item fails the node with one message that lists every reason. Empty text, a bad limit, text that is not a JSON object, and a blocked phrase are all reported together.

If **Continue On Fail** is on in the node settings, a failed check does not stop later items. The failed item is returned with `ok: false` and an `error` field.

## Example workflow

Import [workflows/example.json](workflows/example.json). It runs the node on a short sentence with a 200 character limit and the phrases `password` and `api key`. Execute it. The output item has `ok: true`.

Change the text to `The API Key is in the note.` and execute again. The node stops, and the message names the phrase.

## Limits

- Phrase matching is a substring check, not a regular expression and not a whole-word check. `password` matches `password123`.
- The node does not detect paraphrases, homoglyphs from other scripts, or a phrase split by punctuation (`api-key`, `apikey`).
- Require JSON accepts one JSON object, or one markdown fence whose body is a JSON object. Extra text outside that object fails.
- Text longer than 100000 characters is rejected even when Max Characters is `0`.
- Blocked Phrases accepts at most 100 phrases, 200 characters per phrase, and 10000 characters in the raw field.
- The node does not call an LLM, a moderation API, or n8n Agents guardrails.

## Develop

```bash
npm install
npm test
npm run lint
npm run build
```

The tests cover the check function, a fixed set of bad agent outputs, and the node execute path. They do not need a running n8n.

## License

[MIT](LICENSE.md)
